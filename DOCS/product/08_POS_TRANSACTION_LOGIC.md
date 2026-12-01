# 08 — POS & Sales Transaction Logic (End-to-End)

Dokumen ini merinci eksekusi transaksi penjualan pada `/pos` (`CheckoutDialog` + `useCart`) dan backend (`POST /api/sales`, `GET /api/sales/[id]`, `POST /api/sales/[id]/void`) langkah demi langkah.

---

## 1. Alur Transaksi Penjualan End-to-End (16 Langkah)

1. **Kasir Membuka Halaman `/pos` (`src/app/(pos)/pos/page.tsx`)**:
   - Memverifikasi sesi `POS_ROLES`; memuat daftar produk aktif toko via `GET /api/products?limit=100` dan status shift aktif kasir (`GET /api/pos/shifts`).
   - Status koneksi internet dipantau dari event `online`/`offline` browser (`navigator.onLine`). *Catatan: Tidak ada antrean transaksi offline (IndexedDB offline sync) — checkout tetap membutuhkan koneksi aktif ke server.*
   - Jika `FINANCE_ROLES` (`ADMIN`/`MANAGER`/`ACCOUNTANT`), tombol `"Kas & Modal"` tampil di header; `CASHIER` hanya melihat tombol Shift & Printer.
2. **Pemilihan Produk (`src/components/pos/product-search.tsx`)**:
   - Pencarian memfilter nama, SKU, atau barcode (debounce 300ms untuk ketikan; menekan `Enter` mem-bypass debounce untuk membaca scan barcode USB/Bluetooth seketika).
   - Jika 1 produk memiliki beberapa batch aktif dengan `sellingPrice` berbeda, kasir dapat memilih batch harga tertentu (`selectedBatchId`) atau mengikuti batch default/pertama yang tersedia.
3. **Penambahan Produk ke Keranjang (`src/hooks/use-cart.ts`)**:
   - Keranjang disimpan di Zustand store dengan persistensi `localStorage` (`kadai-pos-active-cart`). Saat logout (`use-logout.ts`), keranjang dibersihkan otomatis.
   - Setiap item menyimpan `lineId` unik (`productId` + `selectedBatchId`), `quantity`, `unitPrice`, `discountAmount` (default 0), `maxStock`, dan `pricingBatches`.
4. **Perubahan Kuantitas & Batas Keranjang (`src/components/pos/cart.tsx`, `cart-item.tsx`)**:
   - Kasir dapat mengubah kuantitas via tombol `-`/`+` atau ketik langsung. Kuantitas diklem antara `1` dan `maxStock`.
   - Saat item berkurang atau dihapus, diskon transaksi level keranjang (jika ada) di-reclamp agar tidak melebihi subtotal baru.
   - *(Catatan: Diskon per-item didukung oleh `useCart` dan `POST /api/sales`, namun `CartItem` UI tidak menyediakan input untuk mengisi diskon per-item.)*
5. **Validasi Harga & Stok Awal + Pratinjau Server (`POST /api/pos/pricing`)**:
   - Sebelum `CheckoutDialog` menampilkan angka final, dialog memanggil `POST /api/pos/pricing` (`src/lib/pricing-preview.ts`) untuk mendapatkan simulasi `serviceCharge`, `taxAmount`, `taxLabel`, `roundingAmount`, dan `totalAmount` berbasis tarif aktual cabang/toko dari database.
6. **Pemilihan Pelanggan (`CheckoutDialog`)**:
   - Kasir dapat membiarkan "Pelanggan Umum", mengetik `customerName` manual, atau memilih `customerId` dari daftar pelanggan aktif toko (`/api/customers`).
   - Jika memilih metode `TEMPO`, sistem mewajibkan `customerId` atau `customerName.trim().length >= 3`.
7. **Penerapan Diskon & Otorisasi Supervisor PIN (`src/lib/discount-policy.ts`)**:
   - Kasir dapat memberi diskon nominal (`Rp`) atau persentase (`%` terhadap subtotal) beserta alasan diskon wajib (`discountReason`).
   - Jika pengguna berstatus `CASHIER` dan `(totalItemDiscount + transactionDiscount) / subtotal * 100 > Store.maxCashierDiscountPercent` (default `10%`, dengan toleransi pembulatan `0.005`), UI memunculkan `SupervisorPinDialog` untuk verifikasi PIN `ADMIN`/`MANAGER` (`/api/auth/verify-pin`), lalu mengirim `supervisorPin` ke `POST /api/sales`.
8. **Perhitungan Pajak, Service Charge & Pembulatan**:
   - Mengikuti `resolvePricingRates(outlet, store)` (`src/lib/pricing-rates.ts`): tarif pajak & service charge milik `Outlet` menimpa `Store`; `taxInclusive` & `enableRounding` diambil dari `Store`. Detail rumus ada di [10_FINANCIAL_CALCULATIONS.md](./10_FINANCIAL_CALCULATIONS.md).
9. **Perhitungan Total Akhir & Validasi Otoritatif Server**:
   - Server **mengabaikan** `subtotal`, `unitPrice`, `taxAmount`, `totalAmount` dari klien dan menghitung ulang seluruh baris dari `ProductBatch` valid milik cabang (`pos-pricing.ts`) menggunakan `Prisma.Decimal`.
10. **Pemilihan Metode Pembayaran (`src/lib/payment-policy.ts`)**:
    - Tersedia 5 metode: `CASH`, `QRIS`, `BANK_TRANSFER`, `E_WALLET`, `TEMPO`.
    - `CASH`: `paidAmount >= totalAmount`, kembalian = `paidAmount - totalAmount`.
    - `QRIS` / `BANK_TRANSFER` / `E_WALLET`: `paidAmount` harus tidak dikirim atau `0`; jika `totalAmount >= Rp 250.000`, `paymentRef` (kode referensi/approval EDC/QRIS) wajib diisi.
    - `TEMPO`: Wajib pelanggan (`customerId` atau `customerName >= 3 char`).
11. **Proses Checkout & Anti-Duplikasi (`X-Idempotency-Key`)**:
    - `CheckoutDialog` membuat `idempotencyKey` (UUID) per percobaan checkout (tetap memakai kunci yang sama jika terjadi retry otomatis akibat jaringan/5xx).
    - Server mengecek `prisma.sale.findUnique({ where: { storeId_idempotencyKey: { storeId, idempotencyKey } } })`; jika sudah ada, langsung mengembalikan transaksi yang sudah jadi (`200`) tanpa mengurangi stok atau mencatat kas ulang.
12. **Penyimpanan Transaksi & Nomor Invoice**:
    - Di dalam `prisma.$transaction(..., { isolationLevel: "Serializable" })` + `withWriteConflictRetry()` (maks 5x pada `P2034`):
      - Memvalidasi kepemilikan `tableId` & `customerId` terhadap `scope.storeId` **sebelum** `tx.sale.create`.
      - Membentuk nomor invoice harian per zona waktu bisnis `INV-YYYYMMDD-XXXX` dengan `withUniqueNumberRetry()` (maks 5x pada `P2002`).
      - Menyimpan `Sale`, `SaleItem`, dan `grossProfit = calculateGrossProfit(totals, totalCost)`.
13. **Pengurangan Stok (Batch FIFO/FEFO/AVERAGE & Resep BOM)**:
    - Menentukan metode costing dari `outlet.costingMethod` (`FIFO`, `FEFO`, atau `AVERAGE`).
    - Memotong `ProductBatch.remainingQty` secara kondisional (`remainingQty >= qty`) dan membuat `SaleItemBatch`.
    - Jika `product.productType === "MANUFACTURED"` dan memiliki `recipesAsParent`, memotong pula batch bahan baku (+ `wastagePercent`) secara FIFO dan menjumlahkan biaya bahan baku sebagai `totalCost` item! *(Lihat temuan kritis di [17_BUSINESS_LOGIC_FINDINGS.md](./17_BUSINESS_LOGIC_FINDINGS.md) mengenai syarat batch produk jadi & risiko pemotongan ganda bila produk juga diproduksi via `/produce`).*
14. **Pencatatan Keuangan, Shift, Meja, KDS & CRM**:
    - Mengaitkan `shiftId` ke `CashShift` `OPEN` milik kasir di cabang tersebut (jika ada; jika kasir belum membuka shift, `shiftId` bernilai `null` dan checkout tetap diizinkan!).
    - Mengeset `RestaurantTable.isOccupied = true` jika `tableId` dipilih.
    - Mengirim tiket `KDSOrder` per stasiun (`KITCHEN`/`BAR`) jika `outlet.kitchenWorkflow !== "DIRECT_SERVE"`.
    - Menambah `visitCount`, `totalSpent`, dan `loyaltyPoints` (`Math.floor(totalAmount / 10000)`) pada `Customer`.
    - Membuat `FinanceEntry(SALE, IN, totalAmount)` pada kategori sistem `"Penjualan"`.
15. **Pembuatan Struk (Browser & Thermal ESC/POS)**:
    - `CheckoutDialog` memakai snapshot nilai server (`settledTotal`, `settledPaid`, `settledChange`, item `totalPrice`, `store.name`, `outlet.name`, `taxLabel`) — bebas dari kekosongan state pasca `clearCart()`.
    - Mendukung cetak browser (`ThermalReceipt` dengan `#thermal-receipt-print-area` + `@media print display: block !important`) maupun cetak biner langsung ke printer thermal **Web Bluetooth / WebUSB** (`thermalPrinter.printReceipt()`).
16. **Pembaruan Laporan & Dashboard**:
    - Karena Dashboard, Reports, Tax Summary, dan Buku Kas melakukan query langsung ke tabel `sales` dan `finance_entries`, angka omzet, HPP, pajak, laba kotor, dan saldo kas langsung terbarui seketika setelah transaksi commit.

---

## 2. Tabel Status Fitur Transaksi Tambahan

| Fitur Transaksi | Status Implementasi | Perilaku Aktual di Codebase |
|---|---|---|
| **Dine-In & Table Management** | `IMPLEMENTED` | Hanya muncul di POS bila bisnis memiliki modul `tables` (`FNB_CAFE`, `FNB_RESTAURANT`). Meja terpilih otomatis ditandai `isOccupied = true`. Tidak ada tombol gabung/pindah meja atau auto-free saat KDS `SERVED`. |
| **Takeaway** | `IMPLEMENTED` | Default untuk non-dine-in; tersedia untuk semua jenis usaha di `CheckoutDialog`. |
| **Delivery** | `PARTIALLY IMPLEMENTED` | Ada pada enum `OrderType` dan validator `sale.ts`, dipakai oleh form Catering (`/catering` mengirim `DELIVERY`), namun **tidak ada pilihan `DELIVERY` di `CheckoutDialog` kasir POS**. |
| **Hold & Resume Transaction** | `NOT IMPLEMENTED` | Tidak ada status `HOLD`/`DRAFT` pada `Sale` ataupun daftar keranjang tersimpan multipel di DB. Keranjang hanya tersimpan 1 aktif di `localStorage` browser kasir. |
| **Split Payment** | `NOT IMPLEMENTED` | `Sale` hanya memiliki 1 field `paymentType` dan 1 `paymentRef`. Tidak ada tabel `SalePayment` untuk penjualan reguler. |
| **Partial Payment (Cicilan)** | `PARTIALLY IMPLEMENTED` | Hanya didukung untuk vertikal **Catering** (`CateringPayment`) dan **Laundry** (`dpAmount` + `remainingAmount` saat pickup). POS Ritel biasa hanya mendukung lunas penuh atau `TEMPO` 100%. |
| **Credit Sales (`TEMPO` / Bon)** | `PARTIALLY IMPLEMENTED` | Kasir dapat mencatat `TEMPO` dengan syarat pelanggan `customerId` atau nama `>= 3` karakter, namun **tidak ada modul pelunasan piutang/aging tempo** untuk transaksi ritel (langsung masuk `FinanceEntry(SALE, IN)` penuh saat checkout). |
| **Void Transaction** | `IMPLEMENTED & VERIFIED` | Membatalkan 1 nota penuh atomik (`isVoided = true`), mengembalikan stok ke batch asal, membatalkan KDS, membalik loyalty, dan mencatat outflow kas untuk tunai. Struk ulang menampakkan banner `*** TRANSAKSI DIBATALKAN ***`. |
| **Late Void (Pasca Tutup Shift)** | `IMPLEMENTED & VERIFIED` | `CASHIER` diblokir; hanya `ADMIN`/`MANAGER` dengan alasan >= 5 char dapat void, menaikkan `CashShift.lateVoidCount` untuk audit Z-Report. |
| **Partial Return / Refund Item** | `NOT IMPLEMENTED` | Tidak ada fitur pengembalian sebagian item (*sales return*) atau pertukaran barang di luar void keseluruhan transaksi. |
| **Duplicate Transaction Prevention** | `IMPLEMENTED & VERIFIED` | Menggunakan `idempotencyKey` unik per `(storeId, idempotencyKey)` di DB + header `X-Idempotency-Key` pada `CheckoutDialog`. |
