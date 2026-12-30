# BERONEE — Phase 1: Existing Project Audit

**Audit Type:** Read-only inspection (no application source code modified)
**Repository Path:** `beronee-main/`
**Date:** 2026-12-29

---

## 1. Framework, Runtime & Package Manager

| Item | Current Value |
| --- | --- |
| Package Name | `beronee-fabric-roll` (`1.0.0`) |
| Framework | Next.js `16.5.3` (App Router, Turbopack) |
| UI Runtime | React `19.3.1`, React DOM `19.3.1` |
| Language | TypeScript `5.8.0` |
| Styling | Tailwind CSS `4.1.0` (`@tailwindcss/postcss`) |
| Database / ORM | PostgreSQL + Prisma `6.19.3` (`@prisma/client`) |
| Local Dev DB | `embedded-postgres` `19.0.0-beta.20` (`scripts/dev-db.ts`, port `54329`) |
| 3D / WebGL | `three` `0.187.0`, `@react-three/fiber` `9.8.2`, `@react-three/drei` `10.7.9` |
| Animation | `gsap` `3.15.1` (no `framer-motion` installed) |
| Charts | `recharts` `3.11.3` |
| Auth / Crypto | `@node-rs/argon2` `2.2.2`, Node `crypto` (SHA-256 sessions, HMAC-SHA256 webhooks) |
| Validation | `zod` `4.6.7` |
| Payments | `razorpay` `2.9.8` |
| Testing | `vitest` `5.1.2` (`tests/commerce.test.ts`, `tests/globalSetup.ts`) |
| Package Manager | `npm` (`package-lock.json`); on Windows PowerShell use `npm.cmd` / `npx.cmd` |
| Node Version | `v26.15.1` |

> **Note:** `package.json#prisma` is used for seeding (`tsx prisma/seed.ts`); Prisma 6 warns it will be deprecated in Prisma 7 in favor of `prisma.config.ts`.

---

## 2. Repository Structure & Assets

```text
beronee-main/
├── prisma/
│   ├── schema.prisma              # 50+ normalized models (RBAC, catalogue, orders, CMS, audit)
│   ├── seed.ts                    # Idempotent RBAC + dev data seed
│   └── migrations/20261220165740_init/
├── public/
│   ├── images/
│   │   ├── beronee-logo-dark.png  # Official black line-art logo (MUST BE PRESERVED)
│   │   ├── beronee-logo-light.png # Official light logo variant
│   │   └── beronee-logo-original.jpg
│   └── textures/
│       ├── adventurer.jpg
│       ├── historian.jpg
│       └── linen-back.jpg
├── scripts/dev-db.ts              # Embedded PostgreSQL runner
├── src/
│   ├── app/                       # Next.js App Router pages & API route handlers
│   ├── components/
│   │   ├── admin/                 # AdminShell, useAdminCsrf
│   │   ├── fabric/                # BeroneeEditorialPage, FabricControls, FabricRollExperience, FabricScrollController
│   │   ├── shared/                # CartProvider, SiteHeader, SiteFooter
│   │   └── storefront/            # HomeHero3D, HomeHeroCarousel, ProductCard, ProductDetailClient
│   ├── lib/                       # api, auth, email, format, money, payments, prisma, rateLimit
│   ├── server/
│   │   ├── policies/permissions.ts
│   │   └── services/              # inventory, orders, pricing
│   └── webgl/
│       ├── components/            # FabricRollScene, FabricRollTransition, WebGLFallback
│       ├── shaders/               # fabricRollShader.ts (custom GLSL)
│       └── utils/textureUtils.ts
└── tests/
    ├── commerce.test.ts
    └── globalSetup.ts
```

---

## 3. Existing Routes

### Storefront Pages
- `/` — Editorial homepage with 3D `HomeHeroCarousel`, philosophy, featured collections, new arrivals, best sellers, craftsmanship section.
- `/collections/[slug]` — Supports virtual slugs (`all`, `new-arrivals`, `best-sellers`, `featured`, `limited-edition`) and DB collection slugs with category/size/search/sort/pagination filters.
- `/products/[slug]` — Product detail page with images, variant selector, reviews, and related products.
- `/cart` — Shopping bag page.
- `/checkout` — Checkout page (COD & Razorpay).
- `/orders/track` — Order tracking page.
- `/account` — Customer account, addresses, orders, wishlist.
- `/fabric-roll-demo` — Standalone interactive 3D fabric roll study.

### Admin Pages (`src/app/admin/`)
- `/admin`, `/admin/login`, `/admin/dashboard`
- `/admin/products`, `/admin/categories`, `/admin/collections`, `/admin/inventory`
- `/admin/orders`, `/admin/payments`, `/admin/returns`, `/admin/customers`
- `/admin/marketing`, `/admin/reviews`, `/admin/cms`, `/admin/reports`, `/admin/users`, `/admin/settings`

### API Endpoints (`src/app/api/`)
- **Auth:** `login`, `logout`, `me`, `register`, `password-reset`
- **Storefront:** `products`, `products/[slug]`, `categories`, `collections`, `cart`, `checkout`, `orders`, `orders/[id]`, `payments/verify`, `webhooks/razorpay`, `reviews`, `newsletter`, `cms`
- **Account:** `account/addresses`, `account/profile`, `account/wishlist`
- **Admin:** `dashboard`, `products`, `products/[id]`, `categories`, `collections`, `inventory`, `orders`, `orders/[id]`, `payments`, `returns`, `customers`, `coupons`, `reviews`, `cms`, `reports`, `settings`, `users`

---

## 4. Database Schema Audit (`prisma/schema.prisma`)

50+ models exist across auth/RBAC, catalogue, inventory, cart, coupons, orders, payments, refunds, webhooks, shipping, returns, marketing, reviews, CMS, settings, notifications, and audit logs.

### Key Strengths
- Strong normalization with UUID primary keys and soft deletes (`deletedAt`) on core entities.
- Separate `Inventory` and `InventoryMovement` audit trail plus `StockReservation` with `expiresAt`.
- `PaymentWebhookEvent` table with unique `eventId` for webhook deduplication.
- `OrderStatusHistory` and `AuditLog` models already in place.
- `PublishStatus` enum already supports `DRAFT`, `PUBLISHED`, `ARCHIVED`.

### Critical Gaps vs. Master Brief
1. **Limited-Edition Fields Missing:** `Product` only has `isLimited: Boolean`. Missing: `originalEditionQuantity`, `soldQuantity`, `editionIdentifier`, `publishedAt`, and explicit `isSoldOut` / archival enforcement. `ProductVariant` has no `originalQuantity` or `editionNumber`.
2. **Storytelling Engine Missing:** `Collection` only has `name`, `slug`, `description`, `bannerUrl`, `isFeatured`, `sortOrder`, `status`, `publishAt`, `seoTitle`, `seoDescription`. No models for story chapters, comic panels, illustrated characters, or scene backgrounds.
3. **Journal / Articles Missing:** `Page` and `ContentBlock` exist, but there is no dedicated `JournalArticle` model with cover image, category, rich text body, SEO fields, publication date, or relations to collections/products.
4. **Archived Content Blocked on Storefront:**
   - `src/app/collections/[slug]/page.tsx` queries `status: 'PUBLISHED'` only → archived collections cannot be viewed.
   - `src/app/products/[slug]/page.tsx` queries `status: 'PUBLISHED'` only → sold-out/archived products return 404 instead of remaining in the permanent archive.

---

## 5. Commerce, Inventory & Security Audit

### Strengths
- **Server-side pricing** (`src/server/services/pricing.ts`): Reads DB prices only; computes GST-inclusive tax, coupon rules, and shipping zones/rates server-side.
- **Atomic stock reservation** (`src/server/services/inventory.ts`): Single conditional SQL `UPDATE` ensures `(quantity - reserved) >= qty` under concurrency.
- **Idempotent order creation** (`src/server/services/orders.ts`): Unique `idempotencyKey` prevents duplicate orders on retry/concurrency.
- **Payment webhook security** (`src/app/api/webhooks/razorpay/route.ts`): Verifies HMAC-SHA256 signature on raw body, deduplicates by `eventId`, validates captured amount against DB payment amount.
- **Auth & RBAC** (`src/lib/auth.ts`, `src/server/policies/permissions.ts`): Argon2id hashing, SHA-256 hashed DB session tokens, separate `bn_session` / `bn_admin_session` cookies, CSRF header validation (`x-csrf-token`), 7 roles with 30+ permission keys.

### Risks & Rule Violations vs. Master Brief
1. **Automatic Restocking on Cancel (`src/server/services/orders.ts:141-145`):** `cancelOrder()` currently increments `Inventory.quantity` when cancelling a `COMMITTED` reservation (`reason: 'ORDER_CANCEL'`). This violates the brief's limited-edition rule that cancelled/refunded committed stock must not be restored automatically without an explicit, audited business rule.
2. **Unbounded Manual Stock Increases (`src/server/services/inventory.ts:38-53`):** `adjustStock()` allows staff to increase `quantity` to any integer without checking against an immutable `originalEditionQuantity`.
3. **Sold-Out Enforcement:** No permanent `SOLD_OUT` transition or automatic removal of `Add to Bag` / archival lock when edition inventory reaches zero.
4. **No Cron / Background Runner:** `expireStaleReservations()` exists in `orders.ts` but has no scheduled runner configured.

---

## 6. Design System, 3D & SEO Audit

### Design System Gap
- Current `globals.css` uses pure monochrome tokens (`#f7f7f5`, `#efefed`, `#ffffff`, `#0c0c0c`, `#262626`).
- Brief requires: **Ivory `#F1EBDD`, Black `#171717`, Earth `#88745F`, Sand `#B6A58B`** with high-contrast serif headings, modern sans-serif body, generous whitespace, and editorial asymmetry.
- Official BERONEE logo files (`beronee-logo-dark.png`, `beronee-logo-light.png`) are properly referenced via `next/image` and can be preserved untouched.

### 3D / WebGL Status
- Existing `src/webgl/` implementation is well-structured: custom GLSL `fabricRollShader.ts`, `FabricRollScene.tsx` with dynamic `EditorialCameraRig`, WebGL availability detection, mobile detection, context-loss recovery, and `WebGLFallback`.
- **Gap:** Should also honor `prefers-reduced-motion` directly inside 3D/animation controllers and lazy-load off-screen canvases.

### Admin Panel Status
- `src/app/admin/collections/page.tsx` is a minimal table + quick-create form (no edit, archive toggle, banner upload, or storytelling chapter editor).
- Other admin routes are wired through `AdminShell` with permission-filtered navigation and CSRF hooks.

### SEO & Accessibility Gaps
- **Missing:** `src/app/sitemap.ts` and `src/app/robots.ts`.
- **Missing:** Dynamic `generateMetadata` (titles, descriptions, canonical URLs, Open Graph) on `/`, `/collections/[slug]`, `/products/[slug]`, and future journal pages (only `/fabric-roll-demo` exports metadata).
- **Missing:** JSON-LD structured data (`Organization`, `Product`, `Article`).
- `html` respects `prefers-reduced-motion: reduce` for smooth scrolling in `globals.css`.

---

## 7. External Integrations & Blockers

| Integration | Status | Notes |
| --- | --- | --- |
| Embedded PostgreSQL | **Active (Local)** | Running on `localhost:54329`, migrated and seeded |
| Razorpay | **Unconfigured** | `RAZORPAY_*` keys blank in `.env`; online checkout returns `503` until provided; COD works |
| S3 / R2 Object Storage | **Unconfigured** | `S3_*` keys blank in `.env`; currently serving static assets from `public/` |
| Transactional Email | **Unconfigured** | `EMAIL_PROVIDER_API_KEY` blank in `.env` |
| Next.js `images` | `unoptimized: true` | Configured in `next.config.ts` |

---

## 8. Summary & Readiness for Phase 2

The existing codebase has a **strong production-grade commerce, RBAC, and WebGL foundation** worth extending rather than rewriting. The primary work required to fulfill the BERONEE Master Brief falls into five areas:
1. **Design system & brand world** (Ivory/Black/Earth/Sand tokens, cinematic entrance, editorial homepage, footer).
2. **Dynamic collection storytelling engine** (Prisma models + reusable chapter/comic/character components + `/collections/[slug]` story-first layout).
3. **Strict limited-edition inventory & archival lifecycle** (immutable original edition quantity, sold tracking, no auto-restock on cancel, permanent sold-out/archived pages).
4. **BERONEE Journal CMS & Admin extensions** (journal articles + collection/chapter/edition management in existing `/admin`).
5. **SEO, structured data, accessibility & responsive polish** (`sitemap.ts`, `robots.ts`, `generateMetadata`, JSON-LD, reduced-motion).
