import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { prisma } from '@coffee-platform/database';

@Injectable()
export class RescrapeService {
  private readonly logger = new Logger(RescrapeService.name);

  constructor(@InjectQueue('detail-queue') private detailQueue: Queue) {}

  async requeueNullRating(): Promise<number> {
    const shops = await prisma.coffeeShop.findMany({
      where: {
        rating: null,
        googleMapsUrl: { not: null },
      },
      select: { googleMapsUrl: true },
    });

    this.logger.log(`Re-scraping ${shops.length} shops dengan rating null`);

    const fakeLogId = 'rescrape';
    for (const shop of shops) {
      await this.detailQueue.add(
        'scrape-detail',
        { url: shop.googleMapsUrl!, logId: fakeLogId },
        { attempts: 2, backoff: { type: 'exponential', delay: 3000 }, removeOnComplete: true },
      );
    }

    return shops.length;
  }

  async requeueIncompleteHours(): Promise<number> {
    const shops = await prisma.$queryRaw<{ google_maps_url: string }[]>`
      SELECT google_maps_url
      FROM coffee_shops
      WHERE google_maps_url IS NOT NULL
        AND (
          opening_hours IS NULL
          OR (
            jsonb_typeof(opening_hours::jsonb) = 'object'
            AND (SELECT count(*) FROM jsonb_object_keys(opening_hours::jsonb)) < 7
          )
        )
    `;

    this.logger.log(`Re-scraping ${shops.length} shops dengan opening hours tidak lengkap`);

    for (const shop of shops) {
      await this.detailQueue.add(
        'scrape-detail',
        { url: shop.google_maps_url, logId: 'rescrape' },
        { attempts: 2, backoff: { type: 'exponential', delay: 3000 }, removeOnComplete: true },
      );
    }

    return shops.length;
  }
}
