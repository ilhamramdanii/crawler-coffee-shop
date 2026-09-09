import { Module } from '@nestjs/common';
import { CoffeeShopsModule } from './coffee-shops/coffee-shops.module';
import { PrismaService } from './prisma.service';

@Module({
  imports: [CoffeeShopsModule],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
