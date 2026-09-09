import { Injectable } from '@nestjs/common';
import { prisma } from '../prisma';

@Injectable()
export class CoffeeShopsService {
  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      prisma.coffeeShop.findMany({
        where: { status: 'ACTIVE' },
        include: {
          photos: { take: 1 },
          categories: { include: { category: true } },
        },
        orderBy: { rating: 'desc' },
        skip,
        take: limit,
      }),
      prisma.coffeeShop.count({ where: { status: 'ACTIVE' } }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    return prisma.coffeeShop.findUnique({
      where: { id },
      include: {
        photos: true,
        categories: { include: { category: true } },
      },
    });
  }

  async search(q: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      prisma.coffeeShop.findMany({
        where: {
          status: 'ACTIVE',
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { address: { contains: q, mode: 'insensitive' } },
            { district: { contains: q, mode: 'insensitive' } },
          ],
        },
        include: {
          photos: { take: 1 },
          categories: { include: { category: true } },
        },
        orderBy: { rating: 'desc' },
        skip,
        take: limit,
      }),
      prisma.coffeeShop.count({
        where: {
          status: 'ACTIVE',
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { address: { contains: q, mode: 'insensitive' } },
            { district: { contains: q, mode: 'insensitive' } },
          ],
        },
      }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findNearby(lat: number, lng: number, radiusM = 1000) {
    return prisma.$queryRaw<any[]>`
      SELECT cs.*,
        ROUND(
          6371000 * acos(
            cos(radians(${lat})) * cos(radians(cs.latitude::float)) *
            cos(radians(cs.longitude::float) - radians(${lng})) +
            sin(radians(${lat})) * sin(radians(cs.latitude::float))
          )
        ) as distance_m
      FROM coffee_shops cs
      WHERE cs.status = 'ACTIVE'
        AND cs.latitude IS NOT NULL
        AND cs.longitude IS NOT NULL
        AND (
          6371000 * acos(
            cos(radians(${lat})) * cos(radians(cs.latitude::float)) *
            cos(radians(cs.longitude::float) - radians(${lng})) +
            sin(radians(${lat})) * sin(radians(cs.latitude::float))
          )
        ) < ${radiusM}
      ORDER BY distance_m ASC
      LIMIT 20
    `;
  }
}
