-- BERONEE 2.0 - Phase 1: Formal Edition Engine, Permanent Serial Allocation, Ownership Records
-- Safe, additive, versioned migration. Compatible with clean databases (after 20261220165740_init)
-- and existing dev databases.

-- --------- 1. Ensure prior additive columns/tables exist (idempotent) ---------
ALTER TABLE "Collection"
  ADD COLUMN IF NOT EXISTS "subtitle" TEXT,
  ADD COLUMN IF NOT EXISTS "storyIntro" TEXT,
  ADD COLUMN IF NOT EXISTS "inspiration" TEXT,
  ADD COLUMN IF NOT EXISTS "environment" TEXT,
  ADD COLUMN IF NOT EXISTS "isFictionalNote" TEXT,
  ADD COLUMN IF NOT EXISTS "editionLabel" TEXT,
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "editionIdentifier" TEXT,
  ADD COLUMN IF NOT EXISTS "originalEditionQuantity" INTEGER,
  ADD COLUMN IF NOT EXISTS "soldQuantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "isSoldOut" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Product_isSoldOut_idx" ON "Product"("isSoldOut");

ALTER TABLE "ProductVariant"
  ADD COLUMN IF NOT EXISTS "editionNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "originalQuantity" INTEGER;

CREATE TABLE IF NOT EXISTS "StoryChapter" (
  "id" UUID NOT NULL,
  "collectionId" UUID NOT NULL,
  "chapterNumber" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "subtitle" TEXT,
  "narrative" TEXT NOT NULL DEFAULT '',
  "environmentUrl" TEXT,
  "layoutVariant" TEXT NOT NULL DEFAULT 'split',
  "isFictional" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "status" "PublishStatus" NOT NULL DEFAULT 'PUBLISHED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StoryChapter_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StoryChapter_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "StoryChapter_collectionId_slug_key" ON "StoryChapter"("collectionId", "slug");
CREATE INDEX IF NOT EXISTS "StoryChapter_collectionId_sortOrder_idx" ON "StoryChapter"("collectionId", "sortOrder");

CREATE TABLE IF NOT EXISTS "ComicPanel" (
  "id" UUID NOT NULL,
  "chapterId" UUID NOT NULL,
  "title" TEXT,
  "caption" TEXT,
  "dialogue" TEXT,
  "imageUrl" TEXT NOT NULL,
  "alt" TEXT,
  "panelSize" TEXT NOT NULL DEFAULT 'medium',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ComicPanel_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ComicPanel_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "StoryChapter"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ComicPanel_chapterId_sortOrder_idx" ON "ComicPanel"("chapterId", "sortOrder");

CREATE TABLE IF NOT EXISTS "IllustratedCharacter" (
  "id" UUID NOT NULL,
  "collectionId" UUID NOT NULL,
  "chapterId" UUID,
  "name" TEXT NOT NULL,
  "role" TEXT,
  "bio" TEXT,
  "imageUrl" TEXT NOT NULL,
  "alt" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "IllustratedCharacter_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IllustratedCharacter_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "IllustratedCharacter_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "StoryChapter"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "IllustratedCharacter_collectionId_sortOrder_idx" ON "IllustratedCharacter"("collectionId", "sortOrder");

CREATE TABLE IF NOT EXISTS "ChapterProduct" (
  "chapterId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "ChapterProduct_pkey" PRIMARY KEY ("chapterId", "productId"),
  CONSTRAINT "ChapterProduct_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "StoryChapter"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ChapterProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "JournalArticle" (
  "id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "excerpt" TEXT,
  "body" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT 'Folklore',
  "coverImageUrl" TEXT,
  "coverImageAlt" TEXT,
  "authorName" TEXT NOT NULL DEFAULT 'BERONEE Editorial',
  "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
  "publishedAt" TIMESTAMP(3),
  "seoTitle" TEXT,
  "seoDescription" TEXT,
  "relatedCollectionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "relatedProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "JournalArticle_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "JournalArticle_slug_key" ON "JournalArticle"("slug");
CREATE INDEX IF NOT EXISTS "JournalArticle_status_publishedAt_idx" ON "JournalArticle"("status", "publishedAt");
CREATE INDEX IF NOT EXISTS "JournalArticle_category_idx" ON "JournalArticle"("category");

-- --------- 2. Edition Engine Enums ---------
CREATE TYPE "EditionLifecycleStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SOLD_OUT', 'CLOSED', 'ARCHIVED');
CREATE TYPE "SerialAllocationStatus" AS ENUM ('ALLOCATED', 'VOIDED');
CREATE TYPE "OwnershipStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'REVOKED');
CREATE TYPE "EditionLedgerEventType" AS ENUM (
  'EDITION_CREATED',
  'EDITION_UPDATED',
  'ALLOCATION_SET',
  'EDITION_PUBLISHED',
  'SALE_COMMITTED',
  'SERIAL_ALLOCATED',
  'SERIAL_VOIDED',
  'OWNERSHIP_CREATED',
  'EDITION_SOLD_OUT',
  'EDITION_CLOSED',
  'EDITION_ARCHIVED',
  'ORDER_CANCEL_NO_RESTOCK',
  'RETURN_NO_REPLENISH'
);

-- --------- 3. Edition Engine Tables & CHECK Constraints ---------
CREATE TABLE "Edition" (
  "id" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "editionCode" TEXT NOT NULL,
  "editionName" TEXT NOT NULL,
  "totalQuantity" INTEGER NOT NULL,
  "allocatedQuantity" INTEGER NOT NULL DEFAULT 0,
  "soldQuantity" INTEGER NOT NULL DEFAULT 0,
  "lifecycleStatus" "EditionLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
  "publishedAt" TIMESTAMP(3),
  "closedAt" TIMESTAMP(3),
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Edition_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Edition_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Edition_totalQuantity_positive" CHECK ("totalQuantity" > 0),
  CONSTRAINT "Edition_allocatedQuantity_bounds" CHECK ("allocatedQuantity" >= 0 AND "allocatedQuantity" <= "totalQuantity"),
  CONSTRAINT "Edition_soldQuantity_bounds" CHECK ("soldQuantity" >= 0 AND "soldQuantity" <= "totalQuantity")
);
CREATE UNIQUE INDEX "Edition_productId_key" ON "Edition"("productId");
CREATE UNIQUE INDEX "Edition_editionCode_key" ON "Edition"("editionCode");
CREATE INDEX "Edition_lifecycleStatus_idx" ON "Edition"("lifecycleStatus");
CREATE INDEX "Edition_productId_idx" ON "Edition"("productId");

CREATE TABLE "EditionVariantAllocation" (
  "id" UUID NOT NULL,
  "editionId" UUID NOT NULL,
  "productVariantId" UUID NOT NULL,
  "allocatedQuantity" INTEGER NOT NULL,
  "soldQuantity" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EditionVariantAllocation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EditionVariantAllocation_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "Edition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "EditionVariantAllocation_productVariantId_fkey" FOREIGN KEY ("productVariantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EditionVariantAllocation_allocatedQuantity_nonneg" CHECK ("allocatedQuantity" >= 0),
  CONSTRAINT "EditionVariantAllocation_soldQuantity_bounds" CHECK ("soldQuantity" >= 0 AND "soldQuantity" <= "allocatedQuantity")
);
CREATE UNIQUE INDEX "EditionVariantAllocation_editionId_productVariantId_key" ON "EditionVariantAllocation"("editionId", "productVariantId");
CREATE INDEX "EditionVariantAllocation_editionId_idx" ON "EditionVariantAllocation"("editionId");
CREATE INDEX "EditionVariantAllocation_productVariantId_idx" ON "EditionVariantAllocation"("productVariantId");

CREATE TABLE "EditionSerial" (
  "id" UUID NOT NULL,
  "editionId" UUID NOT NULL,
  "orderItemId" UUID,
  "serialNumber" INTEGER NOT NULL,
  "allocationStatus" "SerialAllocationStatus" NOT NULL DEFAULT 'ALLOCATED',
  "allocatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EditionSerial_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EditionSerial_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "Edition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EditionSerial_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EditionSerial_serialNumber_positive" CHECK ("serialNumber" >= 1)
);
CREATE UNIQUE INDEX "EditionSerial_editionId_serialNumber_key" ON "EditionSerial"("editionId", "serialNumber");
CREATE INDEX "EditionSerial_editionId_allocationStatus_idx" ON "EditionSerial"("editionId", "allocationStatus");
CREATE INDEX "EditionSerial_orderItemId_idx" ON "EditionSerial"("orderItemId");

CREATE TABLE "EditionLedger" (
  "id" UUID NOT NULL,
  "editionId" UUID NOT NULL,
  "eventType" "EditionLedgerEventType" NOT NULL,
  "quantityChange" INTEGER NOT NULL DEFAULT 0,
  "previousQuantity" INTEGER NOT NULL,
  "newQuantity" INTEGER NOT NULL,
  "orderId" UUID,
  "orderItemId" UUID,
  "actorUserId" UUID,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EditionLedger_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EditionLedger_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "Edition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EditionLedger_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "EditionLedger_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "EditionLedger_editionId_createdAt_idx" ON "EditionLedger"("editionId", "createdAt");
CREATE INDEX "EditionLedger_eventType_idx" ON "EditionLedger"("eventType");
CREATE INDEX "EditionLedger_orderId_idx" ON "EditionLedger"("orderId");

CREATE TABLE "OwnershipRecord" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "editionId" UUID NOT NULL,
  "editionSerialId" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "orderItemId" UUID NOT NULL,
  "ownershipStatus" "OwnershipStatus" NOT NULL DEFAULT 'ACTIVE',
  "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OwnershipRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OwnershipRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OwnershipRecord_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "Edition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OwnershipRecord_editionSerialId_fkey" FOREIGN KEY ("editionSerialId") REFERENCES "EditionSerial"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OwnershipRecord_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OwnershipRecord_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "OwnershipRecord_editionSerialId_key" ON "OwnershipRecord"("editionSerialId");
CREATE INDEX "OwnershipRecord_userId_acquiredAt_idx" ON "OwnershipRecord"("userId", "acquiredAt");
CREATE INDEX "OwnershipRecord_editionId_idx" ON "OwnershipRecord"("editionId");
CREATE INDEX "OwnershipRecord_orderId_idx" ON "OwnershipRecord"("orderId");

-- --------- 4. PostgreSQL Integrity & Immutability Triggers ---------

-- 4a. Edition lifecycle transitions & published quantity immutability
CREATE OR REPLACE FUNCTION beronee_enforce_edition_rules()
RETURNS TRIGGER AS $$
BEGIN
  -- Published (and later) edition totalQuantity is strictly immutable
  IF OLD."lifecycleStatus" <> 'DRAFT' AND NEW."totalQuantity" <> OLD."totalQuantity" THEN
    RAISE EXCEPTION 'Edition totalQuantity is immutable once published (edition %)', OLD."editionCode";
  END IF;

  -- Sold quantity can never decrease
  IF NEW."soldQuantity" < OLD."soldQuantity" THEN
    RAISE EXCEPTION 'Edition soldQuantity cannot decrease (edition %)', OLD."editionCode";
  END IF;

  -- Strict lifecycle state machine
  IF NEW."lifecycleStatus" <> OLD."lifecycleStatus" THEN
    IF OLD."lifecycleStatus" = 'DRAFT' AND NEW."lifecycleStatus" NOT IN ('PUBLISHED') THEN
      RAISE EXCEPTION 'Invalid edition transition: % -> %', OLD."lifecycleStatus", NEW."lifecycleStatus";
    ELSIF OLD."lifecycleStatus" = 'PUBLISHED' AND NEW."lifecycleStatus" NOT IN ('SOLD_OUT', 'CLOSED') THEN
      RAISE EXCEPTION 'Invalid edition transition: % -> %', OLD."lifecycleStatus", NEW."lifecycleStatus";
    ELSIF OLD."lifecycleStatus" = 'SOLD_OUT' AND NEW."lifecycleStatus" NOT IN ('CLOSED') THEN
      RAISE EXCEPTION 'Invalid edition transition: % -> % (sold-out editions cannot reopen)', OLD."lifecycleStatus", NEW."lifecycleStatus";
    ELSIF OLD."lifecycleStatus" = 'CLOSED' AND NEW."lifecycleStatus" NOT IN ('ARCHIVED') THEN
      RAISE EXCEPTION 'Invalid edition transition: % -> %', OLD."lifecycleStatus", NEW."lifecycleStatus";
    ELSIF OLD."lifecycleStatus" = 'ARCHIVED' THEN
      RAISE EXCEPTION 'Archived editions are permanently closed and cannot transition (%)', OLD."editionCode";
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER edition_enforce_rules
  BEFORE UPDATE ON "Edition"
  FOR EACH ROW EXECUTE FUNCTION beronee_enforce_edition_rules();

-- 4b. EditionLedger is strictly append-only
CREATE OR REPLACE FUNCTION beronee_ledger_immutable()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'EditionLedger is append-only; UPDATE and DELETE are prohibited';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER edition_ledger_immutable
  BEFORE UPDATE OR DELETE ON "EditionLedger"
  FOR EACH ROW EXECUTE FUNCTION beronee_ledger_immutable();

-- 4c. EditionSerial permanence (no deletes, no renumbering, no un-voiding)
CREATE OR REPLACE FUNCTION beronee_serial_immutable()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'EditionSerial records are permanent and cannot be deleted';
  END IF;
  IF NEW."serialNumber" <> OLD."serialNumber" OR NEW."editionId" <> OLD."editionId" THEN
    RAISE EXCEPTION 'EditionSerial number and editionId are immutable';
  END IF;
  IF OLD."allocationStatus" = 'VOIDED' AND NEW."allocationStatus" = 'ALLOCATED' THEN
    RAISE EXCEPTION 'Voided serial numbers can never be reused';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER edition_serial_immutable
  BEFORE UPDATE OR DELETE ON "EditionSerial"
  FOR EACH ROW EXECUTE FUNCTION beronee_serial_immutable();
