# BERONEE 2.0 — Edition Engine Specification

## 1. Architecture Overview

The Edition Engine is the authoritative limited-edition subsystem in the BERONEE modular monolith. It governs fixed-quantity production runs, variant-level ceilings, permanent per-unit serial allocation, append-only edition ledger auditing, and digital customer ownership records.

**Core Principle:**
> Every edition is limited. Every creation has a story. Once an edition is closed, it never returns.

Existing `Inventory` (`quantity`, `reserved`) remains the operational variant stock source for cart/checkout reservations. `Edition` and `EditionVariantAllocation` establish the **fixed, immutable ceiling** above `Inventory`, guaranteeing that total allocated and sold quantities can never exceed `Edition.totalQuantity`.

---

## 2. Database Models & Relationships

| Model | Purpose | Key Constraints |
| --- | --- | --- |
| `Edition` | Fixed-quantity production run bound to a `Product` | `editionCode` `@unique`, `totalQuantity > 0`, `allocatedQuantity >= 0`, `soldQuantity >= 0`, `soldQuantity <= totalQuantity`, `allocatedQuantity <= totalQuantity` |
| `EditionVariantAllocation` | Per-variant slice of the edition ceiling | `@@unique([editionId, productVariantId])`, `allocatedQuantity >= 0`, `soldQuantity >= 0`, `soldQuantity <= allocatedQuantity` |
| `EditionSerial` | Permanent, never-reused unit serial number | `@@unique([editionId, serialNumber])`, `serialNumber >= 1`, `orderItemId` nullable FK (`ON DELETE RESTRICT`) |
| `EditionLedger` | Append-only audit stream for edition events | PostgreSQL trigger blocks `UPDATE` and `DELETE` |
| `OwnershipRecord` | Verifiable customer ownership record tied to a paid serial | `editionSerialId` `@unique` (1-to-1 with serial), FK to `User`, `Edition`, `Order`, `OrderItem` |

### Enums
- `EditionLifecycleStatus`: `DRAFT`, `PUBLISHED`, `SOLD_OUT`, `CLOSED`, `ARCHIVED`
- `SerialAllocationStatus`: `ALLOCATED`, `VOIDED`
- `OwnershipStatus`: `ACTIVE`, `TRANSFERRED`, `REVOKED`
- `EditionLedgerEventType`: `EDITION_CREATED`, `EDITION_UPDATED`, `ALLOCATION_SET`, `EDITION_PUBLISHED`, `SALE_COMMITTED`, `SERIAL_ALLOCATED`, `SERIAL_VOIDED`, `OWNERSHIP_CREATED`, `EDITION_SOLD_OUT`, `EDITION_CLOSED`, `EDITION_ARCHIVED`, `ORDER_CANCEL_NO_RESTOCK`, `RETURN_NO_REPLENISH`

---

## 3. Edition Lifecycle & Valid Transitions

```text
DRAFT ──► PUBLISHED ──► SOLD_OUT ──► CLOSED ──► ARCHIVED
              │                                    ▲
              └──────────► CLOSED ─────────────────┘
```

- `DRAFT` → `PUBLISHED` (only when `totalQuantity > 0` and sum of `EditionVariantAllocation.allocatedQuantity === totalQuantity`)
- `PUBLISHED` → `SOLD_OUT` (automatic when `soldQuantity === totalQuantity`, or explicit admin close-out)
- `PUBLISHED` → `CLOSED` (manual early closure)
- `SOLD_OUT` → `CLOSED`
- `CLOSED` → `ARCHIVED`
- `SOLD_OUT`, `CLOSED`, `ARCHIVED` can **never** transition back to `PUBLISHED` or `DRAFT`.
- Enforced in both TypeScript (`EDITION_TRANSITIONS`) and a PostgreSQL `BEFORE UPDATE` trigger (`edition_enforce_rules`).

---

## 4. Allocation Rules

1. `totalQuantity` must be strictly positive (`> 0`).
2. Variant allocations can only be modified while `lifecycleStatus === 'DRAFT'`.
3. Before publication:
   - At least one variant allocation must exist.
   - Sum of `EditionVariantAllocation.allocatedQuantity` must equal `Edition.totalQuantity` exactly.
   - Each variant must belong to `Edition.productId`.
4. After publication (`PUBLISHED`, `SOLD_OUT`, `CLOSED`, `ARCHIVED`):
   - `totalQuantity` is **immutable** (blocked by both service layer and PostgreSQL trigger).
   - `allocatedQuantity` cannot increase beyond `totalQuantity`.

---

## 5. Serial Generation & Immutability

- Serial numbers are sequential integers `1..totalQuantity` within each `editionId`.
- Allocated **only inside a PostgreSQL transaction after verified payment capture** (or confirmed COD when enabled). Never allocated during unverified checkout or frontend redirects.
- Under concurrency, the edition row is locked via `SELECT ... FROM "Edition" WHERE id = $1 FOR UPDATE`.
- Next serial number is computed monotonically from `COALESCE(MAX("serialNumber"), 0) + 1`, protected by `UNIQUE ("editionId", "serialNumber")`.
- Voided serial numbers (`allocationStatus = 'VOIDED'`) remain permanently in the table and are **never reused**.
- `DELETE` on `EditionSerial` is prohibited by trigger (`edition_serial_no_delete`).

---

## 6. Append-Only Ledger

- Every significant event appends a row to `EditionLedger` with `previousQuantity`, `quantityChange`, `newQuantity`, `orderId`, `orderItemId`, `actorUserId`, and JSON `metadata`.
- A PostgreSQL trigger (`edition_ledger_immutable`) raises an exception on any `UPDATE` or `DELETE` attempt against `EditionLedger`.

---

## 7. Ownership Records

- Generated automatically when a serial is allocated to an order item with a `userId`.
- One `OwnershipRecord` per `EditionSerial` (`editionSerialId` `@unique`).
- Idempotent: retrying payment capture checks for an existing `EditionSerial` / `OwnershipRecord` linked to the `orderItemId` before creating new records.

---

## 8. Transaction & Concurrency Strategy

1. `createOrder()` validates product, variant, and edition lifecycle (`lifecycleStatus === 'PUBLISHED'`, not `SOLD_OUT`/`CLOSED`/`ARCHIVED`) server-side.
2. `reserveStock()` atomically decrements operational availability via conditional SQL `UPDATE "Inventory" SET reserved = reserved + $qty WHERE (quantity - reserved) >= $qty`.
3. Pending order is persisted with a 30-minute `StockReservation`.
4. On **verified payment capture** (`applyCapturedPayment()` / `confirmOrder()`):
   - Lock `Edition` row `FOR UPDATE`.
   - Check idempotency (skip if order already `CONFIRMED` or serials already allocated for `orderItemId`).
   - Increment `EditionVariantAllocation.soldQuantity` and `Edition.soldQuantity` with ceiling checks.
   - Insert permanent `EditionSerial` rows and `OwnershipRecord` rows (if `order.userId` present).
   - Append `SALE_COMMITTED`, `SERIAL_ALLOCATED`, and `OWNERSHIP_CREATED` events to `EditionLedger`.
   - If `Edition.soldQuantity === Edition.totalQuantity`, transition `lifecycleStatus` to `SOLD_OUT` and set `Product.isSoldOut = true`.

---

## 9. Cancellation & Return Policy

- Unpaid `ACTIVE` reservations are released back to operational `Inventory` when expired or cancelled prior to payment capture. No serial numbers were ever allocated.
- **Confirmed/paid orders** (`COMMITTED`):
  - **Never** automatically replenish `Inventory.quantity`, `Edition.soldQuantity`, or `EditionVariantAllocation.soldQuantity`.
  - Log `ORDER_CANCEL_NO_RESTOCK` / `RETURN_NO_REPLENISH` in `EditionLedger` and `InventoryMovement`.
  - Existing allocated `EditionSerial` numbers are never reused.

---

## 10. Legacy Data Reconciliation

Existing legacy fields on `Product` (`isLimited`, `editionIdentifier`, `originalEditionQuantity`, `soldQuantity`, `isSoldOut`) are **preserved untouched**. No missing historical quantities or serial numbers are fabricated. Migration of legacy products into formal `Edition` records requires explicit admin verification and a reconciliation report before publication.

---

## 11. API Contracts

All admin endpoints require `bn_admin_session`, server-side RBAC permission, and `x-csrf-token` on state-changing methods:
- `GET /api/admin/editions` (`editions.read`) — List editions with allocation & sold metrics.
- `POST /api/admin/editions` (`editions.create`) — Create draft edition with fixed `totalQuantity`.
- `GET /api/admin/editions/[id]` (`editions.read`) — Retrieve edition, allocations, and serial summary.
- `PATCH /api/admin/editions/[id]` (`editions.update`) — Update draft edition metadata or quantity (blocked after publish).
- `POST /api/admin/editions/[id]/allocations` (`editions.update`) — Set variant allocations (draft only).
- `POST /api/admin/editions/[id]/transition` (`editions.publish` | `editions.close` | `editions.archive`) — Execute validated lifecycle transition.
- `GET /api/admin/editions/[id]/ledger` (`editions.ledger.read`) — Retrieve append-only ledger events.
- `GET /api/account/ownership` (authenticated customer) — Retrieve **only** the signed-in customer's own `OwnershipRecord` entries.
- `GET /api/admin/ownership` (`editions.ownership.read`) — Admin ownership lookup.

---

## 12. Security & Failure Handling

- All authorization enforced server-side via `requirePermission()` / `requireCustomer()`.
- Frontend payment redirects are ignored for state changes; only HMAC-SHA256 verified Razorpay webhooks/server verification trigger `applyCapturedPayment()`.
- Duplicate webhooks are deduplicated by `PaymentWebhookEvent.eventId`.
- All input validated with Zod.
- Rate limiting and audit logging apply to sensitive mutations.
