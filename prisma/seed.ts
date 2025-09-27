import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const defaultTlds = [
  { tld: 'com', displayName: '.com', category: 'generic', popularity: 1, averagePrice: 12.99, enabled: true },
  { tld: 'net', displayName: '.net', category: 'generic', popularity: 2, averagePrice: 12.99, enabled: true },
  { tld: 'org', displayName: '.org', category: 'generic', popularity: 3, averagePrice: 12.99, enabled: true },
  { tld: 'io', displayName: '.io', category: 'country', popularity: 4, averagePrice: 35.00, enabled: true },
  { tld: 'co', displayName: '.co', category: 'country', popularity: 5, averagePrice: 30.00, enabled: true },
  { tld: 'ai', displayName: '.ai', category: 'country', popularity: 6, averagePrice: 89.99, enabled: true },
  { tld: 'app', displayName: '.app', category: 'new_gtld', popularity: 7, averagePrice: 20.00, enabled: true },
  { tld: 'dev', displayName: '.dev', category: 'new_gtld', popularity: 8, averagePrice: 15.00, enabled: true },
  { tld: 'tech', displayName: '.tech', category: 'new_gtld', popularity: 9, averagePrice: 49.99, enabled: true },
  { tld: 'xyz', displayName: '.xyz', category: 'new_gtld', popularity: 10, averagePrice: 11.99, enabled: true },
  { tld: 'store', displayName: '.store', category: 'new_gtld', popularity: 11, averagePrice: 45.00, enabled: true },
  { tld: 'online', displayName: '.online', category: 'new_gtld', popularity: 12, averagePrice: 35.00, enabled: true },
  { tld: 'site', displayName: '.site', category: 'new_gtld', popularity: 13, averagePrice: 25.00, enabled: true },
  { tld: 'shop', displayName: '.shop', category: 'new_gtld', popularity: 14, averagePrice: 32.00, enabled: true },
  { tld: 'blog', displayName: '.blog', category: 'new_gtld', popularity: 15, averagePrice: 28.00, enabled: true },
  { tld: 'cloud', displayName: '.cloud', category: 'new_gtld', popularity: 16, averagePrice: 20.00, enabled: true },
  { tld: 'me', displayName: '.me', category: 'country', popularity: 17, averagePrice: 18.00, enabled: true },
  { tld: 'info', displayName: '.info', category: 'generic', popularity: 18, averagePrice: 14.99, enabled: true },
  { tld: 'biz', displayName: '.biz', category: 'generic', popularity: 19, averagePrice: 15.99, enabled: true },
  { tld: 'us', displayName: '.us', category: 'country', popularity: 20, averagePrice: 9.99, enabled: true },
];

async function main() {
  console.log('🌱 Starting database seed...');

  // Upsert TLD options
  for (const tld of defaultTlds) {
    await prisma.tldOption.upsert({
      where: { tld: tld.tld },
      update: tld,
      create: tld,
    });
  }

  console.log(`✅ Seeded ${defaultTlds.length} TLD options`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });