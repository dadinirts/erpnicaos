import type { Request, Response, NextFunction } from 'express';
import { prisma } from './prisma';

const POSTGRES_URI_PATTERN = /^postgres(ql)?:\/\//i;

let activeConnectionPromise: Promise<unknown> | null = null;
let lastConnectionError: unknown = null;
let connectedFlag = false;

// Accepts DATABASE_URL (standard Prisma) with fallback to legacy DATABASE env var.
const getDatabaseUrl = () =>
  String(process.env.DATABASE_URL || process.env.DATABASE || '').trim();

const isConfiguredByEnv = () => Boolean(getDatabaseUrl());
const isConfigured = isConfiguredByEnv;
const isConnected = () => connectedFlag;
const getLastConnectionError = () => lastConnectionError;

const isValidDatabaseUrl = (uri: string | undefined) =>
  POSTGRES_URI_PATTERN.test(String(uri || '').trim());

// Hides password in postgresql://user:PASS@host:5432/db for safe logging.
const maskDatabaseUrl = (uri: string | undefined) =>
  String(uri || '')
    .trim()
    .replace(/:\/\/([^:/@]+):([^@/]+)@/, '://$1:****@');

async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    connectedFlag = true;
    lastConnectionError = null;
    return true;
  } catch (error) {
    connectedFlag = false;
    lastConnectionError = error;
    return false;
  }
}

async function connectDatabase(override?: string) {
  const uri = String(override || getDatabaseUrl()).trim();
  if (!uri) {
    lastConnectionError = new Error(
      'DATABASE_URL environment variable is missing. Add it to backend/.env or your Easypanel environment.'
    );
    connectedFlag = false;
    throw lastConnectionError;
  }
  if (!isValidDatabaseUrl(uri)) {
    lastConnectionError = new Error(
      'Invalid DATABASE_URL. Use postgresql:// or postgres://.'
    );
    connectedFlag = false;
    throw lastConnectionError;
  }
  if (override && !process.env.DATABASE_URL) {
    process.env.DATABASE_URL = uri;
  }
  if (connectedFlag) {
    const ok = await checkDatabaseHealth();
    if (ok) return prisma;
  }

  if (!activeConnectionPromise) {
    activeConnectionPromise = prisma
      .$connect()
      .then(async () => {
        await prisma.$queryRaw`SELECT 1`;
        connectedFlag = true;
        lastConnectionError = null;
      })
      .catch((error: unknown) => {
        connectedFlag = false;
        lastConnectionError = error;
        throw error;
      })
      .finally(() => {
        activeConnectionPromise = null;
      });
  }
  await activeConnectionPromise;
  return prisma;
}

const requireDatabase = async (_req: Request, res: Response, next: NextFunction) => {
  if (connectedFlag) return next();
  if (isConfigured()) {
    const ok = await checkDatabaseHealth();
    if (ok) return next();
  }
  const configured = isConfigured();
  return res.status(503).json({
    success: false,
    result: null,
    message: configured
      ? 'Database is not connected yet. Please retry shortly.'
      : 'DATABASE_URL environment variable is not set. Add it to backend/.env or the server environment.',
    setupRequired: !configured,
    connected: false,
    configured,
  });
};

module.exports = {
  prisma,
  isConfigured,
  isConfiguredByEnv,
  isValidDatabaseUrl,
  maskDatabaseUrl,
  isConnected,
  checkDatabaseHealth,
  getLastConnectionError,
  connectDatabase,
  requireDatabase,
};

export {
  prisma,
  isConfigured,
  isConfiguredByEnv,
  isValidDatabaseUrl,
  maskDatabaseUrl,
  isConnected,
  checkDatabaseHealth,
  getLastConnectionError,
  connectDatabase,
  requireDatabase,
};
