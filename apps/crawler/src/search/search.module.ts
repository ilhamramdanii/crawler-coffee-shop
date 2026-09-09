import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { SearchService } from './search.service';
import { SearchScheduler } from './search.scheduler';
import { SearchController } from './search.controller';
import { RescrapeService } from '../detail/rescrape.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'detail-queue' }),
  ],
  controllers: [SearchController],
  providers: [SearchService, SearchScheduler, RescrapeService],
})
export class SearchModule {}
