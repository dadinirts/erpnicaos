import type { CorsOptions } from 'cors';

const parseAllowedOrigins = (): string[] => {
  const raw = String(process.env.CORS_ORIGIN || '').trim();
  if (!raw || raw === '*') return [];
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const createCorsOptions = (): CorsOptions => {
  const allowedOrigins = parseAllowedOrigins();

  return {
    credentials: true,
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void
    ) => {
      // Allow non-browser requests (curl, healthchecks, server-to-server)
      if (!origin) return callback(null, true);
      // If CORS_ORIGIN is not restricted (or set to '*'), reflect origin in dev
      if (allowedOrigins.length === 0) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
  };
};

export { createCorsOptions };
