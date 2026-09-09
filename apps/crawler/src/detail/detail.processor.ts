import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { DetailService } from './detail.service';
import { prisma } from '@coffee-platform/database';

@Processor('detail-queue')
export class DetailProcessor {
  private readonly logger = new Logger(DetailProcessor.name);

  constructor(private detailService: DetailService) {}

  @Process('scrape-detail')
  async handleScrapeDetail(job: Job<{ url: string; logId: string }>) {
    const { url, logId } = job.data;
    this.logger.log(`Scraping: ${url}`);

    try {
      await this.detailService.scrapeAndSave(url);

      if (logId !== 'rescrape') {
        await prisma.crawlerLog.update({
          where: { id: logId },
          data: { scraped: { increment: 1 } },
        });
      }
    } catch (error) {
      this.logger.error(`Gagal scrape ${url}:`, error);
      if (logId !== 'rescrape') {
        await prisma.crawlerLog.update({
          where: { id: logId },
          data: { failed: { increment: 1 } },
        });
      }
      throw error;
    }
  }
}
