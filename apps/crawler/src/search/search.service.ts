import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { createBrowserContext, randomDelay } from '../common/browser.factory';
import { prisma } from '@coffee-platform/database';

const KEYWORDS = [
  'coffee shop bandung',
  'cafe bandung',
  'kedai kopi bandung',
  'specialty coffee bandung',
  'kopi dago bandung',
  'kopi cihampelas bandung',
  'kopi sukajadi bandung',
  'kopi buah batu bandung',
  'kopi braga bandung',
];

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(@InjectQueue('detail-queue') private detailQueue: Queue) {}

  async crawlAllKeywords() {
    for (const keyword of KEYWORDS) {
      this.logger.log(`Crawling keyword: ${keyword}`);

      const log = await prisma.crawlerLog.create({
        data: { keyword, status: 'RUNNING', startedAt: new Date() },
      });

      try {
        const urls = await this.collectPlaceUrls(keyword);
        this.logger.log(`Ditemukan ${urls.length} tempat untuk "${keyword}"`);

        for (const url of urls) {
          await this.detailQueue.add('scrape-detail', { url, logId: log.id }, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 5000 },
            removeOnComplete: true,
          });
        }

        await prisma.crawlerLog.update({
          where: { id: log.id },
          data: { total: urls.length },
        });
      } catch (error) {
        this.logger.error(`Gagal crawl keyword "${keyword}":`, error);
        await prisma.crawlerLog.update({
          where: { id: log.id },
          data: { status: 'FAILED', error: String(error), endedAt: new Date() },
        });
      }

      await randomDelay(3000, 7000);
    }
  }

  private async collectPlaceUrls(keyword: string): Promise<string[]> {
    const { browser, context } = await createBrowserContext();
    const page = await context.newPage();
    const urls: string[] = [];

    try {
      const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(keyword)}`;
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('[role="feed"]', { timeout: 15000 });
      await randomDelay();

      // Scroll hasil pencarian untuk load lebih banyak
      const resultsPanel = page.locator('[role="feed"]');
      for (let i = 0; i < 10; i++) {
        await resultsPanel.evaluate((el) => el.scrollBy(0, 800));
        await randomDelay(1000, 2000);

        const endText = page.locator("text=You've reached the end of the list");
        if (await endText.isVisible()) break;
      }

      // Ambil semua link place
      const links = await page.locator('a[href*="/maps/place/"]').all();
      for (const link of links) {
        const href = await link.getAttribute('href');
        if (href && !urls.includes(href)) {
          urls.push(href);
        }
      }
    } finally {
      await browser.close();
    }

    return urls;
  }
}
