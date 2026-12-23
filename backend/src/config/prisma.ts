import { PrismaClient } from '@prisma/client';

declare global {
  var __idurarPrisma: PrismaClient | undefined;
}

const createPrismaClient = () =>
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

export const prisma: PrismaClient = globalThis.__idurarPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__idurarPrisma = prisma;
}

export default prisma;
