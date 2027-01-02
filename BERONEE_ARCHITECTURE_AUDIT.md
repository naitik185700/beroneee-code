# BERONEE 2.0 — Phase 0: Repository Architecture Audit

**Audit Type:** Read-only baseline audit (no database schema or application code modified in Phase 0)
**Repository:** `https://github.com/naitik185700/beroneee-code` (local: `beronee-main/`)
**HEAD Commit:** `a749428` (*Add admin clothing photo upload API and product image uploader*)
**Date:** 2027-01-02

---

## 1. Git & Working Tree Baseline

Uncommitted local changes (from the recent request to remove the 3D roll effect from the storefront for a clean ecommerce layout):
- `M src/app/craftsmanship/page.tsx`
- `M src/app/page.tsx`
- `M src/app/sitemap.ts`
- `M src/components/shared/SiteHeader.tsx`
- `M src/components/storefront/HomeHeroCarousel.tsx`

---

## 2. Scale & Stack Inventory

| Metric | Value |
| --- | --- |
| Source files under `src/` | `118` |
| Prisma models (`prisma/schema.prisma`) | `58` |
| Framework | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5.8.0` |
| Database / ORM | PostgreSQL + Prisma `6.19.3` (`embedded-postgres` for local dev on port `54329`) |
| Styling | Tailwind CSS `4.1.0` (Ivory `#F1EBDD`, Obsidian `#171717`, Antique `#88745F`, Sand `#B6A58B`, Porcelain `#F7F3EA`) |
| Animation / 3D | `gsap` `3.15.1`, `three` `0.187.0`, `@react-three/fiber` `9.8.2`, `@react-three/drei` `10.7.9` (currently removed from storefront hero per user request; preserved in `src/webgl/` and `/fabric-roll-demo`) |
| Auth & Security | `@node-rs/argon2`, SHA-256 hashed DB sessions (`bn_session` / `bn_admin_session`), CSRF header (`x-csrf-token`), persistent login lockout + in-memory IP burst guard (`src/lib/rateLimit.ts`), 7-role RBAC (`src/server/policies/permissions.ts`) |
| Payments | `razorpay` `2.9.8` (HMAC-SHA256 checkout & raw-body webhook verification; unconfigured in `.env`) |
| Email | Stub provider (`src/lib/email.ts`) — returns `{ delivered: false }` until `EMAIL_PROVIDER_API_KEY` is set |
| Testing | Vitest `5.1.2` (`tests/commerce.test.ts`, `tests/globalSetup.ts`) |

---

## 3. Existing Public Media Assets

Only 6 files exist under `public/`:
- `public/images/beronee-logo-dark.png` (Official BERONEE logo — **preserve untouched**)
- `public/images/beronee-logo-light.png` (Official BERONEE light logo — **preserve untouched**)
- `public/images/beronee-logo-original.jpg`
- `public/textures/adventurer.jpg`
- `public/textures/historian.jpg`
- `public/textures/linen-back.jpg`

**Media Gap:** No dedicated garment product photos or character/comic illustration assets are committed yet. The local upload API (`POST /api/admin/upload`) writes to local disk (`public/images/products/` or `public/images/collections/`), which is suitable for local dev but **not** for ephemeral production filesystems (S3/R2 abstraction required in Phase 3/6).

---

## 4. Domain-by-Domain Gap Analysis vs. BERONEE 2.0 Brief

| Domain | Current State | Required for BERONEE 2.0 |
| --- | --- | --- |
| **A. Storefront & Editorial** | Clean ecommerce homepage, `/collections`, `/collections/[slug]`, `/products/[slug]`, `/story`, `/craftsmanship`, `/journal`, `/contact`, `/shipping-and-returns`, `/privacy`, `/terms`. | Wire sections to dynamic CMS `ContentBlock` records; add dedicated `/archive` and `/atelier` aliases/pages; add cinematic original storytelling uniting real-human photography & original illustrated characters. |
| **B. Collection Management** | `Collection` model has `subtitle`, `storyIntro`, `inspiration`, `environment`, `isFictionalNote`, `editionLabel`, `archivedAt`. Admin page supports quick-create & list. | Full Collection Studio (edit, publish/archive, banner upload, chapter/panel/character management). |
| **C. Limited Edition Engine** | `Product` has `editionIdentifier`, `originalEditionQuantity`, `soldQuantity`, `isSoldOut`, `publishedAt`, `archivedAt`. `ProductVariant` has `editionNumber`, `originalQuantity`. | Formalize `Edition`, `EditionVariantAllocation`, `EditionSerial` (permanent, unique, never-reused serial numbers), DB triggers/constraints enforcing immutability & positive quantity matching, and strict lifecycle states. |
| **D. Inventory & Reservations** | Atomic conditional SQL `reserveStock()`, `commitReservation()`, `InventoryMovement` ledger, `StockReservation` with `expiresAt`. `cancelOrder()` no longer auto-restocks committed stock. | Add DB-backed permanent `EditionLedger` / immutability checks; scheduled/invoked `expireStaleReservations()`; update `tests/commerce.test.ts` (line 84 still asserts the old auto-restock behavior!). |
| **E. Commerce & Payments** | Idempotent `createOrder()`, Razorpay signature & raw-body webhook deduplication (`PaymentWebhookEvent`), COD support. | Allocate permanent `EditionSerial` strictly inside the capture/confirmation transaction; generate `OwnershipRecord` automatically after payment capture; test 100 concurrent checkout attempts against 10 units. |
| **F. Customer Ownership** | **Missing.** No `OwnershipRecord` model or `/account/ownership` UI. | Add `OwnershipRecord` linked to `User`, `Order`, `OrderItem`, `Edition`, `EditionSerial`; render verifiable ownership certificates in customer account. |
| **G. Editorial CMS** | `StoryChapter`, `ComicPanel`, `IllustratedCharacter`, `ChapterProduct`, `JournalArticle`, `ContentBlock`, `Page` exist in Prisma schema. | Add APIs & House Studio UI for `Draft → Validate → Preview → Publish Now → Live` workflow; wire `/journal` and `/collections/[slug]` directly to DB records. |
| **H. Archive** | `/collections/archive` and archived `/products/[slug]` remain viewable without `Add to Bag`. | Add dedicated Archive index with edition metadata, sold-out dates, original quantities, and Archive SEO. |
| **I. Media Infrastructure** | Local-disk upload at `/api/admin/upload` (`JPG`/`PNG`/`WEBP`, max 5 MB). `MediaAsset` table exists in schema. | Create storage provider abstraction (`local` + `S3/R2`), persist uploads in `MediaAsset` with alt text/dimensions, support CDN URLs & responsive derivatives. |
| **J. Admin & RBAC** | 7 roles, 33 permission keys in `src/server/policies/permissions.ts`. 15 admin routes inside `AdminShell`. | Extend permissions with `editions.*`, `editorial.*`, `ownership.*`, `media.upload`; build **BERONEE House Studio** modules (Edition Studio, Editorial Studio, Campaign Studio, Media Library, Audit Centre). |
| **K. Analytics & Reporting** | `/admin/dashboard` with Recharts revenue bar chart + `/admin/reports`. | Add edition sell-through, reservation expiry, archive metrics, and export controls. |

---

## 5. Critical Audit Findings & Risks

1. **Stale Unit Test (`tests/commerce.test.ts:84-90`):** Test `'restocks on cancellation'` expects `cancelOrder()` to increment `Inventory.quantity` back from `3` to `5`. Under BERONEE 2.0 rules, committed stock **must not** auto-restock on cancellation or return.
2. **Formal Serial/Ownership Gap:** `Product.soldQuantity` tracks aggregate units sold, but there is no `EditionSerial` or `OwnershipRecord` table yet, so permanent per-unit serial allocation (`01/10`..`10/10`) and customer ownership records do not exist.
3. **Production Media Storage:** `/api/admin/upload` writes directly to `public/images/`, which does not persist on serverless/ephemeral production hosts.
4. **External Keys Unconfigured:** `RAZORPAY_*`, `S3_*`, and `EMAIL_PROVIDER_API_KEY` are blank in `.env`.
5. **Migration History Drift:** Phase 3–7 additive schema changes were applied via `prisma db push` in local dev. **Per BERONEE 2.0 constraint #16**, a clean versioned Prisma migration must be generated for Phase 1 onwards (never `prisma db push` in production).
6. **Legal / Copyright Note on Imagery & Storylines:** BERONEE must use **original** storylines, **original** illustrated characters, and **properly licensed / user-supplied** photography — copyrighted Dior photographs, artwork, or proprietary storylines cannot be copied into this repository.

---

## 6. Recommended Phase 1 Starting Point

1. Add formal `Edition`, `EditionVariantAllocation`, `EditionSerial`, `EditionLedger`, and `OwnershipRecord` models to `prisma/schema.prisma` with unique constraints and a versioned SQL migration (including immutability triggers).
2. Extend `src/server/policies/permissions.ts` with `editions.*`, `editorial.*`, and `ownership.*` permissions.
3. Update `confirmOrder()` / `applyCapturedPayment()` to allocate unique `EditionSerial` rows and create `OwnershipRecord` entries atomically.
4. Update `tests/commerce.test.ts` and add the mandatory **100 concurrent checkout attempts against 10 units** concurrency suite + immutability & RBAC tests.
