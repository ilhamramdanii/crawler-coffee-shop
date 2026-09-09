import { Injectable, Logger } from '@nestjs/common';
import { createBrowserContext, randomDelay } from '../common/browser.factory';
import { DeduplicationService } from './deduplication.service';
import { prisma } from '@coffee-platform/database';

interface PlaceData {
  googlePlaceId: string | null;
  name: string;
  address: string | null;
  rating: number | null;
  reviewCount: number | null;
  phone: string | null;
  website: string | null;
  googleMapsUrl: string;
  openingHours: Record<string, string> | null;
  latitude: number | null;
  longitude: number | null;
  photos: string[];
}

@Injectable()
export class DetailService {
  private readonly logger = new Logger(DetailService.name);

  constructor(private deduplication: DeduplicationService) {}

  async scrapeAndSave(url: string): Promise<void> {
    const data = await this.scrapePlaceDetail(url);
    if (!data) return;

    // Cek apakah sudah ada di DB berdasarkan Place ID, fallback ke URL
    let existing = data.googlePlaceId
      ? await prisma.coffeeShop.findUnique({ where: { googlePlaceId: data.googlePlaceId } })
      : null;
    if (!existing) {
      existing = await prisma.coffeeShop.findFirst({ where: { googleMapsUrl: data.googleMapsUrl } });
    }

    if (existing) {
      // Update rating & jam buka tanpa overwrite data lain
      const updateData: Record<string, unknown> = { lastScrapedAt: new Date() };
      if (data.rating !== null) updateData.rating = data.rating;
      if (data.reviewCount !== null) updateData.reviewCount = data.reviewCount;
      if (data.openingHours !== null) updateData.openingHours = data.openingHours;

      await prisma.coffeeShop.update({ where: { id: existing.id }, data: updateData });
      this.logger.debug(`Updated: ${data.name} (rating: ${data.rating})`);
      return;
    }

    // Cek duplikat via nama/koordinat
    const isDuplicate = await this.deduplication.isDuplicate(data);
    if (isDuplicate) {
      this.logger.debug(`Duplikat ditemukan, skip: ${data.name}`);
      return;
    }

    await prisma.coffeeShop.create({
      data: {
        googlePlaceId: data.googlePlaceId,
        name: data.name,
        address: data.address,
        latitude: data.latitude ?? undefined,
        longitude: data.longitude ?? undefined,
        rating: data.rating ?? undefined,
        reviewCount: data.reviewCount ?? undefined,
        phone: data.phone,
        website: data.website,
        googleMapsUrl: data.googleMapsUrl,
        openingHours: data.openingHours ?? undefined,
        lastScrapedAt: new Date(),
        photos: {
          create: data.photos.slice(0, 5).map((photoUrl) => ({ photoUrl })),
        },
      },
    });

    this.logger.log(`Tersimpan: ${data.name}`);
  }

  private async scrapePlaceDetail(url: string): Promise<PlaceData | null> {
    const { browser, context } = await createBrowserContext();
    const page = await context.newPage();

    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('h1', { timeout: 15000 });
      await randomDelay();

      const name = await page.locator('h1').first().textContent();
      if (!name) return null;

      // Tunggu rating — beri waktu Google Maps render konten async
      await page.waitForSelector('div.F7nice', { timeout: 12000 }).catch(() => null);

      // Coba beberapa selector sekaligus: ceNzKf (bintang), F7nice aria-hidden (angka)
      const ratingAria = await page
        .locator('span.ceNzKf[role="img"]')
        .first()
        .getAttribute('aria-label')
        .catch(() => null);
      const ratingDirect = await page
        .locator('div.F7nice span[aria-hidden="true"]')
        .first()
        .textContent()
        .catch(() => null);
      const rawRating = ratingDirect ?? (ratingAria ? ratingAria.trim().split(' ')[0] : null);
      const rating = rawRating ? parseFloat(rawRating.replace(',', '.')) : null;

      // Review count — scroll & cari button yang ada angka ulasan
      await page.evaluate(`
        const panel = document.querySelector('[role="main"]');
        if (panel) panel.scrollTop = 300;
      `);
      await new Promise((r) => setTimeout(r, 2000));
      // Google Maps tampilkan review count di button dengan teks seperti "1.234 ulasan"
      const reviewBtnText = await page
        .locator('button[jsaction*="review"]')
        .first()
        .textContent()
        .catch(() => null);
      const reviewCount = reviewBtnText ? parseInt(reviewBtnText.replace(/\D/g, '')) || null : null;

      const address = await page
        .locator('button[data-item-id="address"]')
        .first()
        .textContent()
        .catch(() => null);

      const phone = await page
        .locator('button[data-item-id*="phone"]')
        .first()
        .textContent()
        .catch(() => null);

      const website = await page
        .locator('a[data-item-id="authority"]')
        .first()
        .getAttribute('href')
        .catch(() => null);

      // Extract place ID dari URL
      const placeIdMatch = url.match(/place\/[^/]+\/([^/]+)/);
      const googlePlaceId = placeIdMatch ? placeIdMatch[1] : null;

      // Extract koordinat dari URL
      const coordMatch = url.match(/@([-\d.]+),([-\d.]+)/);
      const latitude = coordMatch ? parseFloat(coordMatch[1]) : null;
      const longitude = coordMatch ? parseFloat(coordMatch[2]) : null;

      // Opening hours
      const openingHours = await this.extractOpeningHours(page);

      // Photos
      const photoUrls = await page
        .locator('img[src*="googleusercontent"]')
        .all()
        .then((imgs) =>
          Promise.all(imgs.slice(0, 5).map((img) => img.getAttribute('src'))).then((srcs) =>
            srcs.filter(Boolean) as string[],
          ),
        )
        .catch(() => []);

      return {
        googlePlaceId,
        name: name.trim(),
        address: address?.trim() ?? null,
        rating,
        reviewCount,
        phone: phone?.trim() ?? null,
        website,
        googleMapsUrl: url,
        openingHours,
        latitude,
        longitude,
        photos: photoUrls,
      };
    } catch (error) {
      this.logger.error(`Error scraping ${url}:`, error);
      return null;
    } finally {
      await browser.close();
    }
  }

  private async extractOpeningHours(page: any): Promise<Record<string, string> | null> {
    try {
      const hoursButton = page.locator('button[aria-label*="jam"]').first();
      const ohAria = await hoursButton.getAttribute('aria-label').catch(() => null);
      if (!ohAria) return null;

      this.logger.debug(`[OH] aria-label: ${ohAria.substring(0, 200)}`);

      const rowsBefore = await page.locator('tr.y0skZc').count();
      this.logger.debug(`[OH] rowsBefore: ${rowsBefore}`);

      if (rowsBefore < 7) {
        // Klik hoursButton itu sendiri — ini yang men-toggle tabel semua hari
        await hoursButton.click({ force: true }).catch(() => null);
        await new Promise((r) => setTimeout(r, 2000));

        const rowsMid = await page.locator('tr.y0skZc').count();
        this.logger.debug(`[OH] rowsMid setelah klik hoursButton: ${rowsMid}`);

        // Fallback: cari button[aria-expanded="false"] lainnya
        if (rowsMid < 7) {
          const expandBtns = await page.locator('button[aria-expanded="false"]').all();
          this.logger.debug(`[OH] aria-expanded=false buttons: ${expandBtns.length}`);
          for (const btn of expandBtns) {
            await btn.click({ force: true }).catch(() => null);
            await new Promise((r) => setTimeout(r, 1000));
            const rows = await page.locator('tr.y0skZc').count();
            if (rows >= 7) break;
          }
        }

        await page.waitForFunction(
          `document.querySelectorAll('tr.y0skZc').length >= 5`,
          { timeout: 5000 }
        ).catch(() => null);
      }

      const rowsAfter = await page.locator('tr.y0skZc').count();
      this.logger.debug(`[OH] rowsAfter: ${rowsAfter}`);

      // Baca langsung dari DOM pakai class yang diketahui: .y0skZc .ylH6lf .mxowUb
      const hoursJson = await page.evaluate(`
        (() => {
          const rows = document.querySelectorAll('tr.y0skZc');
          if (!rows.length) return null;
          const hours = {};
          rows.forEach(row => {
            const dayEl = row.querySelector('.ylH6lf div') || row.querySelector('.ylH6lf');
            const timeEl = row.querySelector('.mxowUb');
            if (dayEl && timeEl) {
              const day = dayEl.textContent.trim();
              const time = (timeEl.getAttribute('aria-label') || timeEl.textContent.trim()).replace(' hingga ', '–');
              if (day && time) hours[day] = time;
            }
          });
          return Object.keys(hours).length > 0 ? JSON.stringify(hours) : null;
        })()
      `).catch(() => null);

      if (hoursJson) {
        try {
          const parsed = JSON.parse(hoursJson as string);
          if (Object.keys(parsed).length >= 7) return parsed;
        } catch { /* ignored */ }
      }

      // Fallback: baca dari data-value copy button tiap baris (format: "Hari,jam")
      const copyBtns = await page.locator('button[data-value]').all();
      this.logger.debug(`[OH] data-value buttons: ${copyBtns.length}`);
      if (copyBtns.length >= 5) {
        const hours: Record<string, string> = {};
        for (const btn of copyBtns) {
          const val = await btn.getAttribute('data-value').catch(() => null);
          if (val && val.includes(',')) {
            const idx = val.indexOf(',');
            const day = val.substring(0, idx).trim();
            const time = val.substring(idx + 1).trim();
            if (day) hours[day] = time;
          }
        }
        if (Object.keys(hours).length >= 5) return hours;
      }

      // Fallback: parse semua hari jika aria-label mengandung format semicolon
      // Format: "Senin, 08.00–22.00; Selasa, 08.00–22.00; ...; Salin jam buka"
      const cleanedAll = ohAria.replace(/;\s*Salin jam buka.*/i, '').replace(/,\s*Salin jam buka.*/i, '').trim();
      if (cleanedAll.includes(';')) {
        const hours: Record<string, string> = {};
        for (const segment of cleanedAll.split(';')) {
          const idx = segment.indexOf(',');
          if (idx > 0) {
            const day = segment.substring(0, idx).trim();
            const time = segment.substring(idx + 1).trim().replace(' hingga ', '–');
            if (day) hours[day] = time;
          }
        }
        if (Object.keys(hours).length > 0) return hours;
      }

      // Fallback terakhir: hanya hari ini
      const commaIdx = cleanedAll.indexOf(',');
      if (commaIdx > 0) {
        const day = cleanedAll.substring(0, commaIdx).trim();
        const time = cleanedAll.substring(commaIdx + 1).trim().replace(' hingga ', '–');
        return { [day]: time };
      }

      return null;
    } catch {
      return null;
    }
  }
}
