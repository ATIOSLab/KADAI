# 03 — Register Aturan Bisnis (Business Rules Register)

Seluruh aturan bisnis aktual yang ditegakkan dalam codebase KADAI didaftarkan dengan ID unik `BR-xxx` beserta mekanisme penegakannya (Frontend, Backend API, Middleware, atau Database Constraint).

---

## 1. Keamanan, Sesi, Otorisasi & Tenant Isolation

| ID | Aturan Bisnis | Penegak & Lokasi Kode |
|---|---|---|
| **BR-001** | Setiap permintaan API/halaman terproteksi harus memiliki cookie HMAC-SHA256 valid (TTL 8 jam) dan lolos revalidasi DB atas `isActive`, `role`, dan `updatedAt` (pencabutan instan saat logout/edit role/suspend). | Middleware `src/proxy.ts:106-149`, `src/lib/security.ts:127-191` |
| **BR-002** | Pendaftaran mandiri via `POST /api/auth/register` dinonaktifkan permanen (HTTP `403`); pembuatan tenant produksi dilakukan oleh `SUPER_ADMIN`. | `src/app/api/auth/register/route.ts:1-8` |
| **BR-003** | Operator platform (`SUPER_ADMIN`) dilarang keras mengakses endpoint operasional tenant mana pun (`resolveTenantScope` mengembalikan `403`). | `src/lib/tenant-scope.ts:24-30` |
| **BR-004** | User non-`SUPER_ADMIN` wajib terikat pada tepat satu `storeId` aktif; seluruh query baca/tulis master data dan transaksi difilter ketat oleh `scope.storeId`. | `src/lib/tenant-scope.ts:32-42` |
| **BR-005** | Tenant komersial non-demo dengan `StoreSubscription.status` terbaru `CANCELLED` atau `EXPIRED` ditolak login dan diblokir aksesnya di semua rute terproteksi (`403`). | `src/app/api/auth/login/route.ts:54-68`, `src/proxy.ts:152-182` |
| **BR-006** | `SUSPEND_TENANT` men-set status langganan `CANCELLED` sekaligus menonaktifkan **seluruh user non-demo** pada store tersebut dalam satu `$transaction`. | `src/app/api/platform/subscriptions/[storeId]/route.ts:107-127` |
| **BR-007** | Perubahan cookie-authenticated mutating API wajib lolos pengecekan CSRF (`Origin`/`Host`), kecuali API *server-to-server* (webhook, cron, telegram webhook, demo-requests POST, demo-login). | `src/proxy.ts:44-80`, `src/lib/security.ts:96-119` |
| **BR-008** | Verifikasi PIN Supervisor (6–8 digit) wajib berotorisasi `POS_ROLES` + `resolveTenantScope`, selalu fail-closed jika `storeId` kosong, mencocokkan hanya ke user `ADMIN`/`MANAGER` aktif milik `scope.storeId`, dan dibatasi rate limit IP + `(storeId, actorUserId)` (10x/10m, kunci 30m). | `src/lib/rbac/pin.ts:12-80`, `src/app/api/auth/verify-pin/route.ts` |
| **BR-009** | `ADMIN` aktif terakhir di sebuah toko tidak boleh dinonaktifkan atau diturunkan perannya; `MANAGER` tidak boleh membuat/mengubah akun `ADMIN`/`SUPER_ADMIN`. | `src/app/api/users/[id]/route.ts`, `src/app/api/users/route.ts` |
| **BR-010** | Login Demo dengan `accessCode` ditolak apabila `DemoRequest.status === "REJECTED"`, dan email hanya mencocokkan akun berflag `isDemo: true`. | `src/app/api/auth/demo-login/route.ts`, `src/app/api/auth/verify-demo-code/route.ts` |
| **BR-011** | Data HPP (`totalCost`, `costPrice`, `grossProfit`, `margin`, `pricingBatches.costPrice`) wajib disensor (`redactCosts`) pada respons API untuk peran `CASHIER` dan `KITCHEN`. | `src/lib/api-response.ts`, `src/app/api/{sales,products,batches}/**` |

---

## 2. Pembatasan Jenis Usaha & Paket Langganan SaaS

| ID | Aturan Bisnis | Penegak & Lokasi Kode |
|---|---|---|
| **BR-012** | Modul spesifik vertikal (`tables`, `kds`, `catering`, `laundry`) diblokir akses UI dan API-nya (`403` untuk API, redirect `?modul=tidak-tersedia` untuk halaman) jika tidak cocok dengan `Store.businessType`. | `src/lib/business-catalog.ts`, `src/proxy.ts:184-213`, `src/components/layout/navigation.ts` |
| **BR-013** | Pesanan Catering (`isCatering: true`) hanya boleh dibuat oleh toko dengan `businessType === "CATERING"` (`403`). | `src/app/api/sales/route.ts:728-735` |
| **BR-014** | Kuota paket (`maxOutlets`, `maxUsers`, `maxProducts`, `maxSku`) menghitung hanya record `isActive: true` non-demo; penambahan/impor yang melebihi batas ditolak `403` (`LIMIT_REACHED`). | `src/lib/plan-limits.ts:48-147`, `outlets`, `users`, `products`, `import-batch` |
| **BR-015** | Fitur KDS, Transfer Stok, dan Dapur Pusat (`CENTRAL_KITCHEN`) ditegakkan di backend oleh `checkFeatureAccess(storeId, feature)` sesuai `limits` paket langganan toko. | `src/lib/plan-limits.ts:149-168`, `kds`, `inventory/transfers`, `outlets` |
| **BR-016** | Paket `FREE` harganya wajib terkunci `Rp 0` di semua siklus (`MONTHLY`, `QUARTERLY`, `ANNUAL`) dan tidak bisa diubah oleh Super Admin. | `src/app/api/platform/plans/[id]/route.ts`, `src/app/(dashboard)/platform/plans/page.tsx:557` |
| **BR-017** | Pembatalan tagihan (`FAIL`) dan pembuatan niat bayar gateway hanya sah bagi `PaymentInvoice.status === "PENDING"`. | `src/lib/billing-service.ts`, `src/app/api/billing/invoices/[id]/route.ts` |
| **BR-018** | Pengembalian dana (`REFUND`) invoice harus mengklaim atomik status `SETTLED -> REFUNDED` (idempoten), memulihkan `Store.tier` & `StoreSubscription` ke snapshot pra-SETTLE, serta menulis kompensasi negatif pada `ReferralPayout` tanpa menghapus histori komisi asli. | `src/lib/billing-refund.ts`, `src/lib/billing-refund-plan.ts`, `src/lib/referral-engine.ts` |
| **BR-019** | Webhook Midtrans wajib lolos SHA-512 & status settlement valid; webhook Xendit wajib lolos UTF-8 safe `timingSafeEqual` token dan `paid_amount >= expectedAmount`. | `src/lib/payment/providers.ts`, `src/app/api/webhooks/payment/{midtrans,xendit}/route.ts` |

---

## 3. Master Data, Produk & Inventori

| ID | Aturan Bisnis | Penegak & Lokasi Kode |
|---|---|---|
| **BR-020** | Kode `SKU` dan `barcode` harus unik per `storeId`; berkas gambar produk lokal (`/uploads/products/...`) wajib berprefiks `${storeId}-` dan biner magic-byte JPEG/PNG/WebP maks 2 MB. | `prisma/schema.prisma`, `src/lib/product-image.ts`, `src/lib/validators/product.ts`, `src/app/api/products/**` |
| **BR-021** | Produk yang dihapus (`DELETE /api/products/[id]`) dinonaktifkan secara *soft delete* (`isActive: false`), tidak dihapus fisik dari DB. | `src/app/api/products/[id]/route.ts` |
| **BR-022** | Impor massal CSV dibatasi maksimal `500` produk per permintaan dan wajib lolos validasi kuota `maxProducts` + `maxSku` + format harga lokal Indonesia. | `src/app/api/products/import-batch/route.ts`, `src/components/pos/product-import-dialog.tsx` |
| **BR-023** | Resep BOM tidak boleh mengandung bahan baku yang menunjuk produk induknya sendiri (*self-loop*) atau kuantitas/wastage negatif. | `src/app/api/products/[id]/recipe/route.ts` |
| **BR-024** | Eksekusi produksi BOM (`produce`) memotong bahan baku secara FIFO pada cabang produksi, menolak `409` jika stok bahan kurang, dan mewarisi harga jual batch terakhir yang bernilai `> 0`. | `src/app/api/products/[id]/produce/route.ts` |
| **BR-025** | Stok fisik terikat ke `Outlet`; tenant dengan >1 cabang aktif wajib memilih `outletId` pada saat restock atau penyesuaian stok. | `src/app/api/{batches,inventory/adjustment}/route.ts`, `src/app/(dashboard)/inventory/adjustments/page.tsx` |
| **BR-026** | Seluruh pengurangan & penambahan stok (penjualan, produksi, adjustment +/-, transfer) dijalankan di dalam transaksi `IsolationLevel.Serializable` dengan *conditional update* (`remainingQty >= qty`) dan *retry* `P2034` untuk mencegah stok negatif akibat konkurensi. | `src/lib/fifo.ts`, `src/lib/write-conflict-retry.ts`, `src/app/api/sales/route.ts`, `inventory/**` |
| **BR-027** | Penyesuaian stok positif (`quantityChange > 0`) wajib menambah stok batch eksisting terbaru atau membuat batch `ADJ-...`, bukan sekadar mencatat log `StockAdjustment`. | `src/app/api/inventory/adjustment/route.ts` |
| **BR-028** | Transfer stok antar-cabang hanya diizinkan ke dan dari cabang aktif berbeda dalam toko yang sama; penerimaan (`RECEIVE`) dan pembatalan (`CANCEL`) wajib mengklaim atomik status `IN_TRANSIT`. | `src/app/api/inventory/transfers/route.ts` |
| **BR-029** | Cabang utama (`isMain: true`), cabang aktif terakhir, dan cabang dengan `CashShift` berstatus `OPEN` dilarang dinonaktifkan (`409`). | `src/lib/outlet-lifecycle.ts`, `src/app/api/outlets/route.ts` |
| **BR-030** | Satuan bawaan platform (`storeId: null`) tidak boleh diubah/dihapus tenant; satuan kustom yang masih dipakai produk tidak boleh dihapus; ubah nama satuan menyinkronkan semua `Product.unit` pemakainya. | `src/app/api/units/route.ts`, `src/app/(dashboard)/units/page.tsx` |

---

## 4. Transaksi POS, Kebijakan Diskon, Pembayaran, Void & Shift

| ID | Aturan Bisnis | Penegak & Lokasi Kode |
|---|---|---|
| **BR-031** | Server bersifat otoritatif penuh untuk harga jual batch (`pos-pricing.ts`), diskon, service charge, pajak, pembulatan Rp 100, dan total akhir; harga/subtotal dari browser selalu diabaikan. | `src/app/api/sales/route.ts`, `src/lib/pos-pricing.ts`, `src/lib/pricing-rates.ts` |
| **BR-032** | Penjualan POS dibatasi ke stok di 1 cabang (`scope outlet` kasir); jika `selectedBatchId` dipilih kasir, sistem memvalidasi batch tersebut milik produk & cabang yang sama. | `src/app/api/sales/route.ts`, `src/lib/fifo.ts` |
| **BR-033** | Jika total diskon (diskon item + diskon transaksi) pada transaksi yang diproses `CASHIER` melebihi `Store.maxCashierDiscountPercent` (default 10%, toleransi pembulatan `0.005`), transaksi wajib disertai `supervisorPin` valid dari `ADMIN`/`MANAGER` aktif toko tersebut. | `src/lib/discount-policy.ts:14-120` |
| **BR-034** | Setiap diskon manual (`discountAmount > 0`) wajib menyertakan alasan (`discountReason`). | `src/lib/discount-policy.ts`, `src/lib/validators/sale.ts` |
| **BR-035** | Penjualan metode `TEMPO` wajib menautkan `customerId` milik toko atau `customerName` >= 3 karakter. | `src/lib/payment-policy.ts:30-35` |
| **BR-036** | Pembayaran non-tunai (`BANK_TRANSFER`, `QRIS`, `E_WALLET`) bernilai `>= Rp 250.000` wajib menyertakan nomor referensi bukti bayar (`paymentRef`). | `src/lib/payment-policy.ts:37-47` |
| **BR-037** | `paidAmount` hanya sah untuk `CASH` (`>= totalAmount`); mengirim `paidAmount > 0` pada metode non-tunai ditolak `400 PAID_AMOUNT_NOT_CASH`. | `src/lib/payment-policy.ts:49-68` |
| **BR-038** | Idempotensi transaksi POS dijaga unik per `(storeId, idempotencyKey)`; pengulangan request dengan kunci sama mengembalikan nota lama tanpa memotong stok ulang. | `prisma/schema.prisma`, `src/app/api/sales/route.ts` |
| **BR-039** | Kepemilikan `tableId` dan `customerId` wajib diverifikasi milik `scope.storeId` **sebelum** baris `Sale` dibuat di DB. | `src/app/api/sales/route.ts` |
| **BR-040** | Tarif `taxType`/`taxRate` dan `serviceChargeRate` mengikuti setting `Outlet` (override terhadap `Store`); toko berstatus `NON_PKP` pada UI dilarang memilih PPN 11%/12%. | `src/lib/pricing-rates.ts:40-59`, `settings/page.tsx`, `outlets/page.tsx` |
| **BR-041** | Pembatalan transaksi (`POST /api/sales/[id]/void`) wajib atomik (`isVoided: false -> true`), oleh `CASHIER` wajib PIN supervisor, dan `CASHIER` dilarang membatalkan transaksi yang terikat pada `CashShift` berstatus `CLOSED` (hanya `ADMIN`/`MANAGER` dengan alasan jelas >= 5 char sebagai *koreksi susulan*). | `src/lib/void-policy.ts`, `src/app/api/sales/[id]/void/route.ts` |
| **BR-042** | Void transaksi mengembalikan stok ke batch asal, membatalkan tiket `KDSOrder` aktif, membalik poin/kunjungan `Customer`, namun `FinanceEntry(SALE_VOID, OUT)` **hanya dicatat bila metode pembayaran awal `CASH`**. | `src/app/api/sales/[id]/void/route.ts` |
| **BR-043** | 1 kasir hanya boleh memiliki maksimal 1 `CashShift` `OPEN` per cabang; penutupan shift membekukan `reportJson` Z-Report dengan nomor `Z-YYYYMMDD-###` dan otomatis memposting `FinanceEntry(SHIFT_VARIANCE)` jika ada selisih `>= Rp 0.005`. | `src/lib/shift.ts`, `src/lib/shift-service.ts`, `src/app/api/pos/shifts/**` |

---

## 5. Finansial, Pajak, Buku Kas & Vertikal

| ID | Aturan Bisnis | Penegak & Lokasi Kode |
|---|---|---|
| **BR-044** | Rumus kanonik **Omzet Neto** (`calculateNetRevenue`) adalah `totalAmount - taxAmount` (mengeluarkan PB1/PPN pada mode eksklusif maupun inklusif dan mempertahankan `serviceCharge` + `roundingAmount`), dan **Laba Kotor** (`calculateGrossProfit`) adalah `netRevenue - totalCost`. | `src/lib/pricing-rates.ts:127-154`, `src/app/api/sales`, `reporting.ts`, `hpp.ts`, `dashboard.ts`, `tax-summary` |
| **BR-045** | PPh Final UMKM 0,5% (PP 55/2022) pada `/api/finance/tax-summary` dihitung bulanan atas porsi Peredaran Bruto tahun berjalan yang melebihi ambang PTKP `Rp 500.000.000` (berbasis status kode saat ini tanpa cek `legalEntityType`). | `src/app/api/finance/tax-summary/route.ts:108-144` |
| **BR-046** | Kategori keuangan sistem (`SALE_INCOME`, `SALE_VOID_OUTFLOW`, `RESTOCK_EXPENSE`, `SHIFT_VARIANCE_SHORT`, `SHIFT_VARIANCE_OVER`) serta mutasi otomatis tidak boleh diubah atau diarsipkan secara manual. | `src/lib/finance.ts`, `src/app/api/finance/**` |
| **BR-047** | Pesanan Catering hanya boleh berpindah ke `COMPLETED` bila `cateringRemaining <= 0`; pembatalan hanya dari `BOOKED`, `CONFIRMED`, atau `IN_PRODUCTION`; cicilan tidak boleh melebihi sisa tagihan. | `src/lib/catering.ts`, `src/app/api/sales/[id]/catering-{status,payment}/route.ts` |
| **BR-048** | Pekerjaan Laundry (`LaundryJobOrder`) tidak boleh mundur tahap atau diubah setelah `COMPLETED`; transisi ke `COMPLETED` saat masih ada sisa tagihan (`remainingAmount > 0`) wajib menyertakan `paymentMethod` dan otomatis mencatat `FinanceEntry(SALE, IN)`. | `src/app/api/laundry/jobs/route.ts` |
| **BR-049** | Menu QR mandiri (`/order/[token]`) wajib terikat ke meja yang memiliki `outletId` non-null dan hanya berfungsi sebagai **katalog baca-saja** (`POST /api/order` mengembalikan `403`). | `src/app/api/order/route.ts`, `src/app/order/[token]/page.tsx` |
| **BR-050** | Pelanggan melakukan pelacakan publik laundry (`/api/laundry/track`) wajib memakai `trackingToken` acak 20 hex atau pasangan `jobCode` + 4 digit akhir `phone`, dengan rate limit 60 req/15 menit per IP. | `src/app/api/laundry/track/route.ts` |
