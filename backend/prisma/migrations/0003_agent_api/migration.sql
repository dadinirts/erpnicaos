-- CreateTable
CREATE TABLE "AgentCredential" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "clientId" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "secretPrefix" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY['read:all', 'write:crm', 'write:catalog', 'write:sales', 'write:finance', 'write:settings']::TEXT[],
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "revokedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "tokenVersion" INTEGER NOT NULL DEFAULT 1,
    "allowedIps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 60,
    "lastUsedAt" TIMESTAMP(3),
    "lastUsedIp" TEXT,
    "createdById" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentAuditLog" (
    "id" TEXT NOT NULL,
    "agentId" TEXT,
    "agentName" TEXT,
    "clientId" TEXT,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "scopeUsed" TEXT,
    "entity" TEXT,
    "entityId" TEXT,
    "statusCode" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL,
    "dryRun" BOOLEAN NOT NULL DEFAULT false,
    "ip" TEXT,
    "durationMs" INTEGER,
    "requestSummary" JSONB,
    "errorMessage" TEXT,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentIdempotency" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "responseBody" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentIdempotency_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AgentCredential_clientId_key" ON "AgentCredential"("clientId");

-- CreateIndex
CREATE INDEX "AgentCredential_enabled_revokedAt_idx" ON "AgentCredential"("enabled", "revokedAt");

-- CreateIndex
CREATE INDEX "AgentCredential_createdById_idx" ON "AgentCredential"("createdById");

-- CreateIndex
CREATE INDEX "AgentAuditLog_agentId_created_idx" ON "AgentAuditLog"("agentId", "created");

-- CreateIndex
CREATE INDEX "AgentAuditLog_created_idx" ON "AgentAuditLog"("created");

-- CreateIndex
CREATE INDEX "AgentIdempotency_expiresAt_idx" ON "AgentIdempotency"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentIdempotency_agentId_key_key" ON "AgentIdempotency"("agentId", "key");

-- AddForeignKey
ALTER TABLE "AgentCredential" ADD CONSTRAINT "AgentCredential_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentAuditLog" ADD CONSTRAINT "AgentAuditLog_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AgentCredential"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentIdempotency" ADD CONSTRAINT "AgentIdempotency_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AgentCredential"("id") ON DELETE CASCADE ON UPDATE CASCADE;
