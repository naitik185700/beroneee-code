# BERONEE — Phase 2: Implementation Plan

This plan builds directly on the existing Next.js 16 + Prisma + PostgreSQL + Three.js/R3F architecture documented in [BERONEE_PROJECT_AUDIT.md](./BERONEE_PROJECT_AUDIT.md). No duplicate framework, database, or admin system will be introduced.

---

## 1. Proposed Architecture

- **Reuse & Extend:** Keep existing `src/lib/*`, `src/server/*`, `src/webgl/*`, and `src/app/admin/*` intact.
- **New Feature Modules:**
  - `src/components/storytelling/` — Reusable dynamic collection storytelling components.
  - `src/components/journal/` — Editorial journal cards and article renderer.
  - `src/components/edition/` — Edition badges, archival banners, scarcity/sold-out display.
  - `src/components/seo/` — JSON-LD structured data helper components (`Organization`, `Product`, `Article`).
- **Server-Side Authority:** All pricing, edition counts, sold-out checks, stock reservations, and admin audit logs execute strictly server-side against PostgreSQL.

---

## 2. Visual Design System (Phase 3)

### Color Tokens (`src/app/globals.css`)
| Token | Hex | Role |
| --- | --- | --- |
| `--beronee-ivory` | `#F1EBDD` | Primary warm editorial canvas |
| `--beronee-black` | `#171717` | Primary ink, dark campaign sections, archival surfaces |
| `--beronee-earth` | `#88745F` | Subtle accents, metadata, hairlines, editorial rules |
| `--beronee-sand` | `#B6A58B` | Secondary borders, warm highlights, timeline markers |

### Typography
- **Headings / Editorial:** `Cormorant Garamond` (`.font-editorial`), high-contrast serif, generous tracking and leading.
- **Body / UI:** `Inter`, minimal uppercase navigation (`tracking-[0.22em]`), crisp tabular numerals for edition counters & INR pricing.

### Brand Integrity
- Preserve official BERONEE handwritten logo files (`/images/beronee-logo-dark.png` and `/images/beronee-logo-light.png`) unmodified.

---

## 3. Component Structure

### Shared & Homepage (`src/components/shared/`, `src/components/storefront/`)
- `CinematicEntrance.tsx` — Optional/dismissible full-screen entrance with BERONEE logo, tagline (*"Every Discovery Begins with the Unknown."*), `ENTER THE WORLD` CTA, subtle animated ambient layers, `sessionStorage` dismissal, and immediate skip/shop access.
- `SiteHeader.tsx` — Ivory/translucent editorial nav (Collections, Journal, Craftsmanship, Archive, Search, Account, Bag) with keyboard-accessible mobile drawer.
- `SiteFooter.tsx` — Full house footer: Our Story, Collections, The Journal, Craftsmanship, Contact, Shipping & Returns, Privacy Policy, Terms & Conditions, Instagram, Newsletter.
- `HomeHeroCarousel.tsx` — Refined with Ivory/Black/Earth/Sand palette, layered parallax, animated editorial typography, and existing 3D `FabricRollExperience`.

### Dynamic Storytelling Engine (`src/components/storytelling/`)
- `CollectionHero.tsx` — Full-viewport collection universe intro with environment, inspiration label, and archival badge if archived.
- `StoryNavigation.tsx` — Sticky chapter indicator & progress rail (desktop) / compact drawer or horizontal scroller (mobile).
- `CollectionTimeline.tsx` — Vertical editorial chapter sequence connecting narrative to garments.
- `StoryChapter.tsx` — Individual chapter block supporting layout variants, fictional-narrative disclaimer badge, environment image, and motion transitions.
- `SceneBackground.tsx` — Parallax-aware layered environment backdrop with reduced-motion fallback.
- `ComicPanel.tsx` — Editorial comic-book sequence panel with caption, dialogue/narration, aspect ratio control, and subtle reveal animation.
- `IllustratedCharacter.tsx` — Layered character presentation with name, role, bio, and parallax depth.
- `ProductReveal.tsx` — Bridges narrative chapters directly to the actual limited-edition garments (shows edition status / sold-out archival lock).

### Limited-Edition Components (`src/components/edition/`)
- `EditionBadge.tsx` — Displays server-verified states only: `EDITION 01/10`, `LIMITED TO X PIECES`, `ONLY X REMAINING`, or `SOLD OUT — THIS EDITION WILL NOT RETURN.`
- `ArchivalBanner.tsx` — Permanent archive treatment for sold-out products and archived collections (no Restock / Notify Me buttons).

---

## 4. Route Structure

### Updated Storefront Routes
- `/` — Cinematic entrance + Hero + The BERONEE World + Active Collections + Craftsmanship + The Journal preview + *"Not everything is meant to be known."* + Footer.
- `/collections` — Collection catalogue index with tabs/filters: Active, Upcoming, Archived.
- `/collections/[slug]` — Renders both `PUBLISHED` and `ARCHIVED` collections. Shows dynamic story chapters first (`CollectionHero`, `CollectionTimeline`, `StoryChapter`, `ComicPanel`, `IllustratedCharacter`), followed by `ProductReveal` garment grid. Virtual slugs (`all`, `new-arrivals`, `best-sellers`, `featured`, `limited-edition`, `archive`) remain supported.
- `/products/[slug]` — Renders both `PUBLISHED` and `ARCHIVED` / sold-out products. Preserves full editorial photography, story link, edition badge, fabric/fit/shipping details; hides `Add to Bag` and disables purchasing permanently when sold out.
- `/journal` — CMS-driven editorial journal listing with category filtering.
- `/journal/[slug]` — Full article view with cover image, rich text, related collections/products, and `Article` JSON-LD.
- `/story`, `/craftsmanship`, `/contact`, `/shipping-and-returns`, `/privacy`, `/terms` — Editorial/house policy pages wired from the footer.

### SEO Routes
- `src/app/sitemap.ts` — Dynamic XML sitemap covering home, collections (including archived), products (including archived), journal articles, and house pages.
- `src/app/robots.ts` — Robots rules disallowing `/admin` and `/api`.

---

## 5. Data Model Changes (`prisma/schema.prisma`)

All changes are **additive** and preserve existing records via Prisma migration (`prisma migrate dev`).

### 5.1 Limited-Edition Fields on `Product` & `ProductVariant`
- On `Product`:
  - `editionIdentifier String?` (e.g., `COL-01-FS-01`)
  - `originalEditionQuantity Int?` (immutable once sales begin)
  - `soldQuantity Int @default(0)`
  - `isSoldOut Boolean @default(false)`
  - `publishedAt DateTime?`
  - `archivedAt DateTime?`
- On `ProductVariant`:
  - `originalQuantity Int?`
  - `editionNumber String?`

### 5.2 Collection Storytelling Models
- Extend `Collection`:
  - `subtitle String?`
  - `inspiration String?`
  - `environment String?`
  - `storyIntro String?`
  - `isFictionalNote String?`
  - `editionLabel String?`
  - `archivedAt DateTime?`
- New models:
  - `StoryChapter` (`id`, `collectionId`, `chapterNumber`, `title`, `slug`, `subtitle`, `narrative`, `environmentUrl`, `layoutVariant`, `isFictional`, `sortOrder`, `status`)
  - `ComicPanel` (`id`, `chapterId`, `title`, `caption`, `dialogue`, `imageUrl`, `alt`, `panelSize`, `sortOrder`)
  - `IllustratedCharacter` (`id`, `collectionId`, `chapterId?`, `name`, `role`, `bio`, `imageUrl`, `alt`, `sortOrder`)
  - `ChapterProduct` (join table linking `StoryChapter` ↔ `Product`)

### 5.3 Journal Model
- New model `JournalArticle`:
  - `id`, `title`, `slug` (`@unique`), `excerpt`, `body`, `category`, `coverImageUrl`, `coverImageAlt`, `authorName`, `status` (`PublishStatus`), `publishedAt`, `seoTitle`, `seoDescription`, `relatedCollectionIds String[]`, `relatedProductIds String[]`, `createdAt`, `updatedAt`.

---

## 6. Limited-Edition Inventory Architecture (Phase 7)

1. **Immutable Edition Quantity:** Once a product has `originalEditionQuantity` set and sales have started (`soldQuantity > 0`), admin API rejects silent increases unless an explicit, audited override reason is logged (or blocked entirely for strict editions).
2. **Atomic Reservation & Deduction:** Keep the existing conditional SQL `UPDATE` in `reserveStock()` and `commitReservation()`.
3. **Sold-Out Transition:** After `commitReservation()` in `confirmOrder()`, recalculate total available stock across variants; increment `Product.soldQuantity`. When available stock hits `0`, atomically set `isSoldOut = true` (preserving the product page as permanent archive).
4. **No Automatic Restock on Cancel/Refund:** Update `cancelOrder()` so:
   - `ACTIVE` (unpaid/expired) reservations are safely released back to available stock.
   - `COMMITTED` (paid/confirmed) stock is **NOT** automatically incremented back into `Inventory.quantity`. Instead, it logs an `ORDER_CANCEL_NO_RESTOCK` movement and requires explicit, audited admin action if business policy ever authorizes a reversal.
5. **Server-Side Guardrails:** `priceCart()` and `createOrder()` reject any product with `isSoldOut === true` or `status === 'ARCHIVED'`.

---

## 7. 3D & Motion Implementation Plan (Phase 6)

- Reuse existing `three`, `@react-three/fiber`, `@react-three/drei`, and `gsap`. No unnecessary heavy libraries added.
- Enhance `FabricRollScene` and `FabricRollExperience` with:
  - `prefers-reduced-motion` detection (falls back to clean editorial crossfade/static frame).
  - Lazy loading via `next/dynamic` (`ssr: false`) for off-screen 3D sections.
  - Proper WebGL/GSAP cleanup on unmount.
- Keep WebGL focused on key storytelling moments (Hero fabric roll, `/fabric-roll-demo`, craftsmanship close-up) rather than overloading every section.
- Use lightweight CSS parallax + GSAP ScrollTrigger for story chapters and comic panels so SEO text remains 100% HTML-accessible without WebGL.

---

## 8. Admin Panel Extensions (Phase 8)

Extend existing `/admin` using `AdminShell`, `useAdminCsrf`, `requirePermission`, and `audit()`:
- **Collections (`/admin/collections`):** Edit metadata (subtitle, inspiration, environment, bannerUrl, status including `ARCHIVED`), manage `StoryChapter`, `ComicPanel`, and `IllustratedCharacter` records via `/api/admin/collections/[id]/chapters`.
- **Products (`/admin/products`):** Expose `editionIdentifier`, `originalEditionQuantity`, `soldQuantity`, `isSoldOut`, and archive controls.
- **Journal (`/admin/journal`):** Full CRUD for `JournalArticle` via `/api/admin/journal` (`cms.read` / `cms.update` / `cms.publish`).
- **Inventory (`/admin/inventory`):** Display `originalEditionQuantity`, `reserved`, `sold`, `available`, and block silent increases above original edition quantity with clear error & audit logging.

---

## 9. Security, SEO & Performance

- **Security:** Keep Argon2id, DB sessions, CSRF tokens, RBAC permissions, Zod validation, raw-body Razorpay HMAC verification, and idempotency keys.
- **SEO:** Add `generateMetadata` (unique titles, descriptions, canonical URLs, Open Graph) to `/`, `/collections`, `/collections/[slug]`, `/products/[slug]`, `/journal`, `/journal/[slug]`. Add JSON-LD (`Organization`, `Product`, `Article`), `sitemap.ts`, and `robots.ts`.
- **Accessibility:** Semantic landmarks, keyboard navigation on menus/galleries/story navigation, alt text on all images, WCAG contrast checks on Ivory/Black/Earth/Sand, and reduced-motion support.

---

## 10. Testing Strategy (Phase 9)

- **Existing Commerce Tests:** Run `npx.cmd vitest run` (update tests only where limited-edition no-auto-restock behavior intentionally changes expectations).
- **New Checks:**
  - Verify concurrent checkout cannot oversell a limited edition.
  - Verify cancelled committed orders do **not** auto-restock.
  - Verify sold-out products remain accessible at `/products/[slug]` with Add to Bag removed.
  - Verify archived collections remain accessible at `/collections/[slug]`.
  - Verify admin RBAC & CSRF protection on new chapter/journal endpoints.
- **Quality Gates:** `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build`.
- **Responsive Verification:** Verify desktop, laptop, tablet, and mobile layouts on localhost.

---

## 11. Next Step

Phase 1 (Audit) and Phase 2 (Implementation Plan) are complete. Awaiting confirmation to begin **Phase 3 (Design System)** through **Phase 9 (Testing & Hardening)**, tracking progress in `BERONEE_IMPLEMENTATION_PROGRESS.md`.
