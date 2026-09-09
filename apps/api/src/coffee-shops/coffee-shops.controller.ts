import { Controller, Get, Param, Query } from '@nestjs/common';
import { CoffeeShopsService } from './coffee-shops.service';

@Controller('coffee-shops')
export class CoffeeShopsController {
  constructor(private readonly service: CoffeeShopsService) {}

  @Get()
  findAll(
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.service.findAll(+page, +limit);
  }

  @Get('search')
  search(
    @Query('q') q: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.service.search(q, +page, +limit);
  }

  @Get('nearby')
  findNearby(
    @Query('lat') lat: string,
    @Query('lng') lng: string,
    @Query('radius') radius = '1000',
  ) {
    return this.service.findNearby(+lat, +lng, +radius);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
