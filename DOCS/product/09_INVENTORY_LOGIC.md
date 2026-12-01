# 09 — Inventory, Batch Costing & Stock Movement Logic

Dokumen ini menjelaskan arsitektur persediaan multi-batch dan multi-cabang KADAI berdasarkan `src/lib/fifo.ts`, `src/lib/hpp.ts`, `src/app/api/batches/route.ts`, `src/app/api/inventory/**`, `src/app/api/products/[id]/produce/route.ts`, serta `src/app/api/sales/**`.

---

## 1. Sumber Kebenaran Stok & Isolasi Antar-Outlet

- **Single Source of Truth**: Model `Product` **tidak** memiliki kolom `stock` atau `price`. Seluruh stok dan harga jual/modal hidup di tabel **`ProductBatch`** (`remainingQty`, `quantity`, `costPrice`, `sellingPrice`, `expiryDate`, `outletId`).
- Total stok produk dihitung secara agregat:
  $$\text{Total Stok(produk, cabang)} = \sum \text{ProductBatch.remainingQty} \quad (\text{di mana } \text{remainingQty} > 0)$$
- **Pemisahan Antar-Outlet**:
  - Setiap `ProductBatch` dapat terikat pada `outletId`. Pada endpoint POS (`POST /api/sales`), penjualan di Cabang A hanya melihat & memotong batch milik `outletId = Cabang A` (atau batch legacy dengan `outletId = null` pada toko single-outlet).
  - `GET /api/inventory` dan `GET /api/products` menjumlahkan `remainingQty` per produk sesuai filter `outletId` (atau total seluruh outlet milik `storeId` jika tanpa filter).

---

## 2. Siklus Perubahan Stok (Bertambah vs Berkurang)

| Arah | Kejadian Bisnis | Endpoint | Efek ke `ProductBatch` & Tabel Terkait |
|---|---|---|---|
| **(+)** | **Restock / Pembelian Batch Baru** | `POST /api/batches` | Membuat `ProductBatch` baru (`BCH-YYYYMMDD-###`) pada `outletId` & `supplierId` pilihan; `remainingQty = quantity`; otomatis membuat `FinanceEntry(RESTOCK, OUT, qty * costPrice)`. |
| **(+)** | **Impor Produk Awal (CSV)** | `POST /api/products/import-batch` | Jika `initialStock > 0` atau `price > 0`, membuat `ProductBatch` awal (`IMP-...`) pada cabang terpilih tanpa membuat `FinanceEntry`. |
| **(+)** | **Stock Adjustment Positif** | `POST /api/inventory/adjustment` (`quantityChange > 0`) | Di dalam tx `Serializable`, mencari batch terbaru di cabang tersebut untuk produk itu → menambah `remainingQty += delta` (dan menaikkan `quantity = max(quantity, newRemaining)`). Jika belum ada batch sama sekali, membuat batch `ADJ-...` dengan harga jual/modal 0 atau dari batch referensi. |
| **(+)** | **Eksekusi Produksi Batch (BOM)** | `POST /api/products/[id]/produce` | Setelah memotong bahan baku, membuat 1 `ProductBatch` baru (`PROD-<SKU>-YYYYMMDD-###`) untuk produk jadi pada `outletId` produksi dengan `costPrice = totalIngredientCost / qty` dan `sellingPrice` mewarisi batch terakhir `> 0`. |
| **(+)** | **Terima Transfer Cabang** | `PUT /api/inventory/transfers` (`action: "RECEIVE"`) | Mengklaim atomik `IN_TRANSIT -> RECEIVED`, lalu membuat `ProductBatch` baru (`TRF-<transferNumber>-#`) di `destinationOutletId` mewarisi `costPrice` rata-rata dan `sellingPrice` dari cabang asal. |
| **(+)** | **Pembatalan Transfer Cabang** | `PUT /api/inventory/transfers` (`action: "CANCEL"`) | Mengklaim atomik `IN_TRANSIT -> CANCELLED`, mengembalikan jumlah barang ke `ProductBatch` di `sourceOutletId` (atau membuat batch pemulihan jika perlu). |
| **(+)** | **Void Transaksi POS** | `POST /api/sales/[id]/void` | Mengembalikan `SaleItemBatch.quantity` kembali ke `ProductBatch.remainingQty` asal untuk barang jadi dan bahan baku resep yang ikut terpotong. |
| **(-)** | **Penjualan POS & Booking Catering** | `POST /api/sales` | Memotong `ProductBatch.remainingQty` secara FIFO/FEFO/AVERAGE dan mencatat alokasi di `SaleItemBatch`; jika item ber-resep `MANUFACTURED`, juga memotong batch bahan baku secara FIFO. |
| **(-)** | **Stock Adjustment Negatif** (`DAMAGED`, `LOST`, `EXPIRED`, `STOCK_OPNAME`, `OTHER`) | `POST /api/inventory/adjustment` (`quantityChange < 0`) | Memotong batch cabang secara FIFO (`purchaseDate asc, createdAt asc`); mencatat baris negatif di `StockAdjustment`. *(Catatan: Penyesuaian kerusakan/kehilangan **tidak otomatis membuat `FinanceEntry`** kerugian di buku kas.)* |
| **(-)** | **Kirim Transfer Antar-Cabang** | `POST /api/inventory/transfers` | Memotong batch cabang asal (`sourceOutletId`) secara FIFO **saat transfer dibuat** (`IN_TRANSIT`). |
| **(-)** | **Pemakaian Bahan Baku Produksi** | `POST /api/products/[id]/produce` | Memotong batch tiap bahan baku (`quantityNeeded * qty * (1 + wastagePercent/100)`) di cabang produksi secara FIFO. |

---

## 3. Metode Costing Persediaan (`FIFO`, `FEFO`, `AVERAGE`) & Sumber Harga

`Outlet.costingMethod` mendukung 3 mode pada `src/lib/fifo.ts`:

1. **`FIFO` (*First-In, First-Out*, Default)**:
   - Urutan pengambilan batch: `purchaseDate ASC, createdAt ASC`.
   - Jika kasir memilih `selectedBatchId` secara eksplisit (misal karena berbeda harga jual), batch tersebut diambil lebih dulu; kekurangannya tetap diambil dari batch FIFO berikutnya (bila selisih batch diizinkan).
   - `totalCost` pada `SaleItem` = jumlah eksak $\sum (\text{qtyBatch} \times \text{batch.costPrice})$.
2. **`FEFO` (*First-Expired, First-Out*)**:
   - Urutan pengambilan batch: batch yang memiliki `expiryDate` terawal didahulukan (`ORDER BY expiryDate ASC NULLS LAST, purchaseDate ASC, createdAt ASC`).
   - Batch tanpa `expiryDate` (`null`) diprioritaskan paling akhir. Sangat relevan untuk `PHARMACY`, makanan kemasan, dan bahan segar.
3. **`AVERAGE` (*Weighted Average*)**:
   - Urutan pengambilan fisik tetap FIFO untuk mengurangi `remainingQty`, **tetapi** `costPrice` per unit untuk perhitungan HPP (`totalCost`) diganti dengan rata-rata tertimbang seluruh batch tersisa produk di cabang tersebut saat transaksi:
     $$\text{Weighted Avg Cost} = \frac{\sum_{b \in \text{ActiveBatches}} (b.\text{remainingQty} \times b.\text{costPrice})}{\sum_{b \in \text{ActiveBatches}} b.\text{remainingQty}}$$

**Valuasi Persediaan (`GET /api/inventory`)**:
$$\text{Total Nilai Stok Produk} = \sum_{b} \left(b.\text{remainingQty} \times b.\text{costPrice}\right)$$
(Nilai persediaan selalu dihitung berdasarkan `costPrice` historis tiap batch aktif di gudang.)

---

## 4. Minimum Stock, Kedaluwarsa & Penanganan Stok Negatif / Konkurensi

- **Minimum Stock & Low-Stock Alert**:
  - Diatur per produk melalui `Product.lowStockThreshold` (default UI: `10`).
  - Status `isLowStock = (totalStock <= product.lowStockThreshold)`.
  - Ditampilkan sebagai kartu KPI `Low Stock`, badge merah di `/products` dan `/inventory`, serta metrik `lowStockCount` di `/dashboard`. Tidak ada notifikasi push/email otomatis.
- **Deteksi Kedaluwarsa (`GET /api/inventory`)**:
  - `criticalExpiringCount`: jumlah batch dengan `remainingQty > 0` dan `expiryDate < now + 7 hari`.
  - `warningExpiringCount`: jumlah batch dengan `remainingQty > 0` dan `expiryDate <= now + 30 hari`.
- **Pencegahan Stok Negatif & Transaksi Bersamaan (*Concurrency*)**:
  - Sistem **melarang keras stok negatif**: tidak ada pengaturan "allow negative stock".
  - Pengurangan stok selalu memakai *atomic conditional update*:
    `prisma.productBatch.updateMany({ where: { id: batch.id, remainingQty: { gte: qtyToDeduct } }, data: { remainingQty: { decrement: qtyToDeduct } } })`.
  - Apabila `result.count === 0` atau total tersedia `< qty`, transaksi melempar `InsufficientStockError` (HTTP `409 Conflict` + rollback seluruh transaksi).
  - Seluruh mutasi stok berjalan di `IsolationLevel.Serializable` dibungkus `withWriteConflictRetry()` (hingga 5 percobaan dengan jitter 30–400ms saat PostgreSQL melempar `40001` / `P2034`, lalu membalas `409 WRITE_CONFLICT` jika tetap gagal).

---

## 5. Catatan Penting: BOM Produksi (`produce`) vs Penjualan POS

Pada implementasi terkini:
- Halaman `POST /api/products/[id]/produce` memotong bahan baku (`recipesAsParent`) untuk menghasilkan batch produk jadi (`ProductBatch`).
- Di `POST /api/sales/route.ts:439-509`, ketika produk memiliki `productType === "MANUFACTURED"` dan `recipesAsParent.length > 0`, sistem tetap memotong batch produk jadi (untuk harga jual dan stok SKU) **sekaligus** memotong batch bahan baku lagi sebagai `totalCost`!
- **Implikasi Operasional**:
  - Untuk F&B *made-to-order* (mis. kopi diracik saat dipesan): isi stok dummy atau placeholder pada menu dengan jumlah besar dan **jangan** gunakan tombol `Eksekusi Produksi Batch (/produce)` agar bahan baku tidak terpotong dua kali.
  - Untuk barang yang diproduksi massal dulu di *Central Kitchen* lalu dijual: lihat temuan di [17_BUSINESS_LOGIC_FINDINGS.md](./17_BUSINESS_LOGIC_FINDINGS.md) dan keputusan PO di [18_PRODUCT_OWNER_DECISIONS.md](./18_PRODUCT_OWNER_DECISIONS.md).
