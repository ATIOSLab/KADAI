# KADAI POS — Comprehensive UI/UX Audit Report

**Tanggal:** 30 November 2026  
**Metode:** Inspeksi penuh source code frontend (`src/app`, `src/components`, `src/hooks`, `tests/*`) + eksekusi browser live Playwright across 69 skenario rute & viewport (`360px`, `768px`, `1440px`, `1920px`).

---

## Ringkasan Eksekutif

Secara fondasi, KADAI sudah memiliki arsitektur modul bisnis yang luas dan identitas visual khas (`Slate #020617` + `Ember #EA580C`). Namun audit langsung pada antarmuka menemukan beberapa inkonsistensi signifikan yang memengaruhi kualitas produk SaaS komersial:
1. **Tabel & Pagination tidak seragam dan terpotong di mobile/tablet:** 6 halaman (`units`, `inventory`, `sales`, `customers`, `finance`, `settings`, serta `products`/`sales` di `768px`) mengalami *table clipping* (`overflow-x` hilang), sementara tabel besar (`platform/owners`, `platform/subscriptions`, `customers`, `catering`, `suppliers`, `units`, `inventory/transfers`, `demo-requests`, `referrals`) belum memiliki pagination standar + *Go-to-Page*.
2. **Design System setengah-token & inkonsistensi KPI:** `.neo-card`/`.neo-input`/`.neo-table` hardcode hex light-mode; 5 halaman (`inventory`, `catering`, `finance`, `platform/owners`, `platform/subscriptions`) memakai desain KPI card berbeda-beda; item aktif sidebar nyaris tak terlihat (`#f8fafc` di atas `#ffffff`).
3. **Layout Double-Padding & Mobile Squeezing (`360px`):** 6 halaman (`kds`, `inventory/transfers`, `suppliers`, `units`, `customers`, `outlets`) membungkus konten dengan `p-6` di dalam `DashboardShell` yang sudah menerapkan `p-4 md:p-6`, menyisakan lebar bersih hanya `~280px` di layar `360px` dan menggencet ikon `PageHeader`.
4. **Aksesibilitas (WCAG 2.2 AA):** Input filter tanggal (`/dashboard`, `/reports`, `/finance`, `/shifts`), toggle switch (`/platform/bot`), password reveal (`/login`), dan tombol ikon tabel (`/products`, `/sales`, `/tables`) tidak memiliki `aria-label`/`<label>` memadai (`NO_NAME`); kontrol `Button` belum memiliki indikator `focus-visible` ring.
5. **Silent Errors & Role Parity UX:** Beberapa halaman admin/platform (`platform/page`, `platform/owners`, `platform/subscriptions`, `tables`, `suppliers`) menelan error API dengan `catch {}` tanpa `ErrorState`; kasir di toko non-F&B memicu `HTTP 403` ke `/api/tables` di halaman `/pos`; tombol Hapus di `/products` masih menyembunyikan tombol dari `MANAGER` padahal backend sudah mendukung `ADMIN | MANAGER`.

---

## Daftar Temuan Prioritas

### P0 — Critical (Blocking Mobile Usability / Error / Operasional)
- **[P0-1] Table Horizontal Clipping (`360px` & `768px`):** `units/page.tsx` (`536px > 278px`), `inventory/page.tsx` (`750 > 324`), `sales/page.tsx` (`799 > 324`), `finance/page.tsx` (`980 > 324`), `customers/page.tsx` (`846 > 276`), `settings/page.tsx` (`792 > 284`), dan tablet `768px` pada `products`/`sales` memotong kolom kanan tabel. -> **Solusi:** Gunakan `DataTable` / wrapper `overflow-x-auto` eksplisit & hapus `neo-table` overflow-hidden tanpa inner scroll container.
- **[P0-2] Kasir POS Non-F&B Memicu `403 Forbidden` pada `/api/tables`:** Saat login sebagai `CASHIER` pada toko non-F&B/non-tables, `pos/page.tsx` tetap memanggil `/api/tables`, memicu `403` di console. -> **Solusi:** Gate fetch `/api/tables` berdasarkan `businessType`/modul meja aktif atau tangani `403` secara senyap tanpa noise console jika toko tidak memakai fitur meja.
- **[P0-3] Double Padding Memakan Layar `360px`:** `kds`, `suppliers`, `units`, `outlets`, `customers`, `inventory/transfers` menambahkan `p-6` di dalam `DashboardShell`, membuat form/tabel terjepit dan ikon `PageHeader` tergencet vertikal. -> **Solusi:** Hapus `p-6` duplikat, pertahankan hanya `space-y-6` dan `max-w-7xl mx-auto`, serta tambahkan `shrink-0` & `flex-wrap` di `PageHeader`.

### P1 — High (Commercial SaaS Consistency, Pagination & Core UX)
- **[P1-1] Upgrade `TablePagination` & Standarisasi `DataTable`:** `TablePagination` saat ini memakai opsi `[10,20,30,40,50]` tanpa tombol First/Last dan tanpa input **Go to Page**; banyak halaman daftar (`platform/owners`, `platform/subscriptions`, `customers`, `suppliers`, `units`, `catering`, `demo-requests`, `referrals`, `inventory/transfers`, `settings` users) belum memakai pagination atau toolbar filter konsisten.
- **[P1-2] Inkonsistensi KPI Cards & Dashboard Date Filter Clipping:** Dashboard `Metode Pembayaran` memiliki `<input type="date">` yang tepi kanannya nyaris terpotong batas card, serta teks `"2026-11-30 s/d 2026-12-06"` berdempetan tanpa spacing bersih di `Trend Penjualan`; 5 halaman lain tidak memakai `StatCard`. -> **Solusi:** Tambah preset filter cepat (`Hari Ini`, `7 Hari`, `30 Hari`, `Bulan Ini`), perbaiki spacing/overflow `ChartDateRangeFilter`, standarisasi `StatCard`.
- **[P1-3] Sidebar Active Highlight & Navbar Context:** Item navigasi aktif di sidebar sulit dibedakan karena `bg-sidebar-accent` (#f8fafc) hampir menyatu dengan latar putih; Navbar desktop belum menampilkan nama toko/outlet aktif dengan jelas.
- **[P1-4] Silent Error States (`catch {}`):** `/platform`, `/platform/owners`, `/platform/subscriptions`, `/suppliers`, `/tables`, `/activity-log` perlu `ErrorState` dengan pesan yang jelas + tombol `Coba Lagi`.
- **[P1-5] Dialog Mobile Margin & Touch Targets:** `DialogContent` memakai `w-full` tanpa inset viewport horizontal; tombol tutup modal, tombol aksi tabel, dan tombol `ui/button` perlu target sentuh aman & `focus-visible` ring.

### P2 — Medium (Polish, A11y Labels, Copy & Metadata)
- **[P2-1] Missing Accessible Names (`NO_NAME`):** Tambahkan `aria-label` / `<Label htmlFor>` di `ChartDateFilter` (10 input di `/dashboard`), `/settings` selects, `/products` icon buttons, `/login` password toggle, `/register`, `/demo`, `/platform/bot` switches, `/finance`, `/finance/tax`, `/reports`, `/shifts`, `/inventory/restock`, `/` range slider.
- **[P2-2] `SearchableSelect` Duplicate `listboxId`:** Gunakan `useId()` di `select-field.tsx` agar ID unik bila ada >1 komponen select di satu halaman.
- **[P2-3] RBAC Parity & Copy Cleanup di `/products`:** Ubah `canDeleteProduct` agar mencakup `MANAGER` (selaras API) dan perjelas copy tombol impor CSV (`"Impor CSV"` / `"Migrasi / Impor CSV"`).
- **[P2-4] Lengkapi `pageMetaMap` di `navigation.ts`:** Tambahkan judul halaman dinamis untuk `/catering`, `/laundry`, `/units`, `/products/new`, `/inventory/restock`, `/inventory/adjustments`, `/demo-requests`, `/referrals`.
- **[P2-5] `EmptyState` `actionHref` Rendering:** `EmptyState` menerima prop `actionHref` namun belum merender `<Link>` bila `onAction` tidak diberikan.
- **[P2-6] Format Sumbu Chart Keuangan:** Samakan formatting `finance/page.tsx` dengan `KADAI_CHART_THEME.formatAxisCurrency` (`id-ID` bersih tanpa duplikasi fungsi lokal).
