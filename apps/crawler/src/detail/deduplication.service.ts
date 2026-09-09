import { Injectable } from '@nestjs/common';
import { prisma } from '@coffee-platform/database';

@Injectable()
export class DeduplicationService {
  async isDuplicate(data: {
    googlePlaceId: string | null;
    name: string;
    latitude: number | null;
    longitude: number | null;
  }): Promise<boolean> {
    // Cek via Google Place ID dulu — paling akurat
    if (data.googlePlaceId) {
      const exists = await prisma.coffeeShop.findUnique({
        where: { googlePlaceId: data.googlePlaceId },
      });
      if (exists) return true;
    }

    // Cek via koordinat — radius 50m
    if (data.latitude && data.longitude) {
      const nearby = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM coffee_shops
        WHERE (
          6371000 * acos(
            cos(radians(${data.latitude})) * cos(radians(latitude::float)) *
            cos(radians(longitude::float) - radians(${data.longitude})) +
            sin(radians(${data.latitude})) * sin(radians(latitude::float))
          )
        ) < 50
        LIMIT 1
      `;
      if (nearby.length > 0) return true;
    }

    // Fallback: nama mirip (Levenshtein via PostgreSQL)
    const similar = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM coffee_shops
      WHERE levenshtein(lower(name), lower(${data.name})) < 5
      LIMIT 1
    `;
    return similar.length > 0;
  }
}
