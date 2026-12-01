# 00 — Gambaran Umum Produk KADAI (As-Is System Overview)

## 1. Apa Sebenarnya KADAI Saat Ini?

Berdasarkan codebase aktual pada `D:\Aplikasi\KADAI\kasir-pro`, **KADAI** (*brand platform*: `KADAI Operating System` / `PT New Asia Tech`, domain `https://kadai.asia`) adalah platform **SaaS Point of Sale (POS), Inventori Multi-Batch, dan Pembukuan Kas UMKM/Enterprise** berbasis web (PWA-ready/responsive).

Secara arsitektural, aplikasi merupakan **monolit Next.js App Router** (`kasir-pro/`) dengan satu database PostgreSQL bersama (*shared database, shared schema* dengan kolom diskriminator `storeId`), ditambah satu worker opsional terpisah (`src/bot/worker.ts`) untuk menjalankan tugas jadwal dan bot Telegram AI platform.

Pada kondisi aktual saat ini, KADAI beroperasi dengan model **Sales-Assisted & Demo-Driven SaaS**:
- Halaman publik (`/` , `/fitur`, `/harga`, `/hardware`, `/solusi/*`, `/demo`, `/referral`, `/blog`) memasarkan produk serta menerima pendaftaran **Permohonan Demo** (`/demo` dan `/register`) dan pendaftaran **Mitra Referral** (`/referral`).
- Pendaftaran tenant produksi (*self-serve signup*) lewat `POST /api/auth/register` **dinonaktifkan permanen (HTTP 403)**. Akun tenant produksi baru dibuat oleh `SUPER_ADMIN` melalui halaman `/platform/owners` (`POST /api/platform/owners`), sedangkan prospek dapat langsung mencoba 9 klaster demo via kode akses instan (`DEMO-XXXXXX`).

---

## 2. Kemampuan Inti yang Sudah Dimiliki Sistem

1. **Autentikasi, RBAC & Otorisasi Berbasis PIN**:
   - Login email/password (`bcryptjs`) serta login demo tanpa password berbasis kode akses (`DEMO-XXXXXX` + `POST /api/auth/demo-login`).
   - 7 peran pengguna dengan pemisahan ketat antara operator platform (`SUPER_ADMIN`) dan operasional tenant (`ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`, `INVENTORY`, `ACCOUNTANT`).
   - Sesi HMAC-SHA256 pada cookie HTTP-only `session` (TTL 8 jam) dengan revalidasi database pada setiap request terproteksi di `src/proxy.ts`.
   - Verifikasi **PIN Supervisor** (6–8 digit) untuk otorisasi diskon melebihi batas kasir (default 10%) dan void transaksi (seluruh void oleh kasir, serta *late void* setelah shift ditutup).

2. **Kasir POS & Pencetakan Struk Thermal**:
   - Pencarian produk cepat (debounce 300ms + *bypass* instan saat tekan `Enter` untuk *barcode/SKU scanner*), pemilihan batch harga bila satu SKU memiliki beberapa batch dengan harga berbeda, keranjang persisten di `localStorage`, tipe layanan `DINE_IN` / `TAKEAWAY` (dan `DELIVERY` di level API), serta 5 metode bayar (`CASH`, `QRIS`, `BANK_TRANSFER`, `E_WALLET`, `TEMPO`).
   - Pencetakan struk *white-label* (memakai nama toko & jenis pajak aktual per cabang) lewat browser print (`window.print()`) dan cetak langsung ESC/POS via **Web Bluetooth / WebUSB** (`src/lib/escpos/driver.ts`, `encoder.ts`), lengkap dengan watermark `*** TRANSAKSI DIBATALKAN ***` jika transaksi di-void.

3. **Inventori Multi-Batch, Resep BOM & Multi-Cabang**:
   - Setiap stok hidup di tabel `ProductBatch` dengan jumlah awal, `remainingQty`, `costPrice` (harga modal), `sellingPrice` (harga jual), `expiryDate`, `supplierId`, dan `outletId`.
   - Pengurangan stok mendukung 3 metode HPP/urut batch yang dapat dikonfigurasi per outlet: `FIFO` (default), `FEFO` (kedaluwarsa terdekat lebih dulu), dan `AVERAGE` (*weighted average* biaya modal saat checkout).
   - Mendukung Resep *Bill of Materials* (`ProductRecipe`), produksi batch barang jadi (`POST /api/products/[id]/produce`), impor produk massal CSV (hingga 500 baris per batch), *Stock Adjustment* (+/-), dan *Stock Transfer* antar-cabang dengan status transit.

4. **Kontrol Laci Kas (Cash Shift) & Z-Report**:
   - Pembukaan/penutupan shift kasir dengan modal awal, ringkasan pembayaran (Tunai, QRIS, Transfer, E-Wallet, Tempo), hitungan kas diharapkan vs kas fisik, pencatatan selisih kas ke buku kas (`SHIFT_VARIANCE`), penomoran Z-Report berurutan (`Z-YYYYMMDD-###`), deteksi *late void*, dan penghitungan *reprintCount*.

5. **Buku Kas (Finance Ledger) & Rekap Pajak Indonesia**:
   - Buku kas masuk/keluar (`FinanceEntry`) otomatis dari penjualan, pembatalan penjualan (tunai), restock, dan selisih shift, ditambah transaksi manual dengan kategori kustom.
   - Rekap pajak tahunan/bulanan (`GET /api/finance/tax-summary`) yang memisahkan Peredaran Bruto/DPP, Pajak Terpungut (PB1/PPN), HPP FIFO, Laba Kotor, dan estimasi PPh Final 0,5% (PP 55/2022) dengan ambang PTKP Rp 500 juta.

6. **Modul Vertikal Spesifik Industri**:
   - **Meja & QR Self-Order** (`/tables`, `/order/[token]`): Pengelolaan meja, generasi QR code (eksternal `api.qrserver.com`), serta halaman menu katalog publik per meja (pemesanan mandiri `POST /api/order` saat ini dikunci `403` sesuai keputusan produk KD-P1).
   - **Kitchen Display System (KDS)** (`/kds`): Papan antrean `QUEUED -> COOKING -> READY -> SERVED` per stasiun (`KITCHEN`/`BAR`) dengan polling 6 detik, mode gelap *cockpit*, dan peringatan keterlambatan >15 menit.
   - **Catering Booking & Cicilan** (`/catering`): Penjadwalan acara & pengiriman, DP dan pelunasan bertahap (`CateringPayment`), serta alur produksi catering.
   - **Work Order Laundry & Pelacakan Publik** (`/laundry`, `/lacak/[token]`): Pencatatan cucian kiloan/satuan, DP/pelunasan saat pengambilan, penempatan rak, tautan WhatsApp, serta lacak status publik via token acak atau kombinasi kode resi + 4 digit akhir HP.

7. **Manajemen Platform SaaS, Billing & Referral**:
   - Panel `SUPER_ADMIN`: KPI pemilik tenant (`/platform`), manajemen owner & onboarding store (`/platform/owners`), pengaturan katalog harga/kuota paket (`/platform/plans`), kontrol langganan & invoice/suspend tenant (`/platform/subscriptions`), pengelolaan prospek demo (`/demo-requests`), mitra referral & batch payout (`/referrals`), serta pengaturan bot Telegram (`/platform/bot`).

---

## 3. Target Pengguna yang Didukung

Sistem memisahkan 2 lapisan pengguna secara tegas (`UserRole` di `kasir-pro/prisma/schema.prisma` dan `src/lib/rbac.ts`):

1. **Operator Platform (`SUPER_ADMIN`)**: Pengelola internal PT New Asia Tech / KADAI yang mengatur akun owner, paket, harga, langganan, invoice, komisi mitra referral, prospek demo, dan bot Telegram global. Ditolak (`403`) dari seluruh endpoint operasional tenant oleh `resolveTenantScope()`.
2. **Pengguna Tenant (6 Peran Operasional)**:
   - `ADMIN` (Pemilik Toko / Owner): Akses penuh ke seluruh modul operasional tenant, pengaturan toko, manajemen user, outlet, PIN supervisor, laporan, keuangan, dan pajak.
   - `MANAGER` (Manager Cabang): Hak operasional hampir setara `ADMIN` termasuk PIN supervisor, hapus produk, kelola staf non-admin, outlet, dan keuangan; namun tidak dapat mengakses `SUPER_ADMIN` platform atau mengedit peran `ADMIN` lain pada situasi tertentu.
   - `CASHIER` (Kasir POS): Fokus pada `/pos`, `/sales` (transaksi miliknya), status okupansi meja (`/tables` `isOccupied`), pelanggan (daftar/tambah/edit profil dasar), KDS, Catering, dan Laundry.
   - `KITCHEN` (Staf Dapur / Barista): Akses ke `/kds` dan filter `/outlets` (read-only).
   - `INVENTORY` (Staf Gudang): Akses ke `/products`, `/inventory` (restock, adjustment, transfer), `/suppliers`, `/units`, `/laundry`, `/outlets` (read-only).
   - `ACCOUNTANT` (Akuntan SAK EMKM): Akses read-only ke `/dashboard`, `/reports`, `/sales`, `/outlets`, plus baca-tulis pada `/finance` dan `/finance/tax`.

---

## 4. Jenis Usaha yang Didukung & Cara Pembedaannya

KADAI mendefinisikan **9 `BusinessType`** (dalam `prisma/schema.prisma` dan `src/lib/business-catalog.ts`) yang dikelompokkan dalam **4 kategori**:

1. **Makanan & Minuman (`FNB`)**:
   - `FNB_CAFE` — Kafe & Kedai Kopi
   - `FNB_RESTAURANT` — Restoran & Rumah Makan
   - `FNB_WARUNG` — Warung & Kedai Cepat Saji
   - `CATERING` — Catering & Produksi Pesanan
2. **Ritel & Distribusi Barang (`RETAIL`)**:
   - `RETAIL` — Toko Ritel & Kelontong
   - `BUILDING_SUPPLY` — Toko Bangunan & Material
3. **Layanan & Jasa (`SERVICE`)**:
   - `SERVICE` — Bisnis Jasa, Salon & Barbershop
   - `LAUNDRY` — Laundry Kiloan & Satuan
4. **Kesehatan & Farmasi (`HEALTH`)**:
   - `PHARMACY` — Apotek & Alat Kesehatan

**Bagaimana sistem membedakan kebutuhan antar jenis usaha?**
- Sumber kebenaran tunggal berada di `src/lib/business-catalog.ts` (`BUSINESS_PROFILES` & `MODULES`).
- Dari 18 modul yang terdaftar di `MODULES`, **14 modul bersifat universal** (tersedia untuk semua jenis usaha) dan hanya **4 modul yang dikondisikan berdasarkan `businessType`**:
  - `tables` (Meja & QR) → hanya aktif di `FNB_CAFE` dan `FNB_RESTAURANT`.
  - `kds` (Kitchen Display System) → hanya aktif di 4 jenis usaha `FNB` (`FNB_CAFE`, `FNB_RESTAURANT`, `FNB_WARUNG`, `CATERING`).
  - `catering` → hanya aktif di `CATERING`.
  - `laundry` → hanya aktif di `LAUNDRY`.
- Penegakan dilakukan **baik di frontend** (`navigation.ts`, `checkout-dialog.tsx`, `dashboard/page.tsx`) **maupun di backend** (`src/proxy.ts` melalui `isRouteAvailableForBusinessType()` untuk halaman & API vertikal, serta pengecekan eksplisit pada `POST /api/sales` untuk catering).
- **Catatan penting**: Parameter `taxMode`, `unitHint`, dan `suggestedRoles` di `business-catalog.ts` hanya bersifat **rekomendasi/informasional saat onboarding/UI**, bukan pengunci keras di backend (misal, cabang retail tetap bisa mengatur tipe pajak PB1 bila diubah di halaman `/outlets`, dan apotek tetap default ke `FIFO` kecuali diubah manual menjadi `FEFO` di `/outlets`).

---

## 5. Hubungan Antara Tenant, Bisnis, Outlet, Pengguna, dan Subscription

```
Platform (SUPER_ADMIN)
  ├── SubscriptionPlan (4 tier: FREE, STARTER, PRO_BUSINESS, ENTERPRISE)
  │     └── PlanPrice (MONTHLY / QUARTERLY / ANNUAL)
  └── Store [Tenant / Bisnis] (1 bisnis induk = 1 record Store, memiliki businessType & tier)
        ├── StoreSubscription (0..1 record per Store; status: ACTIVE/PAST_DUE/EXPIRED/CANCELLED)
        ├── PaymentInvoice (0..N tagihan langganan per Store)
        ├── Outlet (1..N cabang/gudang/dapur pusat; memiliki taxType, taxRate, costingMethod, kitchenWorkflow)
        │     ├── RestaurantTable (meja QR milik outlet)
        │     ├── ProductBatch (stok fisik & harga jual/modal per outlet)
        │     ├── CashShift (laci kasir terikat ke storeId + outletId + cashierId)
        │     └── StockTransfer (sourceOutletId -> destinationOutletId)
        ├── User (staf/owner terikat ke storeId dan opsional terikat ke 1 outletId; atau outletId=null = akses semua cabang)
        ├── Category, Unit (kustom), Product, Customer, Supplier, FinanceCategory (kustom)
        └── Sale, FinanceEntry, KDSOrder, LaundryJobOrder, StockAdjustment, ActivityLog
```

**Aturan relasi krusial:**
- **1 Tenant = 1 `Store`**: Saat ini satu pemilik (`ADMIN`) dikaitkan dengan tepat satu `user.storeId`, meskipun satu `Store` bisa memiliki banyak `Outlet` dan banyak `User`.
- **`outletId` pada `User`**: Jika `User.outletId` diisi, operasi kasir/shift kasir menggunakan cabang tersebut secara default (bahkan `POST /api/sales` memprioritaskan `sessionUser.outletId` di atas `body.outletId` jika user terikat cabang tertentu!). Jika `null`, sistem memakai cabang utama (`isMain: true`) atau cabang aktif pertama.
- **Sinkronisasi `Store.tier` dan `StoreSubscription`**: Perubahan paket melalui settlement invoice (`settleInvoice`) atau aksi Super Admin (`SET_TIER_CYCLE`) memperbarui `StoreSubscription.tier` sekaligus menyinkronkan `Store.tier`.

---

## 6. Alur Sistem dari Awal Pendaftaran hingga Operasional Harian

1. **Tahap 1 — Eksplorasi / Permohonan Demo atau Onboarding Tenant**:
   - *Jalur Prospek Demo*: Calon klien mengisi form `/demo` atau `/register` → `POST /api/demo-requests` membuat record `DemoRequest` (opsional menautkan `ReferralLead` jika ada cookie/input `kadai_ref`) dan langsung menampilkan `accessCode` (`DEMO-XXXXXX`). Prospek masuk di `/login` dengan kode akses (divalidasi terhadap 9 klaster demo yang di-seed).
   - *Jalur Tenant Produksi Berbayar / Aktif*: `SUPER_ADMIN` membuat akun owner beserta tenant `Store` baru + 1 `Outlet` utama + `StoreSubscription` awal melalui `/platform/owners` (`POST /api/platform/owners`).
2. **Tahap 2 — Setup Awal Bisnis & Katalog (oleh `ADMIN` / `MANAGER` / `INVENTORY`)**:
   - Mengatur profil legalitas, NPWP/NIB, status PKP/Non-PKP, tarif pajak default, pembulatan Rp 100, serta batas diskon kasir di `/settings`.
   - Menambah cabang/gudang & memilih metode HPP (`FIFO`/`FEFO`/`AVERAGE`) serta workflow dapur (`DIRECT_SERVE`/`KITCHEN_DISPATCH`/`HYBRID`) di `/outlets`.
   - Menambah staf (Kasir, Dapur, Gudang, Akuntan, Manager + PIN Supervisor) di `/settings` dengan penugasan cabang (`outletId`).
   - Memasukkan produk (`/products/new` atau `/products` Impor CSV), menyusun resep BOM jika memiliki bahan baku, dan melakukan **Restock Batch Awal** (`/inventory/restock`) untuk menetapkan stok, HPP modal, dan harga jual.
3. **Tahap 3 — Operasional Harian**:
   - Kasir membuka aplikasi di `/pos`, opsional membuka laci kas (`POST /api/pos/shifts`) dengan modal awal (*opening cash*).
   - Melayani transaksi POS (Dine-In/Takeaway/Catering/Laundry), memicu pemotongan stok batch otomatis, pencatatan buku kas (`FinanceEntry`), tiket dapur (`KDSOrder`), dan poin/kunjungan pelanggan.
   - Dapur memproses tiket di `/kds`; operator laundry memproses cucian & serah terima rak di `/laundry`; admin catering mencatat termin pembayaran dan progres produksi di `/catering`.
   - Pada akhir hari/shift, kasir melakukan tutup shift (*Z-Report*), sistem menghitung kas fisik vs kas diharapkan dan mencatat varian kas otomatis ke `FinanceEntry`.
4. **Tahap 4 — Evaluasi Keuangan, Pajak & Pemantauan**:
   - `ADMIN`/`MANAGER`/`ACCOUNTANT` memantau `/dashboard`, `/reports`, `/finance` (termasuk input modal & biaya operasional manual), dan `/finance/tax` (PPN/PB1 & PPh Final 0,5%).
   - `SUPER_ADMIN` memantau jatuh tempo langganan tenant, menerbitkan tagihan, mengelola webhook pembayaran, dan mencairkan komisi mitra referral secara bulanan.
