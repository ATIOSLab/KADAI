# 11 — Dashboard KPI, Laporan Analisis & Rekap Keuangan/Pajak

Dokumen ini memetakan sumber data, definisi formula, zona waktu bisnis, serta aturan isolasi data untuk Dashboard (`/dashboard`), Reports (`/reports`), Buku Kas (`/finance`), dan Pajak SAK EMKM (`/finance/tax`).

---

## 1. Dashboard Eksekutif (`/dashboard`)

Didukung oleh dua endpoint terpisah: `GET /api/dashboard/summary` (`src/lib/dashboard.ts`) dan `GET /api/dashboard/overview` (`src/lib/reporting.ts`).

### 6 Kartu KPI Summary (`/api/dashboard/summary`)
Rentang "Hari Ini" menggunakan **`getBusinessDayWindow()`** (`src/lib/business-day.ts`): bukan 00:00 UTC atau 00:00 lokal semata, melainkan dimulai dari batas *closing cutoff* terakhir yang dikonfigurasi pada `BotSettings` (default: `22:00` zona `Asia/Jakarta`).
- Contoh: Jika jam closing `22:00` WIB dan sekarang pukul `14:00` WIB tgl 1 Des, jendela hari bisnis aktif adalah `30 Nov 22:00:00 WIB s.d. sekarang`. Jika sekarang pukul `23:00` WIB tgl 1 Des, jendela menjadi `1 Des 22:00:00 WIB s.d. sekarang`.

| KPI Kartu | Formula Aktual (`src/lib/dashboard.ts`) | Catatan Penting |
|---|---|---|
| **Penjualan Hari Ini (`todaySales`)** | $\sum \text{Sale.totalAmount}$ (`isVoided: false`, dalam jendela hari bisnis) | Mencakup omzet bruto kas masuk (termasuk pajak & service charge). Termasuk penjualan dengan `outletId: null` milik tenant. |
| **Total Transaksi (`todayTransactions`)** | `COUNT(Sale)` (`isVoided: false`, dalam jendela hari bisnis) | Dihitung per nota invoice yang tidak di-void. |
| **Laba Hari Ini (`todayProfit`)** | $\sum \text{calculateGrossProfit}(s)$ = $\sum (\text{totalAmount} - \text{taxAmount} - \text{totalCost})$ | Menggunakan formula kanonik KD-1/KD-4. |
| **Rata-rata Transaksi (`averageTransaction`)** | `todayTransactions > 0 ? todaySales / todayTransactions : 0` | Mengukur nilai keranjang rata-rata hari bisnis berjalan. |
| **Stok Menipis (`lowStockCount`)** | Jumlah produk aktif toko di mana $\sum \text{batch.remainingQty} \le \text{product.lowStockThreshold}$ | Dihitung langsung atas seluruh cabang milik tenant. |
| **Produk Aktif (`totalActiveProducts`)** | `COUNT(Product)` dengan `isActive: true` dan `storeId: scope.storeId` | Tidak termasuk produk yang sudah di-soft-delete. |

### 6 Widget Grafik Overview (`/api/dashboard/overview` -> `reporting.ts`)
Masing-masing grafik di `/dashboard` dapat disaring tanggalnya secara independen oleh pengguna:
1. **Trend Mingguan (`revenueTrend`)**: Harian (Senin–Minggu, dikunci zona waktu toko via `formatInTimeZone`) menampilkan `revenue` (bruto `totalAmount`) dan `profit` (kanonik).
2. **Distribusi Pembayaran (`paymentDistribution`)**: Total `totalAmount` per `paymentType` (`CASH`, `QRIS`, `BANK_TRANSFER`, `E_WALLET`, `TEMPO`).
3. **Top 10 Produk (`topProducts`)**: Urutan berdasarkan `SUM(SaleItem.quantity)` terbanyak beserta `revenue` (bruto item/net line).
4. **Penjualan per Kategori (`categorySales`)**: Akumulasi nilai penjualan dikelompokkan berdasarkan `Category.name`.
5. **HPP vs Revenue (`hppVsRevenue`)**: Perbandingan harian `hpp` (`totalCost`) vs `revenue` dalam minggu pilihan.
6. **Transaksi Per Jam (`hourlySales`)**: Sebaran jumlah transaksi per jam (00–23) dalam zona waktu bisnis toko (`getHourlySales`, sudah di-scope ke `storeId`).

---

## 2. Laporan Bisnis & Analisis (`/reports` -> `GET /api/reports`)

Halaman `/reports` memisahkan kontrol **Periode Laporan** (rentang bebas `startDate` s.d. `endDate`, default 30 hari terakhir) dan **Periode Mingguan** (`weekDate` Senin–Minggu), ditambah filter **Per Cabang (`outletId`)** atau **Konsolidasi Semua Cabang**.

### 7 KPI Laporan (`src/lib/reporting.ts`)
1. **Omzet (kas masuk) (`totalRevenue`)**: $\sum \text{totalAmount}$
2. **Pajak PB1/PPN (`taxCollected`)**: $\sum \text{taxAmount}$ *(Catatan label UI: pada `/reports/page.tsx:315` label statis masih tertulis `"Pajak PB1"` meskipun nilai aktualnya juga memuat PPN untuk toko ritel!)*
3. **Service Charge (`serviceChargeCollected`)**: $\sum \text{serviceCharge}$
4. **Omzet Neto (`netRevenue`)**: $\sum (\text{totalAmount} - \text{taxAmount})$
5. **Total HPP (`totalHpp`)**: $\sum \text{totalCost}$
6. **Laba Kotor (`totalProfit`)**: $\text{netRevenue} - \text{totalHpp}$
7. **Margin (`margin`)**: `netRevenue > 0 ? ((totalProfit / netRevenue) * 100).toFixed(1) : "0.0"`

Seluruh grafik pada `/reports` (KPI, tren mingguan, distribusi kategori, Top 5 Produk, metode bayar, dan per jam) dihitung memakai `isVoided: false`, konsisten aditif antar seri grafik dan KPI (`R-006`).

---

## 3. Buku Kas & Arus Kas (`/finance` -> `GET /api/finance`)

- **Model Akuntansi**: Buku Kas Tunggal (*Single-Entry Cash Ledger*) dalam `FinanceEntry` (`direction`: `IN` | `OUT`, `source`: `MANUAL` | `SALE` | `SALE_VOID` | `RESTOCK` | `SHIFT_VARIANCE`).
- **Metrik**:
  - `businessBalance`: Saldo keseluruhan toko sepanjang waktu ($\sum IN - \sum OUT$ di mana `archivedAt IS NULL`), **tidak terpengaruh filter tanggal**.
  - `totalIncome`, `totalExpense`, `netCashflow`: Dihitung sesuai filter rentang tanggal, arah, sumber, kategori, dan pencarian aktif.
  - Grafik `sourceBreakdown` dan `categoryBreakdown`: Dikelompokkan berdasarkan pasangan `(key, direction)`.
- **Pembatasan**: Entri manual (`source === "MANUAL"`) dapat ditambah/edit/arsipkan (`archivedAt = now`); entri otomatis sistem terkunci (*read-only*).

---

## 4. Rekap Pajak & Kepatuhan SAK EMKM (`/finance/tax` -> `GET /api/finance/tax-summary`)

Menampilkan rekap 12 bulan (Januari–Desember) untuk tahun pajak pilihan (`2000–2100`) dan filter cabang (`ALL` atau spesifik `outletId`):
- `transactionCount`: Jumlah transaksi valid (`isVoided: false`).
- `grossRevenue`: Peredaran Bruto / DPP = $\sum (\text{totalAmount} - \text{taxAmount})$.
- `taxCollected`: $\sum \text{taxAmount}$ (dilabeli dinamis `PB1` / `PPN` / `Pajak`, dan menampilkan catatan peringatan bila cabang-cabang punya profil tarif berbeda/`taxProfileMixed`).
- `serviceCharge`: $\sum \text{serviceCharge}$.
- `totalHPP`: $\sum \text{totalCost}$.
- `grossProfit`: $\text{grossRevenue} - \text{totalHPP}$.
- `pphFinal`: Estimasi PPh Final 0,5% PP 55/2022 atas kumulatif `grossRevenue` yang melebihi `Rp 500.000.000` dalam tahun tersebut.
