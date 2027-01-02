# BERONEE 2.0 — Phase 2 Architecture Specification (Luxury Storefront Experience)

**Branch:** `feature/beronee-phase-2-luxury-storefront`
**Baseline Commit:** `5467e41dca252892e799064f88988f3e83fa3bd5`
**Schema Changes:** **None** (reuses existing Phase 1 Edition Engine, Storytelling, Journal, and Commerce schema directly)

---

## 1. Objectives & Architectural Principles

- **Server Components by Default:** All storefront pages (`/`, `/collections`, `/collections/[slug]`, `/products/[slug]`, `/archive`, `/journal`) query PostgreSQL directly on the server with zero client-side inventory authority.
- **Single Source of Truth:** Product availability, edition code, fixed production quantity, sold quantity, and lifecycle status (`DRAFT`, `PUBLISHED`, `SOLD_OUT`, `CLOSED`, `ARCHIVED`) are read exclusively from the Phase 1 `Edition` + `EditionVariantAllocation` + `Inventory` tables.
- **No Heavy 3D Overhead:** Storefront pages remain fast, clean, and WebGL-free (preserving the user's clean-ecommerce hero direction).
- **Brand Palette:**
  - Ivory `#F1EBDD`
  - Obsidian `#171717`
  - Antique `#88745F`
  - Porcelain `#F7F3EA`
- **Original Creative Direction:** Official BERONEE handwritten logo preserved untouched. No competitor imagery or storylines copied. Existing placeholder media (`public/textures/*`) is explicitly documented until final owned/licensed photography is uploaded via `/admin/products`.

---

## 2. Routing Architecture

| Route | Component Type | Data Source |
| --- | --- | --- |
| `/` | Server Component | `ContentBlock(home.hero)`, `Collection`, `Product` + `Edition` + `Inventory`, `Category` |
| `/collections` | Server Component | `Collection` (Active + Archived) |
| `/collections/[slug]` | Server Component | `Collection` + `StoryChapter` + `ComicPanel` + `IllustratedCharacter` + `ChapterProduct` + `Product` + `Edition` |
| `/products/[slug]` | Server Component + `ProductDetailClient` | `Product` (`PUBLISHED` & `ARCHIVED`) + `Edition` + `EditionVariantAllocation` + `ProductVariant` + `Inventory` |
| `/archive` | Server Component | Dedicated Permanent Edition Archive listing closed/sold-out/archived `Edition` & `Product` records |
| `/journal` | Server Component | `JournalArticle` (published DB records with clean empty/editorial fallback) |
| `/sitemap.xml` | Dynamic MetadataRoute | All static pages, `/archive`, collections (active + archived), products (active + archived) |

---

## 3. Edition Engine Storefront Integration

### Product Detail Page (`/products/[slug]`)
- Displays formal `Edition` data when linked:
  - `editionCode` (e.g., `ED-001`)
  - `editionName`
  - `totalQuantity` (fixed run)
  - `soldQuantity`
  - Remaining available units computed server-side from `Math.min(variantInventoryAvailable, editionRemaining)`
  - `lifecycleStatus` (`PUBLISHED`, `SOLD_OUT`, `CLOSED`, `ARCHIVED`)
- When `edition.lifecycleStatus !== 'PUBLISHED'` OR `product.isSoldOut` OR `product.status === 'ARCHIVED'` OR total available is `0`:
  - Disables purchasing completely.
  - Hides `Add to Bag` button and quantity controls.
  - Renders `ArchivalBanner` (*"Sold Out — Permanent Archive. This edition will never return."*).
  - Never shows Restock or Notify Me buttons.
- Includes `Product` + `BreadcrumbList` JSON-LD structured data, dynamic `generateMetadata` (title, description, canonical URL, Open Graph), and accessible keyboard-navigable gallery with zoom toggle.

### Permanent Edition Archive (`/archive` & `/collections/archive`)
- Dedicated `/archive` route presenting closed, sold-out, and archived editions with:
  - Original campaign imagery
  - Edition code, title, fixed production quantity, and lifecycle status
  - Permanent link to the preserved product page (`/products/[slug]`)
  - Archive SEO metadata & `BreadcrumbList` JSON-LD.

### Collections Storytelling (`/collections/[slug]`)
- Now loads live `StoryChapter`, `ComicPanel`, `IllustratedCharacter`, and `ChapterProduct` relations directly from PostgreSQL and renders `CollectionTimeline` above the collection garment grid whenever chapters exist.
- Adds `BreadcrumbList` JSON-LD and dynamic Open Graph metadata.

---

## 4. Accessibility & Quality Fixes
- Fix pre-existing ESLint error & warning in `src/components/storefront/CinematicEntrance.tsx` (`useCallback` + deferred state check) so `npm.cmd run lint` passes cleanly with **0 errors**.
- Ensure semantic landmarks (`<main>`, `<nav>`, `<article>`, `<section>`, `<figure>`), keyboard navigation (`Escape` handlers, focus-visible rings), explicit `alt` text, and `prefers-reduced-motion` support across all updated components.
