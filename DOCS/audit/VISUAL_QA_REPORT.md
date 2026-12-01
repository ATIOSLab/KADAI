# KADAI — Visual QA Report (Before vs After Live Browser Verification)

- **Audit Date:** 2026-12-01
- **Environment:** Live Next.js 16.2 dev server (`http://localhost:3000`) tested via headless Chromium (Playwright) with authenticated HMAC sessions minted against seeded local Postgres accounts (`scripts/e2e/mint-sesi.mjs`).
- **Viewports Tested:** Desktop `1440×900`, Laptop `1280×800`, Tablet `768×1024`, Mobile `360×800`.
- **Roles Tested (All 7):** `SUPER_ADMIN`, `ADMIN` (Owner), `MANAGER`, `CASHIER`, `KITCHEN`, `INVENTORY`, `ACCOUNTANT`.
- **Business Types Tested (All 9):** `FNB_RESTAURANT`, `FNB_CAFE`, `FNB_WARUNG`, `LAUNDRY`, `CATERING`, `PHARMACY`, `BUILDING_SUPPLY`, `RETAIL`, `SERVICE`.

---

## 1. Executive Visual & Runtime Health Metrics (Baseline → Post-Fix)

| Metric (Across 59 Authenticated + Public Scenarios) | Baseline (Before) | Post-Fix (After) | Delta |
|---|---|---|---|
| **Next.js Dev Overlay Issues (`nextjs-portal`)** | `3 Issues` on `/platform/owners`, `1 Issue` on all other routes | **0 Issues** on all routes | Eliminated 100% |
| **Console Errors** | `50+` (CSP eval error + hydration nesting errors on `/platform/owners`) | **0** across all 59 scenarios | Eliminated 100% |
| **Console Warnings** | `95+` (77× Recharts `width(-1)/height(-1)`, 17× Image LCP, 1× `/` hydration) | **0** across all 59 scenarios | Eliminated 100% |
| **Page / Uncaught Exceptions** | `0` | **0** | Maintained |
| **Unexpected Dark Blocks in Light Mode** | `2` (`/kds` Owner & Kitchen forced dark canvas) | **0** | Eliminated 100% |
| **Horizontal Overflow (Desktop `1440px` / `1280px`)** | `0` (KPI text overflowed internally on `/reports`) | **0** (and `/reports` KPI text cleanly contained) | Resolved |
| **Horizontal Overflow (Tablet `768px` / Mobile `360px`)** | Untested in prior audit | **0** across all tested routes | Verified |
| **Clipped Tables** | `0` | **0** | Verified |

---

## 2. Side-by-Side Visual Verification Highlights (Before vs After)

Every item below was inspected directly via captured PNG screenshots before and after code changes:

1. **Kitchen Display System (`/kds` — Owner & Kitchen Roles)**
   - **Before:** Forced pitch-dark `bg-slate-950` surface nested inside light sidebar/topbar with duplicate padding and a glaring `#FFFFFF` empty-state card caused by `.neo-card` CSS cascade override.
   - **After (Light Default):** Matches `/products` and `/dashboard` seamlessly (`#F8FAFC` canvas, `#FFFFFF` cards, `#EA580C` active pill, canonical `PageHeader`, 4 `StatCard`s, canonical `EmptyState`).
   - **After (Opt-In Dark Cockpit):** Scoped `.dark` frame (`rgb(2, 6, 23)` canvas, `rgb(11, 17, 32)` cards/empty state), dark-adapted semantic badges (`Menunggu`, `Proses Dapur`, `Siap Antar`, `Aman`), dark Radix Outlet `<SelectContent>` portal (`kds_dark_cockpit_dropdown.png`), zero white clash.
   - **After (Opt-In Fullscreen Mode):** Dedicated full-viewport dark kitchen display (`kds_dark_cockpit_fullscreen.png`) with single-row operational controls and `Esc` exit.
   - **After (Mobile `360px`):** Single-column `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` KPI cards — full labels readable with zero truncation (`resp_mobile_360_kds.png`).

2. **Super Admin — Akun Owner (`/platform/owners`)**
   - **Before:** Displayed red **`3 Issues`** dev overlay pill (`<p>` wrapping `<StatusBadge>` hydration errors + dev CSP eval), double-highlighted `Platform Dashboard` + `Akun Owner (Tenant)` in sidebar, and raw `SUPER_ADMIN` role string.
   - **After (Light & Dark):** **0 Issues** overlay badge, single active sidebar highlight, `"Super Admin"` label in sidebar & navbar, dark-tinted badges (`Platform`, `Aktif`, `Nonaktif`, `1 tenant`) in global Dark Mode (`sa_owners.png`, `dark_sa_owners.png`).

3. **Laporan Bisnis (`/reports`)**
   - **Before:** 7 KPI cards crammed into `xl:grid-cols-7`, overflowing numbers (`Rp 6.494.000`) past card boundaries; clipped date picker calendar icons; harsh `#1A1A1A` pie chart slice stroke; Recharts `-1` warnings.
   - **After (Light & Dark):** Clean 2-row canonical `StatCard` layout (`4` primary + `3` fiscal), widened unclipped date inputs (`144px–152px`), theme-aware chart strokes/tooltips/gridlines, 0 Recharts warnings (`resto_reports.png`, `dark_reports.png`).

4. **Shift & Rekonsiliasi Kas (`/shifts`)**
   - **Before:** Missing eyebrow/icon, 4 ad-hoc KPI boxes, raw `<table>`, custom `Sebelumnya / Berikutnya` 2-button pagination.
   - **After:** Canonical `PageHeader` (`eyebrow` + `Wallet` icon), 4 `StatCard`s, canonical `Table` + `EmptyState` + `ErrorState`, canonical `TablePagination` (`[10, 25, 50, 100]`, First/Last/Go-to-Page) (`resto_shifts.png`).

5. **Work Order Laundry (`/laundry`)**
   - **Before:** Pitch-black `bg-slate-950` active filter pill, no KPI summary cards, paid ticket displayed contradictory `"Sisa Rp0"`, native `<select>` inside settlement modal.
   - **After:** 4 canonical `StatCard`s, `#EA580C` orange active filter button, paid ticket shows green `Lunas`, Radix `Select` + `DialogBody` in settlement modal (`laundry_page.png`).

6. **Permohonan Demo (`/demo-requests`)**
   - **Before:** Custom KPI cards, wrapped `DEMO-7A0547` code badge across 2 lines, raw English enum filter buttons (`PENDING`, `APPROVED`, `CONTACTED`, `REJECTED`).
   - **After:** Eyebrow `Operator Platform`, 4 canonical `StatCard`s, single-line `whitespace-nowrap` access code badges, localized Indonesian filter pills (`Menunggu ACC`, `Disetujui`, `Dihubungi`, `Ditolak`) (`sa_demo_req.png`).

7. **Multi-Cabang (`/outlets`), Pemasok (`/suppliers`), Satuan (`/units`) & Dialogs**
   - **Before:** `Aktif` badges used orange primary (`default`) instead of emerald (`success`), uneven outlet card heights misaligned footers, `"Bawaan Platform"` used pitch-black badge, and modal dialogs across 6 modules (`customers`, `outlets`, `suppliers`, `units`, `tables`, `inventory/transfers`, `catering`) rendered forms directly inside `DialogContent` (`p-0`) with zero horizontal padding.
   - **After:** Semantic green `success` badges, uniform card footer alignment (`resto_outlets.png`), subtle `muted` system-unit badges, and consistent `<DialogBody>` `p-6` padding verified live (`interactive_customers_dialog.png`).

8. **Global Dark Mode & Interactive Controls**
   - Verified Navbar Light/Dark toggle (`localStorage["kadai-theme"]` persists across reload), legible `Tunai` legend & dark-adapted donut slices on `/dashboard` (`dark_dashboard.png`), desktop sidebar collapse (`256px` → `64px`, `interactive_sidebar_collapsed.png`), and `/sales` pagination Next (`11–20`) + Go-to-Page (`31–40`).

---

## 3. Remaining Known Limitations / Follow-ups

- **Empty KDS Queue in Seeded Resto DB:** The seeded `Resto Rasa Nusantara` dataset currently has 0 active `QUEUED`/`COOKING`/`READY` kitchen tickets, so live visual verification of `/kds` captured KPI cards, controls, empty state, Dark Cockpit, Outlet dropdown portal, and Fullscreen mode; active order card styling was verified via code inspection and dark-token alignment.
- **Unseeded Public QR Table Token (`/order/[token]`):** `owner.resto@kadai.asia` had 0 rows in `tables`, so `/order/demo-token` verified the public invalid-token fallback UI rather than an active menu checkout flow; `/lacak/[token]` was verified with a live seeded laundry token (`cmx45deav000dvk60zxxaljxw`).
- **Pre-existing ESLint Warnings:** `npm run lint` exits `0` with zero errors; pre-existing `react-hooks/set-state-in-effect` warnings in untouched data-fetching hooks remain out of scope for this UI consistency pass.

---

## 4. Phase 7 Product Reengineering Visual QA (2026-12-01)

Following the Master Product Reassessment & Reengineering pass, 7 additional live browser screenshots (`1440×900`) were captured and visually inspected across 4 distinct tenant personas (`FNB_WARUNG`, `FNB_RESTAURANT`, `LAUNDRY`, `SUPER_ADMIN`):

| Capture Tag | Persona & Route | Key Visual Verification Findings | Runtime Health |
|---|---|---|---|
| `simA_warung_dashboard` | Warung (`BOSS DIMSUM`) `/dashboard` | Progressive sidebar hides `Meja & QR`, `Layar Dapur (KDS)`, `Order Katering`, `Order Laundry`; simplified labels (`Produk`, `Satuan`, `Persediaan`, `Buku Kas`, `Rekap Pajak`); clean light theme | `0` err, `0` warn, `0` overflow, `0` Issues |
| `simA_warung_customers` | Warung (`BOSS DIMSUM`) `/customers` | Full-width table card; `BRONZE/SILVER/GOLD/PLATINUM` tier badges and filters completely hidden while `customerLoyalty` is off; clear subtitle explaining loyalty can be enabled optionally in Pengaturan | `0` err, `0` warn, `0` overflow, `0` Issues |
| `simC_resto_settings` | Resto (`Resto Rasa Nusantara`) `/settings` | Opt-in tax selector (`Nonaktif — Tanpa Pungutan Pajak Transaksi (0%)`) with clear PBJT legal disclaimer; live `Simulasi Struk Kasir` preview and `Fitur & Modul Usaha` capability toggle matrix verified in DOM | `0` err, `0` warn, `0` overflow, `0` Issues |
| `simC_resto_tax` | Resto (`Resto Rasa Nusantara`) `/finance/tax` | Title updated to `Rekap Pajak Transaksi & Estimasi PPh`; false `"SAK EMKM Compliant"` badge removed and replaced by `"Estimasi Data POS"`; amber compliance disclaimer box explicitly clarifies PP 55/2022, PP 20/2026, and non-SAK EMKM scope | `0` err, `0` warn, `0` overflow, `0` Issues |
| `simC_resto_products_new` | Resto (`Resto Rasa Nusantara`) `/products/new` | `Jenis Produk` dropdown renders clean Indonesian options (`Barang Siap Jual (Produk Fisik)`, `Produk Olahan / Resep (BOM)`, `Jasa / Layanan (Non-Stok)`) with contextual helper text | `0` err, `0` warn, `0` overflow, `0` Issues |
| `simD_laundry_products` | Laundry (`KADAI Clean & Fresh`) `/products` | All 8 laundry services display `Layanan (Non-Stok)` pill cleanly instead of misleading `0 kg` / out-of-stock warnings; Recipe BOM icon button hidden in action column | `0` err, `0` warn, `0` overflow, `0` Issues |
| `simH_sa_subs` | Super Admin `/platform/subscriptions` | Full-width layout, KPI cards aligned, status filter cleaned of dead `TRIAL`/`SUSPENDED` options | `0` err, `0` warn, `0` overflow, `0` Issues |
