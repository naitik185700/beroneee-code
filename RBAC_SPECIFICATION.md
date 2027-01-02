# BERONEE 2.0 — RBAC Specification

## 1. Existing Architecture

BERONEE uses database-backed roles and permissions (`Role`, `Permission`, `RolePermission`, `UserRole`) with seven staff roles and server-side permission checks in `src/server/policies/permissions.ts` and `src/lib/auth.ts`.

Existing 33 permissions cover products, categories, collections, media, orders, payments, refunds, inventory, customers, returns, shipping, marketing, coupons, reviews, CMS, reports, dashboard, users, settings, and audit logs.

---

## 2. New Phase 1 Edition & Ownership Permissions

9 new permissions are added (total: **42 permissions**):

| Permission Key | Description |
| --- | --- |
| `editions.read` | View editions, allocations, and lifecycle status |
| `editions.create` | Create new draft editions |
| `editions.update` | Edit draft edition details and variant allocations |
| `editions.publish` | Validate and publish a draft edition (locks quantity immutably) |
| `editions.close` | Close an active or sold-out edition |
| `editions.archive` | Permanently archive a closed edition |
| `editions.ledger.read` | Read append-only `EditionLedger` events |
| `editions.ownership.read` | View customer ownership records |
| `editions.ownership.manage` | Manage ownership status updates (e.g., transfer/revocation with audit log) |

---

## 3. Role-Permission Matrix (Edition Permissions)

| Role | read | create | update | publish | close | archive | ledger.read | ownership.read | ownership.manage |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `SUPER_ADMIN` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `ADMIN` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `PRODUCT_MANAGER` | ✅ | ✅ | ✅ | — | — | — | — | — | — |
| `ORDER_MANAGER` | ✅ | — | — | — | — | — | ✅ | ✅ | — |
| `INVENTORY_MANAGER` | ✅ | — | — | — | — | — | ✅ | — | — |
| `MARKETING_MANAGER` | ✅ | — | — | — | — | — | — | — | — |
| `CUSTOMER_SUPPORT` | ✅ | — | — | — | — | — | — | ✅ | — |

---

## 4. Separation of Duties

- **`PRODUCT_MANAGER`** can draft editions and configure variant allocations but **cannot** publish, close, archive, or modify ownership records.
- **`ORDER_MANAGER` / `CUSTOMER_SUPPORT`** can inspect ownership records for client care but **cannot** alter editions or mutate ownership records.
- **`INVENTORY_MANAGER`** can read editions and the append-only ledger but **cannot** publish or increase edition ceilings.
- **Only `SUPER_ADMIN` and `ADMIN`** can execute irreversible lifecycle transitions (`publish`, `close`, `archive`) and `ownership.manage` actions.

---

## 5. Server-Side Enforcement & Audit Requirements

- Every `/api/admin/**` route invokes `requirePermission('<key>')` before accessing data or executing mutations.
- All state-changing cookie-authenticated requests validate `x-csrf-token` via constant-time `timingSafeEqual`.
- Customer ownership endpoint (`GET /api/account/ownership`) uses `requireCustomer()` and filters strictly by `where: { userId: ctx.userId }`.
- Every edition mutation writes both an `AuditLog` entry (actor, action, entity, metadata, client IP) and an append-only `EditionLedger` entry inside PostgreSQL.
- `prisma/seed.ts` upserts all permissions and syncs `RolePermission` idempotently.
