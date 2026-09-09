import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { DetailProcessor } from './detail.processor';
import { DetailService } from './detail.service';
import { DeduplicationService } from './deduplication.service';
import { RescrapeService } from './rescrape.service';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'detail-queue',
    }),
  ],
  providers: [DetailProcessor, DetailService, DeduplicationService],
})
export class DetailModule {}
