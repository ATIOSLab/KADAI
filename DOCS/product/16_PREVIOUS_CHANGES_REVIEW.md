# 16 — Review Perubahan Sebelumnya (Git History, Wave 1–2 Refinement & Audit Remediation)

Dokumen ini merangkum dan memverifikasi perubahan terkini pada codebase KADAI di repositori `D:\Aplikasi\KADAI` (branch `refinement/product-refinement-20261123`), yang terdiri dari:
1. Riwayat commit dasar sebelum fase audit/refinement (`527dd48`, `37089b2`, dll.).
2. Perubahan belum ter-commit (*working tree*: **242 entri `git status --porcelain`**, `198 files changed, +6.843 / -3.034 lines` diff vs HEAD) yang mencakup **Wave 1 (W1-D s.d. W1-G)**, **Wave 2 (Putaran 1–5 / W2-AB s.d. W2-G)**, dan **Full System Audit Remediation (Batch A, B, C)**.

---

## 1. Ringkasan Commit Terbaru (vs Working Tree Saat Ini)

- `6dbcb4a` → `7ab3b26` → `527dd48`: Implementasi login demo passwordless via `/api/auth/demo-login`, penambahan klaster demo Laundry (9 vertikal = 9 klaster), serta idempotensi seeder produk via `(storeId, sku)` + `(storeId, barcode)`.
- `d9e7fe1` → `005ccf0`: Penerusan `Content-Security-Policy` ke request header & `connection()` pada root layout agar nonce CSP menempel per-request pada Next.js 16 (memperbaiki masalah hidrasi macet di `"Memuat..."`).
- `25f3fb9` → `9df7bf5`: Pembukaan gerbang publik `demo-login`, `X-Seed-Key` pada `seed-demo`, serta penghapusan kode demo hardcoded `KADAI2026` di halaman `/login`.
- `37089b2` (HEAD saat ini): Baseline Wave 0 (`DOCS/refinement/BASELINE.md`, `PROGRESS.md`, `_MISSION_CONTEXT.md`).

---

## 2. Perubahan Utama di Working Tree (Belum Di-Commit)

### A. Wave 1 (Security, Financial Canon, Refund & Tenant Idempotency — W1-D s.d. W1-G)
1. **Isolasi Gambar Produk & Session (`SEC-010-01`, `SEC-010-02`, `SEC-010-05`, `R-066`)**:
   - `GET /api/auth/session` tidak lagi mem-fallback `store` sembarang saat `storeId === null` (`SUPER_ADMIN`).
   - Penamaan berkas upload produk memakai prefiks `${storeId}-` (`src/lib/product-image.ts`), validasi URL ketat di `validators/product.ts`, dan pengecekan kepemilikan saat tulis/hapus di `uploads/products` & `products/[id]`.
   - `POST /api/admin/seed-demo` dinaikkan ke `PLATFORM_ROLES` (`SUPER_ADMIN`).
2. **Penyatuan Rumus Keuangan Kanonik (`R-005`, `R-006`, `R-007`, `R-060`)**:
   - `src/lib/pricing-rates.ts` mengekspor `calculateNetRevenue()` dan `calculateGrossProfit()`, menyertakan komponen pembulatan dan mengeluarkan pajak secara konsisten baik untuk mode eksklusif maupun inklusif di `POST /api/sales`, `hpp.ts`, `reporting.ts`, `dashboard.ts`, dan `tax-summary`.
3. **Otorisasi Outlet & QR Self-Order Scope (`R-002`, `R-004`, `R-067`)**:
   - `GET /api/outlets` dibuka untuk `TENANT_READ_ROLES` (`KD-P4`); `GET /api/order` menolak meja tanpa cabang (`outletId: null`, `400`), sedangkan `POST /api/order` dikunci `403` sesuai keputusan katalog-only (`KD-P1`).
4. **Invoice Refund Reversal (`R-008`, `KD-3`) & Idempotency Key Per-Tenant (`R-009`)**:
   - `src/lib/billing-refund.ts` & `billing-refund-plan.ts`: `REFUND` pada invoice `SETTLED` memulihkan `Store.tier` dan `StoreSubscription` ke snapshot sebelum pelunasan serta menulis baris kompensasi negatif `ReferralPayout` (`KOMPENSASI-<inv>`).
   - Migrasi `20261126130000_sales_idempotency_per_tenant` mengganti constraint global menjadi `@@unique([storeId, idempotencyKey])`.

### B. Wave 2 (UI/UX, A11y, Error Envelope, Palet & Standar Komponen — W2-AB s.d. W2-G)
- **Aksesibilitas & Touch Targets**: Tombol/chip POS dan navigasi ditingkatkan minimal `40px` (`min-h-10`), `h1` konvensi standar via `[data-page-header]` di seluruh halaman dashboard, dan label aksesibel (`aria-label`/`aria-pressed`) pada ikon POS.
- **Dialog & Error Handling**: Penghapusan seluruh `window.confirm`/`alert`/`prompt` ke `ConfirmProvider` in-app (fail-closed `return false` bila provider tak ada); standardisasi amplop error API `jsonError` (`{ success: false, error, code, details? }`); migrasi `fetch()` ke `apiFetch()` pada mayoritas halaman; pemisahan state *loading / gagal / kosong* pada `NotificationMenu` dan `laundry/page.tsx`.
- **Konsolidasi Desain**: Penyatuan warna status ke `src/lib/status-colors.ts` (termasuk `CATERING_STATUS_STYLES`), utilitas merek di `globals.css`, serta standardisasi `DataTable`, `TablePagination` (10/25/50/100 + go-to-page), dan kartu KPI `SummaryCards`. *(Masih menyisakan residu backlog non-kritis UI seperti `R-072`..`R-077` pada dokumen refinement.)*

### C. Audit Remediation (Batch A, B, C — 2026-11-30)
Perbaikan P0/P1/P2 menyeluruh yang tercatat pada `DOCS/audit/CHANGELOG.md` dan `TASK_TRACKER.md`:
- **Batch A (Backend & Keamanan)**: Pengetatan `verify-pin` (fail-closed `storeId`, dual rate limit); validasi kepemilikan `tableId`/`customerId`/`supplierId` sebelum simpan; pemblokiran login/proxy untuk tenant berlangganan `CANCELLED`/`EXPIRED` + atomik deactivate seluruh user di `SUSPEND_TENANT`; perbaikan Stock Adjustment positif (`quantityChange > 0`); fast-path `getSystemFinanceCategoryId` menghilangkan 9 query per transaksi POS; scoping outlet-less sales (`storeId OR outlet.storeId`) di dashboard/reports/tax-summary + perbaikan UTC `weekEndDate` & `getHourlySales`; hardening `tables`, `customers`, `outlets` (`centralKitchen`), `transfers` (atomic cancel), `laundry/jobs` (state machine + pelunasan `FinanceEntry`), `kds` (guard void/terminal), `billing/webhooks` (UTF-8 `Buffer.length` + Xendit `paid_amount`), `referral-engine` (atomic payout), dan `users` (penugasan `outletId`, cegah hapus admin terakhir).
- **Batch B (Frontend POS, Struk, Shift, Pajak & Navigasi)**: Perbaikan struk browser blank (`print:block`), bug `RpNaN`/`Rp 0` (`totalPrice`) & kembalian setelah `clearCart()`, white-label `store.name` & label pajak dinamis, double `JSON.stringify` pada `CashMovementDialog` & `ProductImportDialog`, parsing CSV RFC-4180 + angka Indonesia (`15.000`), scanner barcode `Enter` bypass, sinkronisasi `taxType -> taxRate` & larangan PPN bagi Non-PKP, fix `ShiftDialog` (`startingCash`, `E_WALLET`, `TEMPO`), HTML-escape cetak ulang Z-Report (XSS), fix tab mobile `ACCOUNTANT` (`/finance/tax` bukan `/shifts`), pengosongan keranjang saat logout, modal pelunasan & input rak Laundry, serta dropdown `outletId` di Settings user.
- **Batch C (DevOps, Docker, CI/CD & Test Suites)**: Pengamanan `docker/start.sh` terhadap DB baru (`to_regclass('public.stores')`), penghapusan `scripts/e2e/` dan IP VPS prod dari Docker/script, healthcheck `/api/health`, `SEED_DEMO_ON_START=true` di CI, `sys.exit(1)` pada skrip E2E Python, klaster demo Laundry tanpa log PIN plaintext, plus 27 test baru (`audit-security-isolation.test.ts` & `audit-pos-financial-integrity.test.ts`).

---

## 3. Verifikasi Otomatis Terkini (Dijalankan Langsung Sesi Ini — 2026-12-01)

| Pengujian / Pemeriksaan | Perintah Eksekusi | Hasil Aktual | Keterangan |
|---|---|---|---|
| **TypeScript Typecheck** | `npx tsc --noEmit` | **EXIT 0 (LULUS)** | 0 error tipe di seluruh codebase & test. |
| **Security & Integrity Suite** *(tanpa env DB)* | `npm run test:security` | **441 pass, 0 fail, 4 skipped** | 4 test DB perilaku di `tests/idempotency-scope.test.ts` otomatis skip saat `DATABASE_URL` tidak dimuat. |
| **Security & Integrity Suite** *(dengan `.env.local`)* | `npm run test:security` (env dimuat) | **445 pass, 0 fail, 0 skipped** (`4.36s`) | Seluruh 63 file test yang ter-wire di `test:security` lulus 100%. |
| **Referral & Billing Suite** | `npm run test:referral` | **6 pass, 0 fail, 0 skipped** | Harga sinkron, siklus bulan, UTC payout period, Midtrans & Xendit webhook. |
| **Bot Business-Day Suite** | `npm run test:bot` | **3 pass, 0 fail, 0 skipped** | Logika cutoff business-day & rentang hari ini. |
| **Total Terverifikasi Sesi Ini** | Semua skrip uji di `package.json` | **454 / 454 LULUS** | 0 kegagalan; 242 entri uncommitted di working tree menunggu review/commit PO. |
