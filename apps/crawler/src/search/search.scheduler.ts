import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SearchService } from './search.service';

@Injectable()
export class SearchScheduler {
  private readonly logger = new Logger(SearchScheduler.name);

  constructor(private searchService: SearchService) {}

  // Jalan jam 2 pagi setiap hari
  @Cron('0 2 * * *')
  async scheduledCrawl() {
    this.logger.log('Scheduled crawl dimulai...');
    await this.searchService.crawlAllKeywords();
  }
}
