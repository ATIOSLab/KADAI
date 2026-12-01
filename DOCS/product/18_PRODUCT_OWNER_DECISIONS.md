# 18 — Daftar Keputusan Bisnis & Arsitektur untuk Product Owner

Berdasarkan temuan aktual dari codebase (`17_BUSINESS_LOGIC_FINDINGS.md`) dan rekomendasi audit sebelumnya (`SAAS_READINESS.md`), berikut daftar keputusan produk dan prioritas arah yang perlu ditetapkan oleh Product Owner sebelum tahap pengembangan/perubahan kode selanjutnya:

---

## Keputusan Prioritas 1 (Operasional & Integritas Data)

| No | Topik Keputusan | Konteks Masalah Aktual | Opsi Keputusan untuk PO |
|---|---|---|---|
| **PO-01** | **Perbaikan `ProductType` di UI Produk (`FND-01`)** | Form `/products/new` mengirim `"COMPOSITE"` (400 error) dan tidak menawarkan `MANUFACTURED` atau `SERVICE`; `/products/[id]` tidak bisa ubah tipe produk. | A) Ganti `"COMPOSITE"` menjadi `"MANUFACTURED"` dan tambahkan `"SERVICE"` di `/products/new` + `/products/[id]`.<br>B) Tambah validasi khusus/panduan saat pilih `MANUFACTURED`. *(Sangat direkomendasikan segera.)* |
| **PO-02** | **Model Pemotongan Stok BOM: Made-to-Order vs Pre-Batched (`FND-02`)** | Menjual produk `MANUFACTURED` ber-resep memotong bahan baku saat checkout, tetapi tombol `produce` juga memotong bahan baku terlebih dulu (pemotongan ganda jika dipakai bersamaan). | A) Tambah flag `bomDeductOn: "SALE" \| "PRODUCTION"` pada `Product` (`SALE` memotong bahan saat POS tanpa butuh batch jadi; `PRODUCTION` memotong batch hasil `produce` saja).<br>B) Pisahkan secara tegas tipe `COMPOSITE` (made-to-order) vs `MANUFACTURED` (pre-batched). |
| **PO-03** | **Akuntansi Kas untuk Piutang `TEMPO`, Catering & Laundry (`FND-03`, `FND-04`)** | `TEMPO` & `Catering` mencatat 100% pemasukan kas saat checkout; cicilan Catering tak masuk `FinanceEntry`; Laundry `TEMPO` berisiko *double-counting* di `FinanceEntry`. | A) **Cash-Basis Murni (Disarankan untuk buku kas)**: `FinanceEntry(SALE, IN)` hanya dicatat sesuai uang tunai/transfer yang **benar-benar diterima** saat checkout (0 untuk `TEMPO`, sebesar DP untuk Catering/Laundry DP), lalu cicilan/pelunasan mencatat `FinanceEntry` tiap kali uang masuk.<br>B) Pisahkan modul Akuntansi Akrual (Piutang/AR) terpisah dari Buku Kas. |
| **PO-04** | **Penanganan Produk Jasa (`SERVICE`) Tanpa Stok Fisik (`FND-11`)** | Produk jasa di POS masih wajib punya `ProductBatch` berisi `remainingQty > 0` (sehingga harus diisi stok fiktif 999). | A) Bebaskan produk bertipe `SERVICE` dari pengurangan stok (`remainingQty`) dan cukup gunakan harga jual terbaru atau kolom harga jasa.<br>B) Pertahankan sistem batch dengan flag `trackInventory: false`. |
| **PO-05** | **Aturan PTKP Rp 500 Juta PPh Final 0,5% (`FND-05`)** | Saat ini seluruh toko termasuk `PT` dan `CV` mendapat pengurangan Rp 500jt di `/finance/tax` (berbeda dengan PP 55/2022 yang membatasi PTKP 500jt khusus `PERORANGAN` / WP OP). | A) Terapkan PTKP Rp 500jt **hanya jika `legalEntityType === "PERORANGAN"`**, dan kenakan 0,5% dari rupiah pertama untuk `CV`/`PT`/badan usaha lain.<br>B) Pertahankan estimasi seragam dengan label disclaimer yang lebih menonjol. |

---

## Keputusan Prioritas 2 (SaaS Multi-Tenancy, Onboarding & Vertikal)

| No | Topik Keputusan | Konteks Masalah Aktual | Opsi Keputusan untuk PO |
|---|---|---|---|
| **PO-06** | **Model Onboarding Tenant & Free Trial 14 Hari (`FND-13`)** | `/api/auth/register` diblokir (403); `/register` hanya memberi demo sandbox; `StoreSubscription` belum punya status `TRIAL` maupun cron auto-`EXPIRED`. | A) Tetap **Sales-Assisted SaaS** (perbaiki copy `/referral` agar tidak menjanjikan "trial 14 hari" pada tenant sendiri; perjelas itu adalah demo).<br>B) Aktifkan **Self-Serve Trial & Checkout**: tambah `TRIAL` 14 hari, halaman `/billing` di dashboard tenant, dan cron transisi `PAST_DUE -> EXPIRED`. |
| **PO-07** | **Default Pajak & Costing Saat Pembuatan Toko/Cabang (`FND-14`)** | Toko `RETAIL`/`PHARMACY`/`SERVICE` baru saat ini lahir dengan default `PB1_10 (10%)` & `FIFO` kecuali diubah manual. | Sesuaikan inisialisasi otomatis di `POST /api/platform/owners` & `POST /api/outlets` berdasarkan `Store.businessType` (`taxMode` dari `business-catalog.ts`, `FEFO` otomatis untuk `PHARMACY`, `serviceChargeRate = 0` untuk non-F&B). |
| **PO-08** | **Arsitektur Bot Telegram: Platform-Only vs Per-Tenant (`FND-07`)** | Bot saat ini singleton global milik `SUPER_ADMIN` dan merangkum data seluruh tenant tanpa filter. | A) Tegaskan Bot Telegram sebagai alat monitor **Operator Platform Internal saja**.<br>B) Evolusikan skema DB (`storeId` di `BotSettings`, `TelegramChatBinding`, `BotJob`) agar tiap Owner toko bisa mengaitkan bot Telegram tokonya sendiri (fitur tier Pro/Enterprise). |
| **PO-09** | **Migrasi Composite Unique Schema & Pembersihan DB Drift (`FND-06`)** | 5 kolom (`Outlet.code`, `tableNo`, `batchNumber`, `jobCode`, `transferNumber`) masih unik global antar-tenant, dan DB dev memiliki riwayat migration drift. | Jadwalkan jendela migrasi skema terkoordinasi untuk mengubah ke composite unique (`@@unique([storeId, ...])` / `@@unique([outletId, ...])`) sekaligus menormalkan riwayat migrasi DB. |
| **PO-10** | **Akses Manajemen Pengguna oleh `MANAGER` (`FND-09`)** | `MANAGER` diizinkan pada API `/api/users`, tetapi tidak bisa membuka halaman `/settings` tempat UI pengguna berada. | A) Pisahkan halaman `/users` atau izinkan tab staf untuk `MANAGER`.<br>B) Batasi pengelolaan user khusus `ADMIN` di API agar selaras dengan UI `/settings`. |

---

## Keputusan Prioritas 3 (Kelengkapan Fitur POS & Vertikal)

| No | Topik Keputusan | Opsi Keputusan untuk PO |
|---|---|---|
| **PO-11** | **Fitur POS Lanjutan** | Prioritaskan implementasi: **Hold/Resume Bill** (open bills / simpan pesanan sementara untuk F&B), **Split Payment** (mis. Tunai + QRIS), **Diskon Per-Item UI**, **Modul Pelunasan Piutang `TEMPO`**, dan opsi **`DELIVERY`** di `CheckoutDialog`. |
| **PO-12** | **Manajemen Meja & Self-Order QR** | Putuskan apakah QR `/order/[token]` tetap **katalog-only** (`KD-P1`) atau dibuka ke **Self-Order ke Kasir/KDS**, apakah status `Meja Terisi` otomatis dilepas setelah bayar/KDS `SERVED` atau lewat tombol manual di `/tables`, serta ganti `api.qrserver.com` ke generator QR lokal (`qrcode`). |
| **PO-13** | **Manajemen Pembelian (Purchasing) & Multi-Satuan** | Putuskan apakah perlu modul **Purchase Order (PO) -> Penerimaan Barang (GRN) -> Retur Supplier -> Hutang Usaha (AP)** dan **Konversi Satuan** (dus/sak -> pcs/kg) untuk memperkuat vertikal `RETAIL` & `BUILDING_SUPPLY`. |
| **PO-14** | **Komit Perubahan Uncommitted (242 entri `git status`)** | Review perubahan Wave 1–2 & Audit Remediation yang sudah lolos 454/454 test, lalu lakukan commit terstruktur serta bersihkan file residu/verifikasi jika diperlukan. |
