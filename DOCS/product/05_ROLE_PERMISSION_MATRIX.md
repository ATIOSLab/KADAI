# 05 — Role & Permission Matrix (RBAC & Isolasi Data)

KADAI menerapkan kontrol akses berbasis peran (**7 role**) yang ditegakkan pada **tiga lapisan**:
1. **Layer Routing / Middleware (`src/proxy.ts` + `src/lib/rbac.ts`)**: Memblokir navigasi halaman dan endpoint API sebelum handler dijalankan (fail-closed untuk seluruh path dashboard).
2. **Layer API Route Handlers (`hasRequiredRole` + `resolveTenantScope` + validasi aksi field-level)**: Memeriksa kewenangan peran pada operasi baca, buat, ubah, hapus, dan approval.
3. **Layer UI Presentation (`navigation.ts` + gate komponen + `redactCosts`)**: Menyembunyikan menu/tombol yang bukan kewenangan peran dan menyensor data sensitif (HPP/modal/laba kotor) dari peran kasir/dapur.

---

## 1. Definisi 7 Role & Redirect Awal (`src/lib/rbac.ts`)

| Role | Nama Tampilan | Lingkup | Default Landing Path (`getDefaultPathForRole`) |
|---|---|---|---|
| `SUPER_ADMIN` | Super Admin Platform | Operator Platform (lintas sistem, non-toko) | `/platform` |
| `ADMIN` | Pemilik Toko (Owner) | Penuh 1 Tenant (`Store`) + semua `Outlet` miliknya | `/dashboard` |
| `MANAGER` | Manager Cabang | Operasional toko/cabang luas termasuk PIN supervisor | `/dashboard` |
| `CASHIER` | Kasir POS | Kasir POS, riwayat penjualan pribadi, meja okupansi, CRM dasar, KDS/Catering/Laundry | `/pos` |
| `KITCHEN` | Koki / Barista Dapur | Layar KDS & baca daftar outlet untuk filter | `/kds` |
| `INVENTORY` | Staf Gudang & Stok | Produk, persediaan, restock, adjustment, transfer, supplier, satuan, laundry | `/inventory` |
| `ACCOUNTANT` | Akuntan SAK EMKM | Buku kas, rekap pajak, laporan analitik, dashboard & baca data penjualan/produk/outlet | `/finance` |

---

## 2. Role-Based Access Control (RBAC) Matrix Lengkap

Keterangan aksi: **R** = Read (Lihat), **C** = Create (Tambah), **U** = Update (Ubah), **D** = Delete / Nonaktif / Void, **A** = Approve / PIN Otorisasi, **—** = Ditolak (`403` / `redirect`).

| Modul / Area | SUPER_ADMIN | ADMIN | MANAGER | CASHIER | KITCHEN | INVENTORY | ACCOUNTANT | Catatan & Sumber Penegak |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|---|
| **Platform (`/platform/**`, `/demo-requests`, `/referrals`)** | **R,C,U,D,A** | — | — | — | — | — | — | `PLATFORM_ROLES` (`rbac.ts`) |
| **Bot Telegram (`/platform/bot`, `/api/settings/bot`)** | **R,U** | — | — | — | — | — | — | Global multi-tenant (`PLATFORM_ROLES`) |
| **Dashboard (`/dashboard`, `/api/dashboard/*`)** | — | **R** | **R** | — | — | — | **R** | `DASHBOARD_ROLES` |
| **Reports (`/reports`, `/api/reports`)** | — | **R** | **R** | — | — | — | **R** | `DASHBOARD_ROLES` |
| **POS Terminal (`/pos`, `POST /api/sales`, `/api/pos/pricing`)** | — | **R,C** | **R,C** | **R,C** | — | — | — | `POS_ROLES` |
| **Penjualan (`/sales`, `GET /api/sales`)** | — | **R** (Semua) | **R** (Semua) | **R** (Milik sendiri)* | — | — | **R** (Semua) | *`GET /api/sales` memfilter `cashierId` untuk `CASHIER`; `CASHIER` tak lihat HPP (`redactCosts`) |
| **Detail Penjualan (`/sales/[id]`, `GET /api/sales/[id]`)** | — | **R** | **R** | **R** (Milik sendiri)* | — | — | **R** | *HPP/profit disembunyikan di API & UI untuk `CASHIER` |
| **Void Transaksi (`POST /api/sales/[id]/void`)** | — | **A,D** | **A,D** | **D** (Butuh PIN)* | — | — | — | *`CASHIER` wajib PIN `ADMIN`/`MANAGER` & ditolak bila shift sudah `CLOSED` |
| **Diskon > Batas (`Store.maxCashierDiscountPercent`)** | — | **C,A** | **C,A** | **C** (Butuh PIN) | — | — | — | `discount-policy.ts`: hanya `CASHIER` dibatasi & butuh PIN |
| **Verifikasi PIN Supervisor (`POST /api/auth/verify-pin`)** | — | **C** | **C** | **C** | — | — | — | Hanya role `ADMIN`/`MANAGER` aktif bertokoh yang PIN-nya diterima |
| **Shift Kasir (`/api/pos/shifts`, `/api/pos/shift-summary`)** | — | **R,C,U** | **R,C,U** | **R,C,U** (Miliknya) | — | — | — | `POS_ROLES`; kasir hanya tutup/ringkas shift miliknya |
| **Riwayat Shift & Z-Report (`/shifts`, `/api/pos/shifts/history`)** | — | **R** (Semua) | **R** (Semua) | **R** (Miliknya) | — | — | — | `SHIFT_HISTORY_ROLES` |
| **Produk (`/products`, `/products/new`, `/products/[id]`)** | — | **R,C,U,D** | **R,C,U,D** | **R** (API list)* | — | **R,C,U** (Tanpa D) | **R** (API list) | *Halaman `/products` untuk `INVENTORY_ROLES`; `CASHIER` & `ACCOUNTANT` punya akses baca `GET /api/products`; hapus produk khusus `ADMIN_MANAGER_ROLES` (KD-P3) |
| **Resep BOM & Produksi (`/api/products/[id]/{recipe,produce}`)** | — | **R,C,U** | **R,C,U** | — | — | **R,C,U** | — | `INVENTORY_ROLES` |
| **Impor CSV Produk (`/api/products/import-batch`)** | — | **C** | **C** | — | — | **C** | — | `INVENTORY_ROLES` |
| **Upload Gambar (`/api/uploads/products`)** | — | **C,D** | **C,D** | — | — | **C,D** | — | `INVENTORY_ROLES` + ownership `storeId-` |
| **Persediaan (`/inventory`, `GET /api/inventory`, `/api/batches`)** | — | **R,C** | **R,C** | — | — | **R,C** | — | `INVENTORY_ROLES`; `GET /api/batches` wajib `INVENTORY_ROLES` + `redactCosts` |
| **Penyesuaian Stok (`/inventory/adjustments`)** | — | **R,C** | **R,C** | — | — | **R,C** | — | `INVENTORY_ROLES` |
| **Transfer Stok (`/inventory/transfers`)** | — | **R,C,U** | **R,C,U** | — | — | **R,C,U** | — | `INVENTORY_ROLES` + feature `transferStock` |
| **Kategori (`/api/categories/**`)** | — | **R,C,U,D** | **R,C,U,D** | **R** (GET only) | — | **R,C,U,D** | **R** (GET only) | Tulis butuh `INVENTORY_ROLES` |
| **Satuan (`/units`, `/api/units`)** | — | **R,C,U,D** | **R,C,U,D** | — | — | **R,C,U,D** | — | `INVENTORY_ROLES` |
| **Supplier (`/suppliers`, `/api/suppliers`)** | — | **R,C,U** | **R,C,U** | — | — | **R,C,U** | — | `INVENTORY_ROLES` |
| **Pelanggan (`/customers`, `/api/customers`)** | — | **R,C,U,D** | **R,C,U,D** | **R,C,U*** | — | — | — | `POS_ROLES`; *`CASHIER` dilarang ubah `isActive`, `loyaltyPoints`, `memberTier` (`ADMIN_MANAGER_ROLES`) |
| **Buku Kas (`/finance`, `/api/finance/**`)** | — | **R,C,U,D** | **R,C,U,D** | — | — | — | **R,C,U,D** | `FINANCE_ROLES` (tombol `Kas & Modal` di `/pos` juga khusus `FINANCE_ROLES`) |
| **Rekap Pajak SAK EMKM (`/finance/tax`, `tax-summary`)** | — | **R** | **R** | — | — | — | **R** | `FINANCE_ROLES` |
| **Cabang / Outlet (`/outlets`, `/api/outlets`)** | — | **R,C,U,D** | **R,C,U,D** | **R** (API only) | **R** (API only) | **R** (API only) | **R** (API only) | Halaman `/outlets` & tulis `ADMIN_MANAGER_ROLES`; baca API `TENANT_READ_ROLES` (KD-P4) |
| **Manajemen Pengguna (`/api/users/**`)** | — | **R,C,U,D** | **R,C,U,D*** | — | — | — | — | *`MANAGER` tak bisa kelola `ADMIN`; namun UI user ada di `/settings` (khusus `ADMIN`!) |
| **Pengaturan Toko (`/settings`, `/api/settings/store`)** | — | **R,U** | **R** (API GET?)* | — | — | — | — | *Halaman `/settings` & tulis setting dikunci `ADMIN_ONLY_ROLES` (`rbac.ts`); `GET /api/settings/store` mengizinkan `TENANT_READ_ROLES` |
| **Activity Log (`/activity-log`, `/api/activity-log`)** | — | **R** | **R** | — | — | — | — | `ADMIN_MANAGER_ROLES` (bell `NotificationMenu` di navbar hanya muncul untuk `ADMIN`/`MANAGER`) |
| **Meja (`/tables`, `/api/tables`)** | — | **R,C,U,D** | **R,C,U,D** | **R,U*** | — | — | — | `POS_ROLES`; *`CASHIER` di `PUT /api/tables` hanya boleh ubah `isOccupied` (`C`/`D`/ubah denah butuh `ADMIN_MANAGER_ROLES`) |
| **KDS (`/kds`, `/api/kds`)** | — | **R,U** | **R,U** | **R,U** | **R,U** | — | — | `KDS_ROLES` + feature `kds` + `businessType` FNB |
| **Catering (`/catering`, `/api/sales/[id]/catering-*`)** | — | **R,C,U,A** | **R,C,U,A** | **R,C,U** | — | — | — | `POS_ROLES` + `businessType === "CATERING"` |
| **Laundry (`/laundry`, `/api/laundry/jobs`)** | — | **R,C,U** | **R,C,U** | **R,C,U** | — | **R,C,U** | — | `LAUNDRY_ROLES` + `businessType === "LAUNDRY"` |
| **Profil Mandiri (`/profile`, `/api/profile/**`)** | **R,U** | **R,U** | **R,U** | **R,U** | **R,U** | **R,U** | **R,U** | Semua peran terautentikasi (`ALL_AUTHENTICATED_ROLES`) |

---

## 3. Mekanisme Pencegahan Akses Lintas Tenant & Lintas Outlet

1. **Penegakan Tenant (`storeId`)**:
   - `resolveTenantScope(sessionUser)` (`src/lib/tenant-scope.ts`) membaca `sessionUser.storeId` langsung dari session cookie terverifikasi (yang telah dicocokkan ulang terhadap DB oleh `proxy.ts`), sehingga klien **tidak dapat** memalsukan `storeId` lewat body atau query.
   - Seluruh query detail berdasarkan `[id]` (`sales/[id]`, `products/[id]`, `users/[id]`, `categories/[id]`, `finance/[id]`) memakai `where: { id, storeId: scope.storeId }` (atau melalui relasi `{ outlet: { storeId: scope.storeId } }`), mengembalikan `404` bila ID milik tenant lain.
   - Foreign key yang dikirim klien saat checkout atau restock (`tableId`, `customerId`, `supplierId`, `categoryId`, `outletId`, `ingredientId`, `image`) semuanya diverifikasi kepemilikannya terhadap `scope.storeId` **sebelum** mutasi DB dieksekusi (`AUD-003`, `AUD-004`, `SEC-010-05`).
   - Penjualan yang belum terikat cabang (`outletId: null`, `storeId: scope.storeId`) tetap dicakup melalui klausa `OR: [{ storeId }, { outlet: { storeId } }]`.

2. **Penegakan Cabang (`outletId`)**:
   - **Kasir terikat cabang (`user.outletId !== null`)**: Pada `POST /api/sales`, `POST /api/pos/shifts`, `GET /api/pos/shifts/history`, dan `GET /api/pos/shift-summary`, jika staf memiliki `sessionUser.outletId`, sistem **mengunci** operasi ke `sessionUser.outletId` dan mencegah kasir cabang A menjual stok atau menutup shift cabang B.
   - **Kasir/Staf tidak terikat cabang (`user.outletId === null`)**: Diperlakukan sebagai akses cabang fleksibel dalam satu `Store` (dapat memilih outlet di dialog POS/Restock/Adjustment/Transfer selama outlet tersebut dimiliki `scope.storeId` dan `isActive: true`).
   - **Isolasi Stok & Penyesuaian Cabang**: `ProductBatch`, `StockAdjustment`, `CashShift`, dan `RestaurantTable` masing-masing terikat ke `outletId`, sehingga potongan stok kasir atau barang rusak di Cabang Senopati **tidak pernah menyentuh batch milik Cabang Menteng**.
