import { PrismaClient } from '@prisma/client';

declare global {
  var __cacaoErpPrisma: PrismaClient | undefined;
}

const createPrismaClient = () =>
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

export const prisma: PrismaClient = globalThis.__cacaoErpPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__cacaoErpPrisma = prisma;
}

export default prisma;
