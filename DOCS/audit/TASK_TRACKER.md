# KADAI POS — Audit Remediation Task Tracker

- **Last Updated:** 2026-11-30
- **Legend:** `P0` Critical · `P1` High · `P2` Medium · `P3` Low | `OPEN` · `IN_PROGRESS` · `DONE` · `DEFERRED (Decision Needed)`

---

## Batch A — Backend Critical Security, Tenant Isolation, Financial & SaaS Fixes

| Task ID | Audit IDs | Sev | Description | Status |
|---|---|---|---|---|
| **T-01** | AUD-001, SEC-001 | P0 | Enforce `POS_ROLES` + `resolveTenantScope` in `verify-pin`, fail-closed `storeId` in `verifySupervisorPin`, user+store+IP rate limit | DONE |
| **T-02** | AUD-003, AUD-023 | P0 | Validate `tableId` & `customerId` tenant ownership BEFORE `tx.sale.create` in `POST /api/sales`; include `store` & `outlet` in `SALE_RESPONSE_INCLUDE` & `GET /api/sales/[id]` | DONE |
| **T-03** | AUD-004, SEC-003 | P0 | Validate `supplierId` tenant ownership in `POST /api/batches`; enforce `INVENTORY_ROLES`, bounded pagination, and `redactCosts` in `GET /api/batches` | DONE |
| **T-04** | AUD-002, AUD-013 | P0 | Method-aware `publicApis` in `proxy.ts`; DB revalidation in `seed-demo`; `SUSPEND_TENANT` deactivates all store users atomically; enforce `CANCELLED`/`EXPIRED` subscription check in `proxy.ts` & `login` | DONE |
| **T-05** | AUD-012 | P1 | Fix positive `quantityChange > 0` in `POST /api/inventory/adjustment` to update/create `ProductBatch` atomically + bound `GET` pagination | DONE |
| **T-06** | AUD-030 | P1 | Fast-path `getSystemFinanceCategoryId` (eliminate 9 queries & cross-tenant Serializable contention per checkout) + active-only quota counts in `plan-limits.ts` | DONE |
| **T-07** | AUD-018 | P1 | Fix outlet-less sale scoping in `dashboard.ts`, `reporting.ts`, `tax-summary`; fix UTC off-by-one `weekEndDate` & add `storeId` to `getHourlySales` in `reporting.ts`; bound `year`/`page`/`limit`/date ranges | DONE |
| **T-08** | AUD-017 | P1 | Harden `tables` (cashier `isOccupied` only, no `outletId: null`), `customers` (cashier cannot change `isActive`/`loyaltyPoints`/`memberTier`), `outlets` (`centralKitchen` on `PUT`, `$transaction`, no `isMain`+inactive), `products/[id]` DELETE (`ADMIN_MANAGER_ROLES` per KD-P3) | DONE |
| **T-09** | AUD-007, AUD-016 | P1 | Harden `products/import-batch` (plan limits, max 500 items, barcode dedupe, sanitized errors), `products/[id]/recipe` (Zod, no self-loop, `RECIPE_UPDATED`), `inventory/transfers` (atomic `CANCEL`, active outlets, safe batch numbers), `demo-seeder` (no global outlet hijack) | DONE |
| **T-10** | AUD-019 | P1 | Harden `billing/invoices/[id]` (`FAIL` only from `PENDING`, intent only from `PENDING`), `payment/providers.ts` (UTF-8 `Buffer.length`), `webhooks/payment/xendit` (require finite `paid_amount`), `referral-engine` & `referrals/[id]` (atomic payout & `commissionPaid` sync, normalized phone match) | DONE |
| **T-11** | AUD-020, AUD-021, AUD-027 | P1 | Fix `auth/session` (remove broken email heuristic), `demo-login`/`verify-demo-code` (block `REJECTED`), `laundry/jobs` (state machine + pickup `FinanceEntry` + `ActivityLog`), `kds` (voided/terminal guard + `ActivityLog`), `users` (`outletId` support, last-admin guard, PIN clear), `logout` + `profile/password` session lifecycle, `bot/jobs` stale lock recovery, `platform/owners` & `subscriptions` hardening, `outlet-resolution` active check, `activity-log` bounded pagination | DONE |

---

## Batch B — Frontend Critical POS, Receipts, Shifts, Tax, Navigation, Verticals & Platform Fixes

| Task ID | Audit IDs | Sev | Description | Status |
|---|---|---|---|---|
| **T-12** | AUD-005 | P0 | Fix blank thermal receipt & `/tables` print (`thermal-receipt.tsx` `print:block` + `globals.css` `@media print display: block !important` + dynamic `taxLabel`) | DONE |
| **T-13** | AUD-006, AUD-007 | P0 | Fix double `JSON.stringify` in `CashMovementDialog` & `ProductImportDialog`; gate POS `"Kas & Modal"` to `FINANCE_ROLES`; fix Indonesian price & RFC-4180 CSV parsing + `.csv,.txt` accept | DONE |
| **T-14** | AUD-008, AUD-023 | P0 | Fix `CheckoutDialog` (`i.totalPrice`, `settledChange`, reset on dismiss incl. `orderType`/`tableId`, real tenant `store.name`), `EscPosEncoder` (`formatRp` NaN/negative guard, dynamic `taxLabel`), `sales/[id]` (real `store.name`, hide cashier cost, preview print -> `handlePrint`) | DONE |
| **T-15** | AUD-024 | P1 | Fix `ShiftDialog` (`startingCash` expected cash when no open shift, `E_WALLET`/`TEMPO` in UI & print, apply POST `shift.number`, fix falsy `0`), fix `shifts/page.tsx` Stored XSS (`escapeHtml`) & UTC date bug | DONE |
| **T-16** | AUD-022, AUD-027 | P1 | Sync `taxType -> taxRate` & add `PPN_12` on `/outlets` & `/settings` (disable PPN for NON-PKP); add `outletId` selector in `/settings` user management | DONE |
| **T-17** | AUD-025, AUD-026 | P1 | Fix `navigation.ts` `findNavItems(href)` mobile tabs (`ACCOUNTANT` `/finance/tax`, no `/shifts`), `bottom-tab.tsx` loading guard, `navbar.tsx` logo href & remove dead search input; fix POS barcode scanner Enter bypass in `product-search.tsx`; clear cart on logout & clamp discount in `use-cart.ts`/`cart.tsx`/`cart-item.tsx`; fix RBAC UI mismatches across `products/[id]`, `customers`, `notification-menu`, `pos`, `dashboard` | DONE |
| **T-18** | AUD-020, AUD-021, AUD-028, AUD-029 | P1 | Fix `login` (`getDefaultPathForRole`), `register` (`/login?code=...`, add `STARTER`, honest demo copy), `laundry` (rack input, pickup settlement modal, `wa.me/62` fix, error banner), `catering` (no self-transition, refresh `DetailDialog`), `kds` (error state vs green checkmark, reset chime ref, `updatingId`), `platform/*` & `referrals` & `demo-requests` (surface errors, confirm payout, reject button, loading gates, lock FREE price), `order/[token]` real error message | DONE |
| **T-19** | P2 UX/Forms | P2 | Fix `supervisor-pin-dialog` & `referral-content` `apiFetch`, `confirm-dialog` concurrent resolve, `globals.css` remove `body { user-select: none }`, legal pages header padding & `NEW ASIA TECH`, `finance/tax` dynamic years, `reports` `formatAxisCurrency`, `sales` CSV Blob + formula escaping, `products/new` `productType`, `restock` `supplierId`, `adjustments` `outletId` search, active-only outlet filters | DONE |

---

## Batch C — DevOps, CI/CD, E2E & Production Readiness Fixes

| Task ID | Audit IDs | Sev | Description | Status |
|---|---|---|---|---|
| **T-20** | AUD-009, AUD-010, AUD-011 | P0 | Fix `docker/start.sh` conditional `0_baseline` check, `Dockerfile` exclude `scripts/e2e/` + add `HEALTHCHECK`, `docker-compose.yml` & `dokploy.compose.yml` `/api/health` + `r.ok` + `required: false` + `gpt-4o-mini`, `mint-produksi.sh` remove hardcoded prod SSH IP/user/container, `.github/workflows/ci.yml` & `ci-lokal.sh` `SEED_DEMO_ON_START=true`, Python E2E suites `sys.exit(1)` on failures, `seed-demo-clusters.js` add `LAUNDRY` cluster & remove plaintext PIN log, `.gitignore`/`.dockerignore` | DONE |

---

## Deferred / Architectural Decisions (Require Owner Confirmation)

| Item | Severity | Reason Deferred |
|---|---|---|
| Composite `@unique` migration (`Outlet.code`, `RestaurantTable.tableNo`, `batchNumber`, `jobCode`, `transferNumber`) | P1 | Existing dev DB has documented migration drift (`PROGRESS.md`); requires coordinated non-destructive schema migration window. |
| Per-tenant Telegram Bot (`storeId` on `BotSettings`, `TelegramChatBinding`, `BotJob`) | P1 | Requires schema change & product decision (platform-only vs per-tenant bot). |
| Pre-batched manufacturing (`bomDeductOn: SALE | PRODUCTION`) | P2 | Requires schema field & business workflow decision to avoid breaking existing F&B made-to-order sales. |
| Distributed Redis rate limiter & S3/R2 object storage | P2 | External infrastructure credentials required before multi-replica scaling. |
