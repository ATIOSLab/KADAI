# KADAI POS — SaaS Multi-Tenancy & Production Readiness Assessment

- **Assessment Date:** 2026-11-30
- **Target:** Commercial Multi-Tenant POS SaaS (`https://kadai.asia`)

---

## 1. Multi-Tenancy Readiness Scorecard

| Dimension | Current State | Gaps Found & Fixed / Remaining | Readiness |
|---|---|---|---|
| **Tenant Scoping (`storeId`)** | Shared DB/schema with `resolveTenantScope()` enforced across operational APIs. | **Fixed:** `POST /api/sales` (`tableId`/`customerId`), `POST/GET /api/batches` (`supplierId`/RBAC/costs), `verify-pin` (`storeId` fail-closed), `dashboard.ts`/`reporting.ts`/`tax-summary` (outlet-less sales), `session` (`businessType` heuristic removed), `demo-seeder` outlet hijack. **Remaining:** `BotSettings`/`TelegramChatBinding` still global singleton (platform-only until `storeId` migration). | **High** (with bot restricted to platform) |
| **Role Separation (7 Roles)** | `SUPER_ADMIN` (platform) strictly separated from `ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`, `INVENTORY`, `ACCOUNTANT` (tenant). | **Fixed:** `SUPER_ADMIN` login redirect, revoked session bypass in `proxy.ts`, `CASHIER` escalation on `tables`/`customers`, `ADMIN_MANAGER_ROLES` product delete (KD-P3), mobile nav `ACCOUNTANT` `/shifts` fix, UI RBAC parity. | **Production-Ready** |
| **Subscription & Entitlements** | `SubscriptionPlan`, `PlanPrice`, `StoreSubscription`, `PaymentInvoice`, `plan-limits.ts`. | **Fixed:** Suspended/cancelled/expired tenant enforcement at login & proxy; `SUSPEND_TENANT` deactivates all store users; `PUT /api/outlets` `centralKitchen` gate; `import-batch` product/SKU quota gate; `plan-limits` active-only counts; `FAIL` state guard & webhook hardening. | **Production-Ready (Core)** |
| **White-Labeling & Tenant Config** | Per-store legal entity, tax status, branding name, discount caps, outlet tax/service rates. | **Fixed:** Tenant `store.name` on checkout & reprint receipts, dynamic `taxLabel` (`PB1`/`PPN`/`Bebas Pajak`), `taxType -> taxRate` sync on `/outlets` & `/settings`, multi-outlet user assignment in `/settings`. | **High** |
| **Per-Tenant Uniqueness** | `Category`, `Product` (SKU & barcode), `Unit`, `Customer`, `FinanceCategory`, `Sale` (invoice & idempotency), `CashShift` are composite per `storeId`. | **Requires Planned Non-Destructive Migration (Decision Needed):** `Outlet.code`, `RestaurantTable.tableNo`, `ProductBatch.batchNumber`, `LaundryJobOrder.jobCode`, `StockTransfer.transferNumber` are still globally `@unique` in `schema.prisma`. See §3 below. | **Medium-High** |
| **Tenant Onboarding** | `/demo` & `/register` lead-gated demo flow + Super Admin `/platform/owners` provisioning. | **Fixed:** `/register` post-submit link to `/login?code=...`, `POST /api/platform/owners` wrapped in `$transaction` + auto-creates main outlet, `LAUNDRY` demo cluster seeded. **Remaining:** Self-service paid signup & automated trial-to-paid billing requires business/commercial policy decision. | **Ready for Sales-Assisted SaaS** |

---

## 2. Production Operations & Infrastructure Readiness

| Area | Status Before Audit | Action Taken / Remaining |
|---|---|---|
| **Docker Boot & Migrations** | `docker/start.sh` unconditionally resolved `0_baseline`, breaking fresh DB deploys & DR restores. | **Fixed:** Conditional baseline check before `prisma migrate deploy`. |
| **Container Security** | `Dockerfile` bundled `scripts/e2e/mint-sesi.mjs` (session forger); `mint-produksi.sh` hardcoded VPS IP/user/container. | **Fixed:** Removed `scripts/e2e` from runner image; removed hardcoded prod SSH host/user/container. |
| **Healthchecks** | Compose healthcheck hit `/` and resolved 0 on HTTP 500. | **Fixed:** Hits `/api/health` (DB `SELECT 1`) and exits non-zero on `!r.ok`; added `HEALTHCHECK` in `Dockerfile`. |
| **CI/CD & E2E Pipeline** | `ci.yml` missing `SEED_DEMO_ON_START=true`; 3 Python E2E suites always exited 0. | **Fixed:** Added `SEED_DEMO_ON_START=true` and `sys.exit(1)` on test failures across all E2E suites. |
| **DB Backup & Recovery** | No automated `pg_dump` / WAL archiving / restore test script in repo. | **Documented Blocker / Ops Prerequisite:** Configure automated daily encrypted `pg_dump` + off-site storage + monthly restore drill on Dokploy/VPS before onboarding paying tenants. |
| **Cron Scheduling** | `/api/cron/billing-referral` and `/api/cron/daily-summary` require external scheduler with `CRON_SECRET`. | **Documented Ops Prerequisite:** Configure Dokploy scheduled jobs / host cron invoking `POST` with `x-cron-secret`. |
| **Horizontal Scaling** | In-memory rate limiter (`src/lib/security.ts`) and local Docker volume `product_uploads`. | **Acceptable for Single-Node Launch;** migrate rate limiting to Redis and uploads to S3/R2 before multi-replica scaling. |
| **Observability / Monitoring** | Structured JSON logger (`src/lib/logger.ts`) & `/api/health`. | **Recommended:** Wire Sentry/OpenTelemetry + uptime monitoring on `/api/health` before public GA. |

---

## 3. Architectural / Business Decisions Required Before Future Milestones

The following items intentionally were **NOT** unilaterally forced because they require schema migration coordination (note existing dev DB drift noted in `DOCS/refinement/PROGRESS.md`) or commercial product decisions:

1. **Composite Unique Constraints Migration (Recommended Next Schema Release):**
   - `Outlet`: `@unique code` → `@@unique([storeId, code])`
   - `RestaurantTable`: `@unique tableNo` → `@@unique([outletId, tableNo])` (and make `outletId` non-null after backfilling any orphan tables)
   - `ProductBatch`: `@unique batchNumber` → `@@unique([productId, batchNumber])`
   - `LaundryJobOrder`: `@unique jobCode` → `@@unique([outletId, jobCode])` (or include store prefix)
   - `StockTransfer`: `@unique transferNumber` → `@@unique([sourceOutletId, transferNumber])`
2. **Multi-Tenant Telegram Bot Architecture:**
   - Decide whether Telegram AI bot is **Platform Operator Only** (monitoring platform KPIs) OR **Per-Tenant Feature** (add `storeId` to `BotSettings`, `TelegramChatBinding`, and `BotJob`).
3. **Commercial Billing & Trial Policy:**
   - Grace period length (`PAST_DUE` → `EXPIRED` auto-transition days in cron), self-service signup vs sales-assisted onboarding, and live Midtrans/Xendit merchant credentials.
4. **Demo Approval Mode:**
   - Currently `/demo` and `/register` immediately display the demo access code for instant self-serve exploration (while `REJECTED` codes are now strictly blocked). Confirm if you prefer instant self-serve demo (with admin revoke via `REJECTED`) vs strict manual-approval-before-access.
5. **Pre-Batched Manufacturing (`produce`) vs Made-to-Order BOM Deduction:**
   - Add `bomDeductOn: "SALE" | "PRODUCTION"` on `Product` if tenants simultaneously use `produce` batch manufacturing AND POS recipe sales on the same SKU.
6. **Full Purchasing Module (PO → GRN → AP):**
   - Current direct restock (`ProductBatch` + `Supplier` + `FinanceEntry`) covers SMB needs; full PO/receiving/purchase-return workflow is a Phase-2 enterprise module.
