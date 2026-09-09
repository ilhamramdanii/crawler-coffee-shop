import { Module } from '@nestjs/common';
import { CoffeeShopsController } from './coffee-shops.controller';
import { CoffeeShopsService } from './coffee-shops.service';
import { PrismaService } from '../prisma.service';

@Module({
  controllers: [CoffeeShopsController],
  providers: [CoffeeShopsService, PrismaService],
})
export class CoffeeShopsModule {}
