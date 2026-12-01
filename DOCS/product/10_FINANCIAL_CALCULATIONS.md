# 10 — Financial Calculations, Formulas & Numeric Simulations

Seluruh rumus pada dokumen ini diverifikasi langsung dari `src/lib/pricing-rates.ts`, `src/lib/hpp.ts`, `src/lib/shift.ts`, `src/lib/reporting.ts`, `src/lib/dashboard.ts`, `src/lib/finance.ts`, `src/app/api/sales/route.ts`, `src/app/api/finance/tax-summary/route.ts`, dan `src/lib/referral-engine.ts`.

---

## 1. Rumus Perhitungan Harga, Diskon, Pajak & Total Transaksi POS

Urutan perhitungan dalam `calculateSaleTotals()` (`src/lib/pricing-rates.ts:69-125`) menggunakan `Prisma.Decimal` untuk menghindari *floating-point drift*:

1. **Line Item Subtotal & Diskon Item**:
   - `lineGross = unitPrice * quantity`
   - `lineDiscount = clamp(item.discountAmount, 0, lineGross)`
   - `item.totalPrice = lineGross - lineDiscount`
2. **Subtotal & Total Diskon Transaksi**:
   - `subtotal = Σ (unitPrice * quantity)` *(atau net item? Di `api/sales/route.ts`: `subtotal` = Σ(`unitPrice * quantity` - `itemDiscount`), lalu `discountAmount` = `transactionDiscount` + info `itemDiscount`? Cek detail aktual `api/sales`: di `pricing-preview.ts` & `sales/route.ts`, `grossSubtotal = Σ(unitPrice * qty)`, `totalItemDiscount = Σ(item.discountAmount)`, `transactionDiscount = min(rawTxDiscount, grossSubtotal - totalItemDiscount)`, sehingga `discountAmount` tersimpan di `Sale` adalah `totalDiscount = totalItemDiscount + transactionDiscount`, dan `subtotal` di `Sale` adalah `grossSubtotal`!)*
   - `netSubtotal = subtotal - discountAmount` *(wajib `>= 0`)*
3. **Service Charge**:
   $$\text{serviceCharge} = \begin{cases} \text{netSubtotal} \times \frac{\text{serviceChargeRate}}{100} & \text{jika } \text{serviceChargeRate} > 0 \\ 0 & \text{lainnya} \end{cases}$$
4. **Dasar Pengenaan Pajak (`taxableBase`)**:
   $$\text{taxableBase} = \text{netSubtotal} + \text{serviceCharge}$$
5. **Pajak (`taxAmount`) — Mode Eksklusif vs Inklusif**:
   - Jika `taxRate <= 0`: $\text{taxAmount} = 0$
   - Jika **Eksklusif (`taxInclusive = false`, default)**:
     $$\text{taxAmount} = \text{taxableBase} \times \frac{\text{taxRate}}{100}$$
   - Jika **Inklusif (`taxInclusive = true`)**:
     $$\text{taxAmount} = \text{taxableBase} \times \frac{\text{taxRate}}{100 + \text{taxRate}}$$
6. **Total Sebelum Pembulatan (`preRoundingTotal`)**:
   $$\text{preRoundingTotal} = \begin{cases} \text{taxableBase} & \text{jika } \text{taxInclusive} = \text{true} \\ \text{taxableBase} + \text{taxAmount} & \text{jika } \text{taxInclusive} = \text{false} \end{cases}$$
7. **Pembulatan (`enableRounding` = kelipatan Rp 100 terdekat)**:
   - Jika `enableRounding === true`:
     $$\text{totalAmount} = \text{Math.round}\left(\frac{\text{preRoundingTotal}}{100}\right) \times 100$$
     $$\text{roundingAmount} = \text{totalAmount} - \text{preRoundingTotal}$$
   - Jika `enableRounding === false`: `totalAmount = preRoundingTotal`, `roundingAmount = 0`.
8. **Pembayaran, Kembalian & Refund Void**:
   - Tunai (`CASH`): `paidAmount >= totalAmount`; `changeAmount = paidAmount - totalAmount`.
   - Non-tunai / `TEMPO`: `paidAmount = 0` (atau `null`), `changeAmount = 0`.
   - Void / Refund penuh: `refundAmount = sale.totalAmount` (mengembalikan stok penuh; `FinanceEntry(SALE_VOID, OUT, totalAmount)` hanya dicatat jika `paymentType === "CASH"`).

---

## 2. Rumus Metrik Pendapatan, HPP, Laba, Margin, Kas & Pajak

| Metrik | Rumus Aktual di Codebase | Sumber File |
|---|---|---|
| **Cost of Goods Sold (HPP / `totalCost`)** | **FIFO/FEFO**: $\sum(\text{qtyBatch} \times \text{costPrice})$<br>**AVERAGE**: $\text{qty} \times \frac{\sum(\text{remQty} \times \text{costPrice})}{\sum \text{remQty}}$<br>**MANUFACTURED (ber-resep)**: $\sum_{\text{bahan}}(\text{qtyBahanTerpotong} \times \text{costPriceBahan})$ | `src/lib/fifo.ts`, `src/app/api/sales/route.ts` |
| **Gross Sales (Omzet Kas Masuk)** | $\sum \text{Sale.totalAmount}$ (untuk `isVoided: false`) | `src/lib/reporting.ts`, `dashboard.ts` |
| **Net Sales / Net Revenue (Kanonik `KD-1`)** | `calculateNetRevenue`: $\text{totalAmount} - \text{taxAmount}$ | `src/lib/pricing-rates.ts:127-138` |
| **Gross Profit (Kanonik `KD-1`/`KD-4`)** | `calculateGrossProfit`: $(\text{totalAmount} - \text{taxAmount}) - \text{totalCost}$ | `src/lib/pricing-rates.ts:144-154` |
| **Gross Margin (%)** | $\frac{\text{totalGrossProfit}}{\text{totalNetRevenue}} \times 100$ (bila `netRevenue > 0`, dibulatkan 1 desimal di laporan/detail) | `src/lib/reporting.ts`, `sales/[id]/page.tsx` |
| **Average Transaction Value (ATV)** | $\frac{\text{todaySales}}{\text{todayTransactions}}$ (bila `todayTransactions > 0`) | `src/lib/dashboard.ts` |
| **Expected Cash Shift** | $\text{openingCash} + \text{totalCashSales} - \text{priorCashRefunds}$ | `src/lib/shift.ts:114` |
| **Cash Variance / Discrepancy** | $\text{closingCash} - \text{expectedCash}$ (`abs < 0.005` → `BALANCED`; `< 0` → `SHORT`; `> 0` → `OVER`) | `src/lib/shift.ts` |
| **Inventory Valuation** | $\sum_{\text{batches}}(\text{remainingQty} \times \text{costPrice})$ | `src/app/api/inventory/route.ts` |
| **Saldo Bisnis (`businessBalance`)** | $\sum \text{FinanceEntry(IN, archivedAt=null)} - \sum \text{FinanceEntry(OUT, archivedAt=null)}$ | `src/app/api/finance/route.ts` |
| **Estimasi PPh Final 0,5% (PP 55/2022)** | Kumulatif tahun berjalan `cumRevenue` = $\sum \text{netRevenue}$ tiap bulan; hanya porsi di atas `Rp 500.000.000` yang dikali `0.005` (dibulatkan per bulan `Math.round`) | `src/app/api/finance/tax-summary/route.ts:108-144` |
| **Komisi Mitra Referral** | `invoiceAmount * (commissionRate / 100)` (default 20%) | `src/lib/referral-engine.ts` |

---

## 3. Simulasi Angka Menggunakan Rumus Aktual Kode

### Simulasi 1 — Transaksi Restoran Eksklusif (Service Charge 5% + PB1 10% + Pembulatan Rp 100)
*Kasus nyata yang diverifikasi pula oleh test `canon-probe` pada `W1F_VERIFICATION.md`:*
- Produk: 1× Kopi Spesial (`unitPrice = Rp 12.000`, HPP batch `costPrice = Rp 2.000`), tanpa diskon (`discountAmount = 0`).
- Konfigurasi Cabang: `serviceChargeRate = 5%`, `taxType = PB1_10` (`taxRate = 10%`), `taxInclusive = false`, `enableRounding = true`.
- Langkah:
  1. `subtotal = 12.000`, `discountAmount = 0`, `netSubtotal = 12.000`
  2. `serviceCharge = 12.000 × 5% = 600`
  3. `taxableBase = 12.000 + 600 = 12.600`
  4. `taxAmount (PB1 10%) = 12.600 × 10% = 1.260`
  5. `preRoundingTotal = 12.600 + 1.260 = 13.860`
  6. Pembulatan ke kelipatan Rp 100 terdekat: `Math.round(13.860 / 100) × 100 = 13.900`, sehingga `roundingAmount = +40`
  7. **Grand Total (`totalAmount`) = `Rp 13.900`**
  8. Pelanggan bayar Tunai `paidAmount = Rp 20.000` → **`changeAmount = 20.000 - 13.900 = Rp 6.100`**
  9. **Net Revenue (DPP/Omzet Neto)** = `13.900 - 1.260 = Rp 12.640` *(termasuk service charge 600 & pembulatan +40!)*
  10. **Gross Profit** = `12.640 - 2.000 = Rp 10.640`
  11. **Gross Margin** = `10.640 / 12.640 × 100 = 84,18%` (`84.2%`)

### Simulasi 2 — Transaksi Ritel Tax-Inclusive (PPN 11% Sudah Termasuk Harga Jual)
- Produk: Baju/Barang Ritel `subtotal = Rp 111.000`, HPP FIFO `totalCost = Rp 60.000`, `discountAmount = 0`, `serviceChargeRate = 0%`, `taxRate = 11%`, `taxInclusive = true`, `enableRounding = false`.
- Langkah:
  1. `taxableBase = 111.000`
  2. `taxAmount = 111.000 × 11 / (100 + 11) = 11.000`
  3. `totalAmount = 111.000` (karena tax-inclusive)
  4. `netRevenue = 111.000 - 11.000 = Rp 100.000`
  5. `grossProfit = 100.000 - 60.000 = Rp 40.000` (`Margin = 40.0%`)

### Simulasi 3 — Potongan Stok Multi-Batch FIFO vs AVERAGE
Misal di Gudang Cabang A tersedia 2 batch Gula Pasir 1kg:
- Batch 1 (tgl 1 Nov): `remainingQty = 3`, `costPrice = Rp 14.000`
- Batch 2 (tgl 10 Nov): `remainingQty = 7`, `costPrice = Rp 16.000`
Pelanggan membeli **5 kg** (harga jual Rp 18.000/kg = Rp 90.000, non-pajak):
- Jika Outlet memakai **`FIFO`**: mengambil 3 dari Batch 1 + 2 dari Batch 2 → **`totalCost = (3 × 14.000) + (2 × 16.000) = 42.000 + 32.000 = Rp 74.000`**, `grossProfit = 90.000 - 74.000 = Rp 16.000`.
- Jika Outlet memakai **`AVERAGE`**:
  - Rata-rata tertimbang saat checkout = `(3×14.000 + 7×16.000) / (3 + 7) = 154.000 / 10 = Rp 15.400 / kg`.
  - Pengurangan fisik tetap 3 dari Batch 1 & 2 dari Batch 2, tetapi **`totalCost = 5 × 15.400 = Rp 77.000`**, `grossProfit = 90.000 - 77.000 = Rp 13.000`.

### Simulasi 4 — Shift Kasir & Discrepancy
- Modal awal laci (`openingCash`) = `Rp 300.000`
- Selama shift: Penjualan Tunai = `Rp 1.500.000`, Penjualan QRIS = `Rp 800.000`, Void Tunai selama shift = `Rp 100.000`.
- `expectedCash = 300.000 + 1.500.000 - 100.000 = Rp 1.700.000` *(QRIS Rp 800rb tidak masuk hitungan fisik laci)*.
- Kasir menghitung uang fisik laci (`closingCash`) = `Rp 1.685.000`.
- `variance = 1.685.000 - 1.700.000 = -Rp 15.000` → Status `SHORT`.
- Otomatis terbuat `FinanceEntry`: `direction = OUT`, `source = SHIFT_VARIANCE`, kategori `"Selisih Kas Kurang"`, `amount = 15.000`.

### Simulasi 5 — PPh Final 0,5% UMKM Kumulatif (`tax-summary`)
Misal dalam 1 tahun pajak toko memiliki omzet neto (`totalAmount - taxAmount`):
- Jan–Sep (9 bulan): total kumulatif `Rp 460.000.000` → seluruhnya di bawah `Rp 500.000.000` → **`pphFinal = Rp 0`** per bulan.
- Oktober: omzet neto bulan Okt = `Rp 70.000.000` → kumulatif menjadi `Rp 530.000.000`. Porsi kena pajak bulan Okt = `530.000.000 - 500.000.000 = Rp 30.000.000` → **`pphFinal Okt = Math.round(30.000.000 × 0,005) = Rp 150.000`**.
- November: omzet neto bulan Nov = `Rp 60.000.000` → karena kumulatif sudah > 500jt di Okt, seluruh Rp 60jt dikenakan pajak → **`pphFinal Nov = 60.000.000 × 0,005 = Rp 300.000`**.
*(Catatan: Aturan batas PTKP 500jt ini diterapkan pada kode tanpa mengecek apakah `Store.legalEntityType` berbentuk PT/CV atau Perorangan!)*
