-- AlterTable: Client (CRM 360 fields)
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "company" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "taxId" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "segment" TEXT NOT NULL DEFAULT 'regular';
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "creditLimit" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "city" TEXT;

-- AlterTable: Lead (Pipeline CRM fields)
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "estimatedValue" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "score" INTEGER NOT NULL DEFAULT 50;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "nextFollowUp" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "convertedClientId" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "convertedAt" TIMESTAMP(3);

-- AlterTable: Product (WooCommerce-grade catalog fields)
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "barcode" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "gallery" JSONB DEFAULT '[]';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shortDescription" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "attributes" JSONB DEFAULT '[]';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "weight" DOUBLE PRECISION;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "dimensions" JSONB;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "featured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'published';

-- CreateTable: CrmActivity
CREATE TABLE IF NOT EXISTS "CrmActivity" (
    "id" TEXT NOT NULL,
    "removed" BOOLEAN NOT NULL DEFAULT false,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'note',
    "title" TEXT NOT NULL,
    "content" TEXT,
    "dueDate" TIMESTAMP(3),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Client_removed_segment_idx" ON "Client"("removed", "segment");
CREATE INDEX IF NOT EXISTS "Product_barcode_idx" ON "Product"("barcode");
CREATE INDEX IF NOT EXISTS "Product_removed_status_idx" ON "Product"("removed", "status");
CREATE INDEX IF NOT EXISTS "CrmActivity_entityType_entityId_created_idx" ON "CrmActivity"("entityType", "entityId", "created");
CREATE INDEX IF NOT EXISTS "CrmActivity_removed_completed_dueDate_idx" ON "CrmActivity"("removed", "completed", "dueDate");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CrmActivity_createdById_fkey'
  ) THEN
    ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
