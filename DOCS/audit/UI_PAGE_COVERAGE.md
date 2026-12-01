# KADAI — UI Page Coverage Matrix

- **Audit Date:** 2026-12-01
- **Total `page.tsx` Route Files Discovered in `src/app/`:** **50**
- **Opened & Verified Live in Real Browser (Chromium):** **50 / 50** (48 rendered full populated/operational views; 2 dynamic routes `/blog/[slug]` and `/order/[token]` rendered valid fallback states because no seeded table token / matching slug was queried — explicitly noted below for strict accuracy).
- **Pages Modified for Visual/Theme/Component Standardization in This Pass:** **27 page files** + **14 shared/layout/chart/token files**.

---

## 1. Coverage Summary by Area

| Area | Discovered (`page.tsx`) | Verified Live in Browser | Runtime Errors (After) | Theme & Token Compliance |
|---|---|---|---|---|
| **Auth Pages** (`/login`, `/register`) | 2 | 2 | 0 | Pass (Light default + semantic tokens) |
| **Tenant Operational & Master Pages** | 25 | 25 | 0 | Pass (Light default + Global Dark + KDS Dark Cockpit) |
| **Point of Sale** (`/pos`) | 1 | 1 | 0 | Pass (Verified across Owner, Cashier Resto, Cashier Apotek) |
| **Super Admin Platform Pages** | 7 | 7 | 0 | Pass (Light default + Global Dark, 0 dev overlay issues) |
| **Public Marketing, Legal & Customer Portal Pages** | 15 | 15 (13 full content + 2 fallback-verified) | 0 (excl. expected 404 on unseeded tokens) | Pass (Light default, 0 overflow, 0 overlay issues) |
| **TOTAL** | **50** | **50** | **0** | **Pass** |

---

## 2. Per-Page Audit & Verification Log (All 50 Routes)

| # | Route (`src/app/.../page.tsx`) | Role(s) / Business Type(s) Tested | Previous Issues Found | Fixes Applied | Live Browser Status |
|---|---|---|---|---|---|
| 1 | `/` | Public | 1× hydration warning + dev CSP eval | Dev CSP fix + `ThemeProvider` nonce + `KadaiLockup` eager LCP | **Verified OK** (0 err, 0 warn) |
| 2 | `/login` | Public | Logo LCP warning; hardcoded light surfaces | Added `priority` on logo, semantic tokens | **Verified OK** |
| 3 | `/register` | Public | Dev CSP eval error | Global CSP/theme/nonce fixes | **Verified OK** |
| 4 | `/dashboard` | Owner (`FNB_RESTAURANT`, `FNB_CAFE`, `FNB_WARUNG`, `LAUNDRY`, `PHARMACY`, `BUILDING_SUPPLY`, `RETAIL`, `SERVICE`), Manager | Missing eyebrow/icon; Recharts `-1` warnings; dark-mode `Sistem Aktif` & `Tunai` legend low contrast; date input icon clipping | Added `eyebrow` + `LayoutDashboard`; fixed all 6 chart containers + `chart-theme.ts` + `payment-chart.tsx` + `chart-date-filter.tsx`; dark-safe badges | **Verified OK** (Light, Dark, `1440/1280/768/360px`) |
| 5 | `/kds` | Owner, Kitchen (`FNB_RESTAURANT`) | Forced dark island (`bg-slate-950`); white empty-state clash (`.neo-card` bug); duplicate padding; mobile KPI truncation | Light default (`cockpitMode=false`); opt-in Dark Cockpit + dark Select portal; opt-in Fullscreen (`Esc` exit); chime mute toggle; `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` | **Verified OK** (Light, Dark, Cockpit, Fullscreen, `360px`) |
| 6 | `/pos` | Owner, Cashier (`FNB_RESTAURANT`, `PHARMACY`) | Dev CSP eval error | Global theme tokens + CSP nonce | **Verified OK** |
| 7 | `/products` | Owner (`FNB_RESTAURANT`, `BUILDING_SUPPLY`) | Dark-mode legacy token mismatch | Unified `@theme inline` tokens in `globals.css` | **Verified OK** (Light, Dark, `1280/768/360px`) |
| 8 | `/products/new` | Owner | Missing eyebrow; duplicate `"Gambar Produk"` heading; native `<select>` for item type | Added `eyebrow`; removed duplicate heading; replaced native `<select>` with Radix `Select` | **Verified OK** |
| 9 | `/products/[id]` | Owner | Missing eyebrow; hardcoded light colors | Added `eyebrow` + semantic dark-safe classes | **Verified OK** |
| 10 | `/inventory` | Owner, Inventory | Parent nav double-highlighted on `/inventory/*` | Fixed `isActivePath` in `navigation.ts` | **Verified OK** |
| 11 | `/inventory/restock` | Owner | Missing eyebrow; hardcoded light colors | Added `eyebrow` + semantic tokens | **Verified OK** |
| 12 | `/inventory/adjustments` | Owner | Missing eyebrow; hardcoded light colors | Added `eyebrow` + semantic tokens | **Verified OK** |
| 13 | `/inventory/transfers` | Owner | Missing eyebrow; Detail & Create dialogs lacked `<DialogBody>` padding; hardcoded light slate | Added `eyebrow`; wrapped dialogs in `<DialogBody>`; replaced hardcoded slate | **Verified OK** |
| 14 | `/suppliers` | Owner | Missing eyebrow; `Aktif` badge orange (`default`); dialog lacked `<DialogBody>` padding | Added `eyebrow`; `Aktif` → `success` green; wrapped modal in `<DialogBody>` | **Verified OK** |
| 15 | `/units` | Owner | Missing eyebrow; pitch-black `secondary` system badge; dialog lacked `<DialogBody>` padding | Added `eyebrow`; `muted` badge; dark-safe amber notice; wrapped modal in `<DialogBody>` | **Verified OK** |
| 16 | `/sales` | Owner | Dark-mode surface tokens | Unified tokens; verified pagination Next + Go-to-Page (`11–20`, `31–40`) & sidebar collapse | **Verified OK** (`1440/1280/768/360px`) |
| 17 | `/sales/[id]` | Owner | `Kasir` label & name lacked spacing; `.neo-card` blocked `bg-rose-50` void card | Added `gap-4 text-right`; fixed `.neo-card` cascade layer | **Verified OK** |
| 18 | `/shifts` | Owner | Missing eyebrow/icon; ad-hoc KPI cards; raw table; custom 2-button pagination | Canonical `PageHeader`, 4 `StatCard`s, canonical `Table` + `EmptyState` + `ErrorState` + `TablePagination` (`10/25/50/100`) | **Verified OK** (Light & Dark) |
| 19 | `/customers` | Owner | Missing eyebrow; dialog lacked `<DialogBody>` padding | Added `eyebrow`; wrapped form in `<DialogBody>` (`interactive_customers_dialog.png`) | **Verified OK** |
| 20 | `/tables` | Owner | Missing eyebrow/icon; custom empty state; Add & QR dialogs lacked `<DialogBody>` padding | Added `eyebrow` + `QrCode`; canonical `EmptyState` + `ErrorState`; wrapped both dialogs in `<DialogBody>` | **Verified OK** |
| 21 | `/laundry` | Owner (`LAUNDRY`) | Pitch-black filter pills; no KPIs; `"Sisa Rp0"` bug; native `<select>` in dialog | 4 `StatCard`s; canonical `Button` pills; fixed `Lunas` logic; Radix `Select` + `DialogBody`; `ErrorState`/`EmptyState` | **Verified OK** |
| 22 | `/catering` | Owner (`CATERING`) | All 3 dialogs lacked `<DialogBody>` padding | Wrapped Create, Payment, and Detail dialogs in `<DialogBody>` | **Verified OK** |
| 23 | `/finance` | Owner, Accountant | Recharts `-1` warnings; parent nav double-highlighted on `/finance/tax` | Fixed `ResponsiveContainer` height; fixed `isActivePath` | **Verified OK** |
| 24 | `/finance/tax` | Owner | Missing eyebrow; native `<select>` for tax year; custom error box | Added `eyebrow`; Radix `Select`; `ErrorState`; `tabular-nums` | **Verified OK** |
| 25 | `/reports` | Owner | 7 overflowing KPI cards (`xl:grid-cols-7`); clipped date inputs; harsh `#1A1A1A` pie stroke; Recharts `-1` warnings | 2-row canonical `StatCard` (`4+3`); `ErrorState`; fixed 5 charts + theme-aware strokes/tooltips | **Verified OK** (Light & Dark) |
| 26 | `/outlets` | Owner | Missing eyebrow; orange `Aktif` badge; misaligned card footers; dialog lacked `<DialogBody>` | Added `eyebrow`; `success` green badge; `flex-col justify-between`; wrapped modal in `<DialogBody>` | **Verified OK** |
| 27 | `/settings` | Owner | Missing eyebrow; hardcoded light colors | Added `eyebrow` + semantic tokens | **Verified OK** |
| 28 | `/profile` | Owner | Dev CSP eval error | Global theme & token compliance verified | **Verified OK** |
| 29 | `/activity-log` | Owner | Missing eyebrow; hardcoded light colors | Added `eyebrow` + semantic tokens | **Verified OK** |
| 30 | `/platform` | Super Admin | Parent nav double-highlighted on `/platform/*`; `.neo-card` overrode amber card; raw `SUPER_ADMIN` label | Fixed `isActivePath`, `.neo-card`, `roleLabelMap`, dark-safe amber card | **Verified OK** |
| 31 | `/platform/owners` | Super Admin | **`3 Issues` red dev overlay** (`<p>` wrapping `<StatusBadge>` + dev CSP eval) | Fixed `<p>` → `<div>`; global CSP/nonce fix; verified Light & Dark | **Verified OK** (0 Issues, Light & Dark) |
| 32 | `/platform/subscriptions` | Super Admin | Dev CSP eval error; dark-mode badge contrast | Global `.dark .neo-badge` + token unification | **Verified OK** |
| 33 | `/platform/plans` | Super Admin | Missing `StatCard` badges; custom error/empty boxes | Added `Aktif`/`Nonaktif` badges; canonical `ErrorState`/`EmptyState` | **Verified OK** |
| 34 | `/platform/bot` | Super Admin | Missing eyebrow; hardcoded light slate | Added `eyebrow` + semantic tokens | **Verified OK** |
| 35 | `/demo-requests` | Super Admin | Custom KPI cards; wrapped `DEMO-*` code badges; raw English filter enums | Eyebrow + 4 `StatCard`s + `whitespace-nowrap` badges + localized Indonesian filter buttons | **Verified OK** |
| 36 | `/referrals` | Super Admin | Missing eyebrow; hardcoded slate table hover | Added `eyebrow` + semantic table colors | **Verified OK** |
| 37–48 | `/harga`, `/demo`, `/fitur`, `/solusi`, `/solusi/fnb`, `/solusi/ritel`, `/hardware`, `/referral`, `/blog`, `/kebijakan-privasi`, `/syarat-ketentuan`, `/lacak/[token]` | Public (`lacak` tested with live seeded token `cmx45deav000dvk60zxxaljxw`) | Dev CSP eval error; logo LCP warnings | Global CSP/nonce + logo eager loading | **Verified OK** (0 err, 0 warn, 0 ovx) |
| 49 | `/blog/[slug]` | Public (unmatched test slug) | Dev CSP eval error | Verified clean 404 fallback page (`Tautan Tidak Tersedia`), 0 warnings/overlay issues | **Fallback Verified** |
| 50 | `/order/[token]` | Public (unseeded table token) | Dev CSP eval error | Verified clean invalid-token fallback UI, 0 warnings/overlay issues | **Fallback Verified** |
