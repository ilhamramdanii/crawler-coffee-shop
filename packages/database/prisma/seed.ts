import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const categories = [
  { name: 'Work Friendly', slug: 'work-friendly' },
  { name: 'Outdoor', slug: 'outdoor' },
  { name: 'Pet Friendly', slug: 'pet-friendly' },
  { name: 'Smoking Area', slug: 'smoking-area' },
  { name: 'Meeting Room', slug: 'meeting-room' },
  { name: '24 Hours', slug: '24-hours' },
  { name: 'Live Music', slug: 'live-music' },
  { name: 'Free Wifi', slug: 'free-wifi' },
];

async function main() {
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }
  console.log('Seed selesai:', categories.length, 'categories');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
