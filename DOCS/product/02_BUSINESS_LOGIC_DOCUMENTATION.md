# 02 — Dokumentasi Lengkap Business Logic Sistem KADAI

Dokumen ini merinci seluruh alur logika bisnis aktual pada codebase `kasir-pro/` mencakup cakupan minimum A hingga K serta seluruh modul operasional tambahan (L–U) yang terdapat dalam sistem.

---

## A. Authentication & Account Management

1. **Alur Registrasi (`POST /api/auth/register` vs `/register`)**:
   - Endpoint `POST /api/auth/register` (`src/app/api/auth/register/route.ts`) mengembalikan **HTTP 403** secara permanen (*"Registrasi mandiri telah dinonaktifkan. Hubungi administrator platform untuk membuat akun toko."*).
   - Halaman frontend `/register` (`src/app/(auth)/register/page.tsx`) menyajikan **Formulir Permohonan Demo** yang mengirim data ke `POST /api/demo-requests` dan mengarahkan prospek ke `/login?code=DEMO-XXXXXX` untuk mencoba sistem.
   - Pembuatan akun tenant produksi baru hanya dilakukan oleh `SUPER_ADMIN` melalui `/platform/owners` (`POST /api/platform/owners`), dan penambahan staf toko dilakukan oleh `ADMIN`/`MANAGER` melalui `/settings` (`POST /api/users`).
2. **Alur Login (`POST /api/auth/login` & `/api/auth/demo-login`)**:
   - **Login Reguler**: Menerima `email` (di-trim & lowercase) dan `password`. Jika akun tidak ditemukan, sistem tetap menjalankan `bcrypt.compare` terhadap hash dummy untuk mencegah *timing attack*. Menolak (`401`) bila user tidak ada/password salah, (`403`) bila `user.isActive === false`, dan (`403`) bila toko non-demo memiliki `StoreSubscription` terakhir berstatus `CANCELLED` atau `EXPIRED`.
   - **Login Demo**: `/api/auth/demo-login` menerima `accessCode` (`DEMO-XXXXXX`) dan `email` akun demo (dari 9 klaster demo). Memeriksa `DemoRequest` ada dan `status !== "REJECTED"`, lalu mencari `User` bertanda `isDemo: true` aktif sesuai email klaster, mengeluarkan cookie sesi, dan memperbarui `lastLoginAt`.
3. **Alur Logout (`POST /api/auth/logout` & `use-logout.ts`)**:
   - Client menghapus state keranjang `kadai-pos-active-cart` di `localStorage` dan memanggil `POST /api/auth/logout`.
   - Server menaikkan `user.updatedAt` di DB (`prisma.user.update`), mencatat `ActivityLog(USER_LOGOUT)`, dan menghapus cookie `session` (`maxAge: 0`). Karena token menyimpan `version = user.updatedAt`, token lama yang dicuri otomatis ditolak oleh `proxy.ts`.
4. **Verifikasi Akun & Password Reset**:
   - **Verifikasi Email/OTP Akun**: `NOT IMPLEMENTED`. Akun buatan admin/superadmin langsung aktif (`isActive: true`).
   - **Forgot Password / Self-Service Password Reset**: `NOT IMPLEMENTED`. Reset password hanya dapat dilakukan oleh `SUPER_ADMIN` (untuk akun owner di `/platform/owners`), oleh `ADMIN`/`MANAGER` (untuk staf di `/settings` via `PUT /api/users/[id]`), atau oleh user sendiri yang sudah login melalui `/profile` (`PUT /api/profile/password`).
5. **Session Management & Revalidasi Real-Time (`src/proxy.ts`)**:
   - Cookie `session` berbentuk `<base64urlPayload>.<hmacSha256Signature>` dengan `httpOnly: true`, `sameSite: "lax"`, `secure` saat production, `maxAge: 28800` detik (8 jam).
   - Pada setiap request API/halaman selain aset statis & rute publik, `proxy.ts` memverifikasi signature HMAC, memeriksa kedaluwarsa `exp`, lalu **memanggil DB** (`prisma.user.findUnique`) untuk memverifikasi `isActive === true`, `role` cocok, `updatedAt.toISOString() === payload.version`, `store.businessType` terbaru, serta status `StoreSubscription` terbaru (menolak `CANCELLED`/`EXPIRED` untuk tenant komersial).
6. **Account Activation & Suspension**:
   - Aktivasi/nonaktif staf individu via `isActive` di `PUT/DELETE /api/users/[id]`.
   - Aktivasi/nonaktif owner via `PUT /api/platform/owners/[id]`.
   - Suspensi level tenant (`SUSPEND_TENANT` di `/api/platform/subscriptions/[storeId]`) atomik men-set `StoreSubscription.status = "CANCELLED"` **dan** `User.updateMany({ where: { storeId, isDemo: false }, data: { isActive: false } })`.
7. **Pemilihan Bisnis, Pemilihan Outlet & Redirect Setelah Login**:
   - User selalu terikat 1 `storeId` di DB (tidak ada *business switcher* lintas-store bagi `ADMIN`).
   - Pemilihan outlet aktif ditentukan secara bertingkat: `sessionUser.outletId` (jika staf dikunci ke 1 cabang) → `body/query outletId` (bila milik `storeId` dan aktif) → `Outlet` dengan `isMain: true` dan `isActive: true` → `Outlet` aktif pertama (`resolveDefaultOutletId`).
   - Redirect setelah login memakai `getDefaultPathForRole(role)`:
     - `SUPER_ADMIN` → `/platform`
     - `CASHIER` → `/pos`
     - `KITCHEN` → `/kds`
     - `INVENTORY` → `/inventory`
     - `ACCOUNTANT` → `/finance`
     - `ADMIN`, `MANAGER` → `/dashboard`
   - Jika user mengakses halaman yang dilarang untuk perannya, `proxy.ts` mengalihkan ke default path perannya; jika halaman dilarang oleh `businessType`, `proxy.ts` mengalihkan ke `/dashboard?modul=tidak-tersedia` (atau default path + query). Untuk API, akses ditolak dengan JSON `401` atau `403`.

---

## B. SaaS Platform & Subscription

Ringkasan lengkap terdapat di [07_SAAS_SUBSCRIPTION_LOGIC.md](./07_SAAS_SUBSCRIPTION_LOGIC.md):
- **Pembuatan Tenant & Paket**: 4 paket resmi (`FREE`/Starter Rp 0, `STARTER`/Professional Rp 99rb/bln, `PRO_BUSINESS`/Business Pro Rp 249rb/bln, `ENTERPRISE`/Enterprise Rp 599rb/bln) dengan siklus `MONTHLY` (1 bln), `QUARTERLY` (3 bln, diskon 10% pada katalog default), dan `ANNUAL` (12 bln, diskon 20% pada katalog default).
- **Pembatasan Fitur & Kuota (`src/lib/plan-limits.ts`)**: `maxOutlets`, `maxUsers`, `maxProducts`, `maxSku` menghitung **hanya record `isActive: true`** dan non-demo; feature flags `kds`, `transferStock`, `centralKitchen` menegakkan akses per modul.
- **Trial & Lifecycle Langganan**: Tidak ada otomatisasi *self-serve free trial 14 hari* di backend meskipun salinan marketing `/referral` menyebut "14 hari"; status `TRIAL` hanya muncul sebagai label filter di `/platform/subscriptions` namun tidak ada dalam `enum SubscriptionStatus` Prisma (`ACTIVE`, `PAST_DUE`, `EXPIRED`, `CANCELLED`). Job cron `renewDueSubscriptions()` menandai tagihan jatuh tempo dalam 3 hari dan memindahkan langganan aktif yang sudah lewat jatuh tempo menjadi `PAST_DUE` — belum ada transisi otomatis `PAST_DUE -> EXPIRED` di cron (harus oleh Super Admin).

---

## C. Role & Permission

Detail matriks lengkap ada di [05_ROLE_PERMISSION_MATRIX.md](./05_ROLE_PERMISSION_MATRIX.md):
- 7 peran: `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`, `INVENTORY`, `ACCOUNTANT`.
- Isolasi tenant ditegakkan melalui `resolveTenantScope(sessionUser)` di `src/lib/tenant-scope.ts`: menolak `SUPER_ADMIN` (`403`) dan user tanpa `storeId` (`403`).
- `redactCosts()` di `src/lib/api-response.ts` rekursif menghapus seluruh field HPP/modal (`totalCost`, `costPrice`, `grossProfit`, `totalHpp`, `margin`, `pricingBatches.costPrice`) dari respons penjualan/batch jika role adalah `CASHIER` atau `KITCHEN`.

---

## D. Business & Outlet Management

- **Pembuatan & Konfigurasi Bisnis**: `Store` memiliki `name`, `businessType`, `tier`, kontak, alamat, konfigurasi pajak (`taxType`, `taxRate`, `taxInclusive`), `serviceChargeRate`, `enableRounding`, `maxCashierDiscountPercent`, `defaultMarkup`, `currency` (default `IDR`), serta metadata legalitas (`taxStatus`, `legalEntityType`, `legalName`, `npwp`, `nib`, `ownerNik`).
- **Pengaturan Cabang (`Outlet`)**: Setiap tenant dapat membuat banyak outlet (selama di bawah kuota `maxOutlets`) dengan kode unik, tipe (`RETAIL_BOOTH`, `FULL_SERVICE_STORE`, `CENTRAL_KITCHEN`, `CENTRAL_WAREHOUSE`), workflow dapur (`DIRECT_SERVE`, `KITCHEN_DISPATCH`, `HYBRID`), metode costing (`FIFO`, `FEFO`, `AVERAGE`), serta tarif pajak & service charge lokal per cabang.
- **Pengaturan yang Tidak Tersedia (`NOT IMPLEMENTED`)**: Tidak ada pengaturan **jam operasional buka/tutup per outlet** (`BotSettings` hanya memiliki `closingTimeLocal` global platform untuk cutoff ringkasan hari bisnis), tidak ada switcher **multi-mata uang** dinamis (`currency: "IDR"` hardcoded IDR di helper format), dan tidak ada konfigurasi **template header/footer struk kustom** selain nama toko + info kontak outlet.

---

## E. Product Management

- **Pembuatan & Kategori**: Produk dibuat dengan `name`, `sku`, `barcode` (opsional), `categoryId`, `unit`, `lowStockThreshold` (default 10), `description`, `productType` (`FINISHED_GOOD`, `RAW_MATERIAL`, `MANUFACTURED`, `SERVICE`), `station` (`KITCHEN`, `BAR`, `DESSERT`, `GENERAL`), dan `image` (`/uploads/products/...`).
- **Auto SKU Generator (`GET /api/products/generate-sku`)**: Mengambil 3 huruf kapital konsonan/alfanumerik dari nama kategori (atau nama produk, default `PRD`), lalu mencari nomor urut `PREFIX-001` dst. yang belum dipakai di `storeId` tersebut.
- **Harga Modal, Harga Jual & Varian**:
  - **Harga Tidak Disimpan di Model `Product`**: Seluruh harga modal (`costPrice`) dan harga jual (`sellingPrice`) hidup pada `ProductBatch`. Harga jual aktif di katalog adalah batch tersisa (`remainingQty > 0`) atau batch terbaru.
  - **Product Variants (`NOT IMPLEMENTED`)**: Tidak ada tabel/fitur varian produk (seperti Size S/M/L atau Level Pedas) atau daftar harga grosir/khusus per tier pelanggan di codebase. Harga berbeda per batch di POS hanya berlaku jika satu SKU direstock pada batch berbeda dengan harga jual berbeda.
  - **Satuan & Konversi Satuan**: Terdapat master `Unit` (bawaan platform `storeId: null` + satuan kustom tenant), namun **konversi satuan (`NOT IMPLEMENTED`)** — 1 produk hanya memiliki 1 string satuan jual/stok (`unit`). Penyesuaian nama satuan di `/units` otomatis memperbarui kolom `Product.unit` untuk seluruh produk tenant yang memakai satuan tersebut.
- **Produk Jasa & Produk Tanpa Inventory Tracking**:
  - Tipe `ProductType.SERVICE` didukung di skema dan validator, namun pada implementasi `POST /api/sales` saat ini, checkout **tetap mencari `ProductBatch` dengan `remainingQty > 0` atau batch harga** (tidak ada bypass flag `trackInventory: false` di `Product`), sehingga seeder jasa (Salon/Laundry) mengisi batch dengan stok `999` atau `99999` agar produk jasa bisa dijual di POS!
- **Produk Nonaktif, Penghapusan & Riwayat Transaksi**: `DELETE /api/products/[id]` melakukan *soft delete* (`isActive = false`) sehingga integritas histori `SaleItem` dan laporan lama tetap terjaga.
- **Import & Export**: Impor batch CSV (bukan Excel biner `.xlsx`) tersedia lewat `ProductImportDialog` -> `POST /api/products/import-batch` (maks 500 item, validasi kuota paket). **Ekspor daftar produk CSV (`NOT IMPLEMENTED`)** — tombol ekspor CSV hanya ada pada halaman `/sales`.

---

## F. Inventory & Stock Management

Dirinci lengkap di [09_INVENTORY_LOGIC.md](./09_INVENTORY_LOGIC.md):
- Stok hanya berasal dari `ProductBatch.remainingQty` yang dipisahkan per `outletId`.
- Penambahan stok melalui Restock (`POST /api/batches`), Stock Opname positif (`POST /api/inventory/adjustment` `quantityChange > 0`), Produksi Batch (`POST /api/products/[id]/produce`), Terima Transfer (`PUT /api/inventory/transfers` `RECEIVE`), Batal Transfer (`CANCEL`), dan Void Penjualan (`POST /api/sales/[id]/void`).
- Pengurangan stok melalui Checkout POS, Stock Opname/Kerusakan/Kehilangan/Kedaluwarsa (`quantityChange < 0`), Pembuatan Transfer (`IN_TRANSIT`), dan Pemakaian Bahan Baku pada Produksi BOM.
- Perlindungan stok negatif dan *race condition*: Transaksi `IsolationLevel.Serializable` + *atomic conditional decrement* (`updateMany` dengan `remainingQty: { gte: qty }`) + retry `withWriteConflictRetry` hingga 5 kali pada galat PostgreSQL `40001` (`P2034`).

---

## G. POS & Sales Transaction

Dirinci lengkap di [08_POS_TRANSACTION_LOGIC.md](./08_POS_TRANSACTION_LOGIC.md):
- End-to-end 16 langkah dari buka `/pos` hingga pembaruan laporan & dashboard.
- Fitur yang ada: `DINE_IN`, `TAKEAWAY`, `DELIVERY` (API saja), pemilihan meja, pelanggan, diskon manual + PIN supervisor, 5 metode pembayaran, void penuh, cetak ulang thermal/ESC-POS.
- Fitur yang **TIDAK ADA (`NOT IMPLEMENTED`)**: Hold & Resume Transaction (cart sementara hanya di `localStorage` satu sesi aktif), Split Payment (kombinasi 2 metode bayar dalam 1 nota), Partial Payment POS ritel (pembayaran sebagian hanya via Catering DP atau Laundry DP), serta Return parsial item (hanya mendukung Void seluruh invoice).

---

## H. Pricing, Discount, Tax & Financial Calculations

Dirinci lengkap rumus beserta simulasi angka pada [10_FINANCIAL_CALCULATIONS.md](./10_FINANCIAL_CALCULATIONS.md):
- Rumus urutan: `subtotal` -> `discountAmount` -> `netSubtotal` -> `serviceCharge` -> `taxableBase` -> `taxAmount` (Eksklusif vs Inklusif) -> `roundingAmount` (kelipatan Rp 100 terdekat bila `enableRounding`) -> `totalAmount`.
- Definisi kanonik: `netRevenue = totalAmount - taxAmount`; `grossProfit = netRevenue - totalCost`.

---

## I. Cashier & Shift Management

- **Opening Shift**: Kasir memilih/membuka shift melalui `ShiftDialog` (`POST /api/pos/shifts`) dengan `openingCash` (wajib `>= 0`). Menghasilkan nomor shift `Z-YYYYMMDD-###`.
- **Cash In / Cash Out Manual**: Tombol `"Kas & Modal"` di `/pos` (khusus `ADMIN`, `MANAGER`, `ACCOUNTANT`) memanggil `CashMovementDialog` yang mengirim ke `POST /api/finance` (`source: "MANUAL"`), **bukan** ke `CashShift` (sehingga tidak mengubah `expectedCash` laci shift).
- **Expected Cash & Discrepancy**: `expectedCash = openingCash + totalCashSales - totalCashRefunds`. Pembayaran non-tunai (QRIS, Transfer, E-Wallet, Tempo) ditampilkan di breakdown Z-Report namun **tidak masuk** hitungan expected uang fisik laci.
- **Closing Shift & Z-Report**: Memerlukan `actualCash`; `variance = actualCash - expectedCash`. Sistem mengunci shift (`CLOSED`), membekukan `reportJson`, dan mencatat `FinanceEntry(SHIFT_VARIANCE)` bila selisih `>= Rp 0.005`. Cetak ulang dicatat via `reprintCount`, dan void oleh Admin/Manager setelah shift tutup dicatat via `lateVoidCount`.

---

## J. Customer, Member & Loyalty

- Mendukung master `Customer` per tenant dengan pencarian di POS dan pengelolaan di `/customers`.
- `Customer.memberTier`: `BRONZE`, `SILVER`, `GOLD`, `PLATINUM`.
- Earn loyalty: `Math.floor(Number(totalAmount) / 10000)` poin per transaksi selesai; `visitCount += 1`; `totalSpent += totalAmount`. Saat void: seluruhnya dikurangi kembali (floor 0).
- Validasi kredit/bon (`TEMPO`): wajib menautkan pelanggan terdaftar (`customerId`) atau mengisi `customerName` minimal 3 karakter. **Tidak ada** batas limit kredit (*credit limit*), tanggal jatuh tempo piutang per nota tempo, maupun fitur penagihan/pembayaran cicilan `TEMPO` standar.

---

## K. Supplier & Purchasing

- Master `Supplier` per tenant (`/suppliers`) menyimpan nama, telepon, email, alamat, status aktif/nonaktif, dan hitungan `_count.batches`.
- **Restock Langsung (`/inventory/restock` -> `POST /api/batches`)**: Setiap batch pembelian dapat ditautkan ke `supplierId` (milik tenant) dan secara otomatis mencatat `FinanceEntry` (`RESTOCK`, arah `OUT`, nominal `quantity * costPrice`).
- **Purchasing Lifecycle (`NOT IMPLEMENTED`)**: Tidak ada modul Purchase Order (PO), Penerimaan Barang Parsial (GRN), Faktur Supplier, Pembayaran Hutang Supplier (AP), maupun Retur ke Supplier (pengurangan stok rusak hanya lewat Stock Adjustment).

---

## L. Verticals: Catering, Laundry, Tables/QR, KDS

- **Catering**: Booking dengan jadwal acara/kirim, DP & termin pembayaran (`CateringPayment`), transisi status hingga `COMPLETED` (syarat lunas), atau `CANCELLED`.
- **Laundry**: Work order dengan estimasi berat kg/item, rak penyimpanan, status 6 tahap, pelunasan saat pickup menjadi `COMPLETED`, serta pelacakan publik di `/lacak/[token]`.
- **Tables & KDS**: Denah meja dengan QR showcase menu (`/order/[token]`, checkout QR mandiri dinonaktifkan `403`), serta KDS 2-station (`KITCHEN`, `BAR`) + polling real-time dan tracking keterlambatan.

---

## M. Automation, Cron Jobs & Telegram AI Bot

- **`/api/cron/billing-referral`** (`POST` ber-header `x-cron-secret`): Menjalankan `renewDueSubscriptions()` (menerbitkan invoice perpanjangan <= 3 hari dan menandai langganan lewat jatuh tempo sebagai `PAST_DUE`) + `generatePayoutBatch()` (membuat `ReferralPayout` bulanan atas komisi belum dibayar).
- **`/api/cron/daily-summary`** (`POST` ber-header `x-cron-secret`) & **`src/bot/worker.ts`**: Mengirimkan ringkasan eksekutif harian ke chat Telegram berotorisasi setelah melewati `closingTimeLocal` hari bisnis, serta memproses antrean tanya-jawab AI berbasis OpenAI (`BotJob`).
- **Peringatan Sistem Otomatis Lainnya**: Notifikasi stok tipis (`<= lowStockThreshold`) & batch kedaluwarsa (`<= 30 hari` / `< 7 hari`) dihitung secara real-time saat halaman `/inventory` atau `/dashboard` dimuat — tidak ada *push notification*, email alert, atau WhatsApp cron otomatis untuk low-stock.
