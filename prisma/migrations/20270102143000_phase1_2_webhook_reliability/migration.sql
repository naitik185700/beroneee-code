-- BERONEE 2.0 - Phase 1.2: Reliable PaymentWebhookEvent processing states & retry support
-- Pure ASCII comments for Windows WIN1252 and UTF8 PostgreSQL compatibility.

CREATE TYPE "WebhookEventStatus" AS ENUM ('RECEIVED', 'PROCESSING', 'PROCESSED', 'FAILED');

ALTER TABLE "PaymentWebhookEvent"
  ADD COLUMN "status" "WebhookEventStatus" NOT NULL DEFAULT 'RECEIVED',
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastError" TEXT,
  ADD COLUMN "lockedAt" TIMESTAMP(3);

-- Backfill already-processed legacy rows
UPDATE "PaymentWebhookEvent"
  SET "status" = 'PROCESSED'
  WHERE "processedAt" IS NOT NULL;

CREATE INDEX "PaymentWebhookEvent_status_idx" ON "PaymentWebhookEvent"("status");
