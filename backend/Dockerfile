# Multi-stage Dockerfile for IDURAR ERP/CRM Backend (Express + Prisma + PostgreSQL)
# Uses node:22-slim (Debian) so both Prisma engines and html-pdf (PhantomJS) run reliably.

FROM node:22-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace

# Preserve monorepo layout so tsconfig @shared/* resolves correctly
COPY shared ./shared
COPY backend/package*.json ./backend/
COPY backend/prisma ./backend/prisma

WORKDIR /workspace/backend
RUN npm ci

COPY backend ./
RUN npx prisma generate
RUN npm run build

# ------------------------------------------------------------------
# Production runner
# ------------------------------------------------------------------
FROM node:22-slim AS runner

RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    fontconfig \
    libfreetype6 \
    chromium \
    curl \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=8888
ENV UPLOAD_DIR=/app/uploads

WORKDIR /app

COPY --from=builder /workspace/shared /shared
COPY --from=builder /workspace/backend/package*.json ./
COPY --from=builder /workspace/backend/node_modules ./node_modules
COPY --from=builder /workspace/backend/dist ./dist
COPY --from=builder /workspace/backend/prisma ./prisma
COPY --from=builder /workspace/backend/src/setup/defaultSettings ./src/setup/defaultSettings

RUN mkdir -p /app/uploads/download /app/uploads/public

VOLUME ["/app/uploads"]
EXPOSE 8888

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -f http://localhost:${PORT}/api/health || exit 1

CMD ["sh", "-c", "npx prisma migrate resolve --rolled-back 0001_init >/dev/null 2>&1 || true; npx prisma migrate deploy && npm run prisma:seed && node dist/server.js"]
