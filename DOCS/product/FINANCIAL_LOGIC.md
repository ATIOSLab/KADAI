# KADAI — Financial, Inventory & Cash-Basis Accounting Logic

- **Tanggal Pembaruan:** 1 Desember 2026
- **Sumber Kode:** `src/lib/pricing-rates.ts`, `src/lib/fifo.ts`, `src/lib/reporting.ts`, `src/lib/hpp.ts`, `src/app/api/sales/route.ts`, `src/app/api/sales/[id]/void/route.ts`, `src/app/api/sales/[id]/catering-payment/route.ts`, `src/app/api/laundry/jobs/route.ts`, `src/app/api/batches/route.ts`.

---

## 1. Prinsip Pemisahan Keuangan KADAI
1. **Penjualan (Omzet) ≠ Kas Masuk:** Penjualan `TEMPO` (piutang) atau booking Katering ber-DP mengakui transaksi penjualan, tetapi **Buku Kas (`FinanceEntry`) hanya mencatat uang yang benar-benar diterima (*cash-basis*)**:
   - Pembayaran lunas (`CASH`, `QRIS`, `BANK_TRANSFER`, `E_WALLET`): catat `FinanceEntry(SALE, IN)` senilai `totalAmount`.
   - Penjualan `TEMPO` biasa & Laundry `TEMPO` (bayar saat ambil): **Rp 0** masuk Buku Kas saat checkout; untuk Laundry, kas masuk dicatat **tepat 1×** saat pelunasan pengambilan di `PATCH /api/laundry/jobs` (memperbaiki double-counting `FND-03`).
   - Booking Katering (`TEMPO` + DP): catat `FinanceEntry(SALE, IN)` saat checkout **hanya sebesar DP** (`cateringDeposit > 0`); tiap cicilan/pelunasan di `POST /api/sales/[id]/catering-payment` mencatat `FinanceEntry(SALE, IN)` secara atomik (memperbaiki asimetri `FND-04`).
2. **Pajak Transaksi ≠ Pendapatan Usaha:**
   - `calculateNetRevenue(sale) = totalAmount - taxAmount` (mengeluarkan PBJT/PPN baik pada mode eksklusif maupun inklusif; service charge & pembulatan tetap termasuk pendapatan jasa).
   - `calculateGrossProfit(sale, totalCost) = calculateNetRevenue(sale) - totalCost`.
   - Satu formula kanonik dipakai di checkout, KPI dashboard, grafik, laporan bisnis, dan rekap pajak (terverifikasi aditif di `tests/finance-profit-canon.test.ts`).
3. **Pembelian Stok (Restock) ≠ HPP Langsung:**
   - Restock (`POST /api/batches`) menambah aset persediaan (`ProductBatch`) dan mencatat arus kas keluar `FinanceEntry(RESTOCK, OUT)` saat dibeli tunai.
   - HPP (`totalCost`) baru diakui ketika barang benar-benar terjual di kasir (berdasarkan FIFO, FEFO, atau Weighted Average).
4. **Pengeluaran Fisik Stok vs Penilaian HPP:**
   - **FIFO / FEFO** mengatur urutan pengeluaran fisik batch (masuk pertama / kedaluwarsa terdekat).
   - **Weighted Average** mengatur penilaian biaya HPP rata-rata tertimbang secara matematis.
5. **Anti Double-Deduction BOM & Layanan Non-Stok:**
   - Produk `SERVICE` tidak membutuhkan stok fisik dan tidak memotong `ProductBatch` (`FND-11`).
   - Produk `MANUFACTURED` ber-resep: jika terdapat batch hasil produksi `/produce` (awalan `PROD-`), checkout hanya memotong batch jadi (bahan baku sudah dipotong saat produksi — nol double-deduction `FND-02`); jika tidak ada batch `PROD-` (*made-to-order*), checkout memotong bahan baku resep sesuai FIFO/FEFO/Average tanpa mensyaratkan stok barang jadi.
6. **Void & Shift Kasir:**
   - Void transaksi **tunai (`CASH`)** mencatat arus kas keluar `FinanceEntry(SALE_VOID, OUT)`; void non-tunai tidak menyentuh laci kas fisik.
   - Void mengembalikan alokasi batch stok (`restoreFIFODeductions`), membatalkan tiket KDS aktif, dan membalik statistik pelanggan secara atomik.
