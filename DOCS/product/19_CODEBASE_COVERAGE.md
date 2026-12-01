# 19 — Codebase Coverage & Verification Evidence

Dokumen ini mencatat secara jujur dan dapat diverifikasi cakupan pembacaan codebase aktual serta hasil eksekusi pengujian yang dilakukan langsung untuk menyusun dokumentasi di `docs/product/`.

---

## 1. Statistik Aktual Codebase (`D:\Aplikasi\KADAI`, per 2026-12-01)

| Komponen Repositori | Lokasi | Jumlah Aktual Terukur | Status Pemeriksaan |
|---|---|---:|---|
| **Source Code Aplikasi** | `kasir-pro/src/**` | **312 berkas** | 100% file inti backend, middleware, library domain, validators, dan halaman frontend kritis dibaca penuh; seluruh komponen pendukung & halaman pemasaran/legal diverifikasi melalui pembacaan langsung dan audit map. |
| **Skema Database & Seeders** | `kasir-pro/prisma/schema.prisma`, `seed*.js` | **1 skema (1.372 baris, 35 model, 35 enum) + 3 seeder** | `schema.prisma`, `seed.js`, `seed-demo-clusters.js`, `src/lib/demo-seeder.ts` dibaca dan diverifikasi. |
| **Database Migrations** | `kasir-pro/prisma/migrations/*` | **33 direktori migrasi** | Seluruh nama & riwayat migrasi terbaru (termasuk `20261126130000_sales_idempotency_per_tenant`) diverifikasi terhadap `schema.prisma`. |
| **Automated Test Suites** | `kasir-pro/tests/**` | **65 berkas tes** | Seluruh suite dijalankan ulang pada sesi ini (lihat Bagian 3). |
| **Dokumentasi Audit & Refinement** | `DOCS/refinement/*`, `DOCS/audit/*`, `kasir-pro/DOCS/*` | **31+ berkas** | `BASELINE.md`, `PROGRESS.md`, `_MISSION_CONTEXT.md`, `DECISIONS.md`, `LOGIC_AUDIT.md`, `TENANT_SCOPE_REVIEW.md`, `W1D..W2G_VERIFICATION.md`, `ATURAN-BISNIS.md`, `SYSTEM_AUDIT.md`, `BUSINESS_LOGIC_REVIEW.md`, `SECURITY_AUDIT.md`, `SAAS_READINESS.md`, `CHANGELOG.md`, `TASK_TRACKER.md`, `CODEBASE_COVERAGE.md`, `TESTING_REPORT.md` dibaca penuh. |
| **Konfigurasi Build & Repo** | `kasir-pro/package.json`, `git status`, `git log` | Verified | `git status -s` (`242` entri uncommitted), `git diff --stat` (`198 files changed, +6.843/-3.034`), `git log -n 25` diperiksa langsung. |

*(Catatan: Direktori `node_modules/`, `.next/`, `.git/`, `evidence/`, serta artefak gambar PNG dikecualikan dari cakupan pembacaan kode sumber. Tidak terdapat direktori `.codegraph/` pada repositori.)*

---

## 2. Daftar Area Sumber yang Diverifikasi Langsung

1. **Middleware, Keamanan, RBAC & Scoping**:
   `src/proxy.ts`, `src/lib/rbac.ts`, `src/lib/rbac/pin.ts`, `src/lib/tenant-scope.ts`, `src/lib/session.ts`, `src/lib/security.ts`, `src/lib/auth.ts`, `src/lib/api-response.ts`, `src/lib/api.ts`.
2. **Katalog Bisnis, Paket SaaS, Billing, Referral & Payment**:
   `src/lib/business-catalog.ts`, `src/lib/plan-catalog.ts`, `src/lib/plan-limits.ts`, `src/lib/platform.ts`, `src/lib/pricing.ts`, `src/lib/billing-service.ts`, `src/lib/billing-refund.ts`, `src/lib/billing-refund-plan.ts`, `src/lib/referral-engine.ts`, `src/lib/cron-auth.ts`, `src/lib/payment/providers.ts`.
3. **Domain Logika POS, Harga, Stok, Shift, Keuangan, Laporan & Bot**:
   `src/lib/pricing-rates.ts`, `src/lib/pricing-preview.ts`, `src/lib/pos-pricing.ts`, `src/lib/discount-policy.ts`, `src/lib/payment-policy.ts`, `src/lib/void-policy.ts`, `src/lib/fifo.ts`, `src/lib/hpp.ts`, `src/lib/catering.ts`, `src/lib/finance.ts`, `src/lib/reporting.ts`, `src/lib/dashboard.ts`, `src/lib/dashboard-periods.ts`, `src/lib/shift.ts`, `src/lib/shift-ledger.ts`, `src/lib/shift-service.ts`, `src/lib/outlet-lifecycle.ts`, `src/lib/outlet-resolution.ts`, `src/lib/business-day.ts`, `src/lib/business-timezone.ts`, `src/lib/tax-labels.ts`, `src/lib/activity-logger.ts`, `src/lib/unique-number-retry.ts`, `src/lib/write-conflict-retry.ts`, `src/lib/escpos/{driver,encoder}.ts`, `src/lib/bot/{jobs,qa,secrets,settings,summary,telegram}.ts`, `src/bot/worker.ts`.
4. **Seluruh 15 Berkas Validator Zod (`src/lib/validators/*.ts`)**:
   `batch`, `bot`, `category`, `customer`, `finance`, `outlet`, `platform`, `produce`, `product`, `sale`, `supplier`, `table`, `transfer`, `unit`, `user`.
5. **Seluruh API Route Handlers (`src/app/api/**`)**:
   `_lib/access`, `auth/*`, `sales/**`, `pos/**`, `products/**`, `batches`, `uploads/products`, `inventory/**`, `categories/**`, `suppliers`, `units`, `customers`, `finance/**`, `reports`, `dashboard/**`, `kds`, `tables`, `order`, `laundry/**`, `outlets`, `users/**`, `settings/{store,bot}`, `profile/**`, `activity-log`, `public/plans`, `health`, `admin/seed-demo`, `platform/**`, `billing/invoices/**`, `referrals/**`, `demo-requests/**`, `cron/**`, `webhooks/payment/{midtrans,xendit}`, `telegram/webhook`.
6. **Frontend Pages & Komponen Kritis**:
   Seluruh 22 halaman `(dashboard)/**`, `(pos)/pos/page.tsx`, `(auth)/{login,register}/page.tsx`, `(public)/lacak/[token]/page.tsx`, `order/[token]/page.tsx`, `page.tsx`, `harga/page.tsx`, `demo/page.tsx`, `referral/referral-content.tsx`, `components/layout/{navigation.ts,sidebar.tsx,notification-menu.tsx}`, `hooks/use-cart.ts`, `components/pos/{checkout-dialog,cart,cart-item,product-search,shift-dialog,cash-movement-dialog,product-import-dialog}.tsx`, `components/products/{recipe-dialog,production-batch-dialog}.tsx`, `components/shared/{thermal-receipt,supervisor-pin-dialog}.tsx`, `types/index.ts`.

---

## 3. Hasil Eksekusi Pengujian Aktual (2026-12-01, Tanpa Perubahan Source Code)

| Suite / Tool | Kondisi Lingkungan | Hasil Terukur |
|---|---|---|
| `npx tsc --noEmit` | Standard | **EXIT 0** (0 error TypeScript) |
| `npm run test:referral` | Standard | **6 tests / 6 pass / 0 fail / 0 skipped** |
| `npm run test:bot` | Standard | **3 tests / 3 pass / 0 fail / 0 skipped** |
| `npm run test:security` | Tanpa `.env.local` | **445 tests / 441 pass / 0 fail / 4 skipped** *(4 test DB `idempotency-scope` otomatis skip)* |
| `npm run test:security` | Dengan `.env.local` dimuat | **445 tests / 445 pass / 0 fail / 0 skipped** |

- **Integritas Source Code**: Tidak ada berkas aplikasi (`.ts`, `.tsx`, `prisma/`, konfigurasi) atau data operasional database yang dimodifikasi selama proses analisis dan penyusunan dokumentasi ini; hanya 21 berkas markdown dokumentasi di `docs/product/` (`D:\Aplikasi\KADAI\DOCS\product\`) yang dibuat.
