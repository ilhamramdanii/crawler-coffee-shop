import { Controller, Post } from '@nestjs/common';
import { SearchService } from './search.service';
import { RescrapeService } from '../detail/rescrape.service';

@Controller()
export class SearchController {
  constructor(
    private searchService: SearchService,
    private rescrapeService: RescrapeService,
  ) {}

  @Post('trigger')
  async trigger() {
    this.searchService.crawlAllKeywords();
    return { message: 'Crawl dimulai' };
  }

  @Post('rescrape-rating')
  async rescrapeRating() {
    const count = await this.rescrapeService.requeueNullRating();
    return { message: `Re-scrape dijadwalkan untuk ${count} coffee shop` };
  }

  @Post('rescrape-hours')
  async rescrapeHours() {
    const count = await this.rescrapeService.requeueIncompleteHours();
    return { message: `Re-scrape opening hours dijadwalkan untuk ${count} coffee shop` };
  }
}
