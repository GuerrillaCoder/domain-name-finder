import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Create a single instance of PrismaClient
export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// Initialize WAL mode on first actual database operation
// This avoids edge runtime issues
export async function initializeDatabase() {
  try {
    await prisma.$connect();
    console.log('Database connected successfully');

    // Enable WAL mode for better SQLite concurrency
    if (process.env.DATABASE_URL?.includes('file:')) {
      await prisma.$executeRawUnsafe(`PRAGMA journal_mode = WAL;`);
    }
  } catch (e) {
    console.error('Failed to connect to database:', e);
    throw e;
  }
}