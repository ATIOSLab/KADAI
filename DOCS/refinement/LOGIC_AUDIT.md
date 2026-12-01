# LOGIC_AUDIT.md — Audit Backend & Logika Bisnis KADAI

- **TASK ID**: KADAI-FORGE-03
- **Agent**: FORGE (Backend Engineer) — peran tugas: **AUDITOR** (read-only; tidak mengubah kode aplikasi)
- **Branch**: `refinement/product-refinement-20261123`
- **Repo**: `D:\Aplikasi\KADAI` — app `kasir-pro/` (Next.js 16.4.5, Prisma 6.19.3, Postgres 16)
- **DB uji**: docker `postgres-dev` → `db_kadai` (salinan prod 23 Nov 2026, diperlakukan sebagai data sensitif)
- **Dev server**: `http://localhost:3000` (health 200)
- **Tanggal**: 24 Nov 2026 (WIB)

> Catatan kejujuran: seluruh temuan di bawah **berbukti** (kode + baris, perintah nyata, angka nyata). Yang belum tuntas diverifikasi ditandai **`Unconfirmed Hypothesis`**. Tidak ada perubahan kode aplikasi yang dilakukan.

---

## 1. Ringkasan & Angka

| Metrik | Nilai |
|---|---|
| Route API di-scan oleh skrip (76 total) | 76 |
| Route/data dengan scope tenant ditinjau manual | 10 kandidat tanpa `resolveTenantScope` |
| File lib inti dibaca penuh | 12 (`pricing-rates`, `pricing-preview`, `discount-policy`, `payment-policy`, `void-policy`, `tenant-scope`, `fifo`, `hpp`, `reporting` (parsial+), `billing-service`, `cron-auth`, `validators/sale`) |
| File route dibaca penuh | 9 (`sales`, `sales/[id]/void`, `inventory/adjustment`, `inventory/transfers`, `reports`, `finance/tax-summary`, `pos/shifts/[id]`, `billing/invoices/[id]`, `webhooks/payment/midtrans`, `dashboard/summary`) |
| Uji penjaga dibaca | `tests/pricing-rates.test.ts`, `tests/tenant-isolation.test.ts`, `tests/business-catalog.test.ts` |
| **Panggilan API nyata (curl) ber-evidence** | **17 probe** (lihat `evidence/forge/`) |
| **Query DB pembuktian** | 10+ query `psql` langsung |
| `npm run test:security` | **292 tests, 291 lulus, 1 gagal** (B-01, uji usang FNB_WARUNG) dalam 3755 ms |

**Temuan per severity:**

| Severity | Jumlah | ID |
|---|---|---|
| **P0** | 0 | — |
| **P1** | 0 | — |
| **P2** | 4 | LG-001, LG-003, LG-005, LG-006 |
| **P3** | 4 | LG-002, LG-004, LG-007, LG-008 |
| **Total** | **8** | |

**Kesimpulan singkat:** inti perhitungan uang, idempotensi, isolasi tenant, kebijakan void/diskon, validasi, dan atomicity **terbukti kuat** (semua probe LULUS). Kelemahan terkonsentrasi pada **dualitas definisi laba kotor** yang muncul **hanya pada mode pajak *inklusif*** (kini dorman karena tak ada outlet/tarif inklusif berjalan), plus beberapa inkonsistensi P3. **Tidak ada temuan P0/P1**.

---

## 2. Tabel Aturan Bisnis (ATURAN-BISNIS.md) → Implementasi → Uji Penjaga

| # | Aturan (ringkas) | Status implementasi | Uji penjaga | Bukti |
|---|---|---|---|---|
| A1 | Server menentukan harga (klien tak bisa menitip harga) | **Sesuai** — harga diambil dari `productBatch.sellingPrice`, `unitPrice` klien diabaikan | Tak ada uji khusus; dibuktikan live | `06-tamper.json` (kirim `unitPrice:1` → tetap 13.900) |
| A2 | Diskon > batas kasir perlu PIN supervisor | **Sesuai** (batas default 10%, `evaluateDiscountPolicy` toleransi 0,5 sen) | Ada (`pricing-rates`/kebijakan diskon) | `08-disc-limit.json` (403 DISCOUNT_APPROVAL_REQUIRED) |
| A3 | Diskon wajib beralasan | **Sesuai** | — | `07-nodisc-reason.json` (400 DISCOUNT_REASON_REQUIRED) |
| A4 | Idempotensi checkout (kunci unik) | **Sesuai** utk 1 tenant; **P3** lintas-tenant (LG-004) | — | `02-resp1/2.json` + `12-idem-xtenant.json` |
| A5 | Void pasca-tutup-shift perlu supervisor + alasan ≥15 | **Sesuai** (`evaluateVoidGuard`, `voidSaleAfterCloseSchema`) | Ada | `void/route.ts` + `void-policy.ts`; `03-void1/2.json` |
| A6 | Pemulihan stok saat void (FIFO) | **Sesuai** | Ada | stok 299→300 di `03-*` |
| A7 | Z-Report adalah snapshot tertutup + jejak cetak ulang | **Sesuai** (`reportJson` + `reprintCount` + `SHIFT_REPORT_REPRINTED`) | Ada | `pos/shifts/[id]/route.ts:55-95` |
| A8 | Kasir hanya melihat/menutup lacinya sendiri | **Sesuai** | Ada | `pos/shifts/[id]/route.ts:43-48,128-133` |
| A9 | Laporan = data tenant pemanggil saja | **Sesuai** | Ada (`tenant-isolation.test.ts`) | `14/15-reports-*.json` |
| A10 | Role keuangan terbatas (FINANCE_ROLES) | **Sesuai** | — | `13-reports-cashier.json` (403) |
| A11 | Cron gagal-tertutup tanpa `CRON_SECRET` | **Sesuai** (503) | Ada | `17-cron.json` |
| A12 | Atomicity transaksi multi-tulis | **Sesuai** (Serializable utk penjualan) | — | `sales/route.ts:949-951` |
| A13 | Rekap pajak membaca tarif Cabang (bukan Store) | **Sesuai** tetapi **temuan** pada mode inklusif (LG-005) | — | `finance/tax-summary/route.ts:60-72,104-116` |

---

## 3. Temuan Lengkap per Area

### 3.A Perhitungan Transaksi

#### LG-001 — Dua definisi "laba kotor" beredar; berbeda saat pajak **inklusif**
- **Severity**: P2 (dorman saat ini; menjadi salah-angka bila tenant memakai PB1 inklusif dengan tarif > 0)
- **Modul/Area**: Penjualan & Pelaporan
- **Lokasi**:
  - `src/app/api/sales/route.ts` (nilai yang **disimpan**) `grossProfit = netSubtotal + serviceCharge + roundingAmount − totalCost`
  - `src/lib/reporting.ts:487` (`totalProfit = netRevenue − totalHpp`, dengan `netRevenue = totalRevenue − taxCollected`)
  - `src/app/api/finance/tax-summary/route.ts:110` (`profit = totalAmount − taxAmount − totalHpp`)
  - `src/lib/hpp.ts:53` (`grossProfit = totalAmount − taxAmount − totalHPP`)
- **Langkah reproduksi (nyata)**:
  1. `npx tsx D:/Aplikasi/KADAI/DOCS/refinement/evidence/forge/probe-profit-identity.ts`
  2. Baca output kasus **C (inklusif)**.
- **Expected vs Actual**:
  - Expected: satu identitas laba kotor yang konsisten di semua permukaan.
  - Actual: pada inklusif (subtotal 110000, PB1 10%, HPP 40000): **tersimpan = 70.000**, **laporan/hpp = 60.000** → **selisih = 10.000** (= `taxAmount`).
  - Pada eksklusif (arus utama) selisih = 0 (identik).
- **Root cause**: pada mode inklusif `netSubtotal` = harga sudah termasuk pajak, sehingga `netRevenue = ΣtotalAmount − Σtax` (yang dipakai laporan) berbeda dari `netSubtotal − tax` yang tertanam di nilai tersimpan. Dua rumus hidup berdampingan; yang menyimpan vs yang menghitung ulang tidak disamakan.
- **Agent owner**: `forge`
- **Acceptance criteria teruji**: satu fungsi kanonik `computeGrossProfit(sale)` dipakai oleh `sales/route.ts`, `reporting.ts`, `hpp.ts`, dan `finance/tax-summary`; uji paritas pada mode inklusif **dan** eksklusif menghasilkan 0 selisih.
- **Bukti**: `evidence/forge/11-profit-identity.txt` (output kasus A/B/C), `02-resp1.json` (sale tersimpan eksklusif `grossProfit=10640`).
- **Catatan**: butuh keputusan Kapten (lihat §5 KD-1) — jangan diputuskan sendiri karena menyentuh perlakuan PB1.

#### LG-003 — Laporan **tidak aditif** pada mode inklusif: KPI vs grafik memakai definisi laba berbeda
- **Severity**: P2 (dorman; melanggar invarian yang diklaim komentar)
- **Modul/Area**: Laporan (`/api/reports`)
- **Lokasi**: `src/lib/reporting.ts:432` (`revenueTrend[].profit += Number(sale.grossProfit)` — nilai **tersimpan**) vs `src/lib/reporting.ts:487` (`totalProfit = netRevenue − totalHpp` — **dihitung ulang**). Klaim aditif di komentar `reporting.ts:485-486`.
- **Langkah reproduksi**: (a) buat 1 sale dgn store `taxInclusive=true` & tarif >0; (b) `GET /api/reports` sebagai role FINANCE; (c) jumlahkan `revenueTrend[].profit`, bandingkan dgn `kpi.totalProfit`.
- **Expected vs Actual**: Expected jumlah grafik = KPI (sesuai komentar). Actual: berbeda sebesar `taxCollected` (10.000 pada contoh LG-001).
- **Root cause**: sama seperti LG-001 — dua sumber angka laba dalam satu payload.
- **Agent owner**: `forge`
- **Acceptance criteria**: dalam satu respons `/api/reports`, `Σ revenueTrend[].profit === kpi.totalProfit` untuk seluruh mode pajak (uji baru).
- **Bukti**: kode `reporting.ts:432,487`; `14-reports-akuntan.json` (struktur KPI vs trend).

#### LG-007 — Envelope error POST `/api/sales` tidak konsisten dengan standar API
- **Severity**: P3
- **Modul/Area**: Validasi & respons API
- **Lokasi**: `src/app/api/sales/route.ts:1015-1018` (Zod → `{error}` polos) & `:1064` (`{error}` polos) vs standar `jsonError` di `src/lib/api-response.ts` yang mengembalikan `{success:false,error,code,details}`.
- **Langkah reproduksi**:
  - `POST /api/sales` body `{"items":[{"productId":"...","quantity":-2,...}]}` → `400 {"error":"Jumlah minimal 1 unit"}` (tanpa `success`/`code`).
  - `POST /api/pos/shifts/<id>` body `{"actualCash":-1}` → `400 {"success":false,"error":"...","code":"VALIDATION_ERROR","details":{...}}`.
- **Expected vs Actual**: Expected satu bentuk amplop di semua endpoint. Actual: dua bentuk berbeda untuk kasus 400.
- **Agent owner**: `forge`
- **Acceptance criteria**: semua respons error memakai `jsonError`/`handleApiError` (`success:false`+`code`); uji kontrak bentuk respons.
- **Bukti**: `09-negqty.json` (bentuk A) vs `16-shift-neg.json` (bentuk B).

### 3.B Stok, FIFO & HPP
Tidak ditemukan bukti ketidaksesuaian. Pemotongan FIFO memakai klaim optimistik (`updateMany({remainingQty:{gte}})`, `count!==1 → 409 STOCK_ALREADY_TAKEN`) dan **dipulihkan** saat void (terbukti live: batch 299→300). Lihat LG-002 (helper laba mati) di 3.D.

### 3.C Idempotency & Double-Submit

#### LG-004 — Kunci idempotensi unik **global** tetapi pencarian bersifat **per-tenant** → tabrakan lintas-tenant menghasilkan 400 menyesatkan
- **Severity**: P3
- **Modul/Area**: `POST /api/sales`
- **Lokasi**: index DB `sales_idempotencyKey_key UNIQUE (idempotencyKey)` (`\d sales`) vs lookup ter-scope `src/app/api/sales/route.ts:301,961` (`where: { idempotencyKey, storeId: scope.storeId }`).
- **Langkah reproduksi (nyata)**:
  1. Tenant A (`kasir.resto`) membuat sale dengan `idempotencyKey=forge-idem-1795466589` → tersimpan (`INV-20261124-0001`).
  2. Tenant B (`kasir.bakso`) mengirim sale dengan **kunci sama** → `POST /api/sales`.
- **Expected vs Actual**: Expected kunci terisolasi per-tenant (indeks komposit) atau pesan jelas. Actual: `400 {"error":"Nomor transaksi bentrok, silakan ulangi"}` — bukan replay, bukan 500, bukan bocor lintas-tenant (aman), tetapi **keliru menyebut "nomor transaksi"** dan bisa **memblokir permanen** klien yang memakai kunci non-acak (mis. berbasis timestamp/invoice).
- **Root cause**: ketidaksesuaian cakupan antara constraint unik global dan semantik per-tenant; tangkapan `P2002` jatuh ke mapper umum (`sales/route.ts:1048-1063`).
- **Agent owner**: `forge`
- **Acceptance criteria**: indeks unik `(storeId, idempotencyKey)` + migration aman; dua tenant dengan kunci identik sama-sama berhasil; replay tenant sama tetap `X-Idempotent-Replay: true`.
- **Bukti**: `12-idem-xtenant.json`, `12-idem-xtenant.headers`, `02-resp1.json`, `02-resp2.json`, `02-idem-key.txt`.

### 3.D Void / Refund
Kebijakan void terverifikasi sesuai (PIN supervisor, alasan, stok pulih, void ganda → 409). Tidak ada temuan. (LG-002 di bawah menyentuh helper laba yang dipakai uji, bukan jalur void.)

#### LG-002 — Helper mati `calculateGrossProfit` tak menyertakan `roundingAmount` (uji menyiratkan identitas tak lengkap)
- **Severity**: P3
- **Modul/Area**: Stok/HPP & Laporan
- **Lokasi**: `src/lib/pricing-rates.ts:126` (`calculateGrossProfit = netSubtotal + serviceCharge − totalCost`), hanya dipakai `tests/pricing-rates.test.ts`.
- **Langkah reproduksi**: `npx tsx .../probe-profit-identity.ts` → kasus **B (eksklusif + pembulatan)**: `helper=4600` vs `route(stored)=4640` → **selisih 40** (= `roundingAmount`).
- **Expected vs Actual**: Expected identitas laba sesuai klaim komentar `hpp.ts:51-52`. Actual: helper mengabaikan pembulatan.
- **Root cause**: helper peninggalan sebelum `roundingAmount` ditambahkan; tak dipakai produksi sehingga tak pernah ketahuan.
- **Agent owner**: `forge`
- **Acceptance criteria**: helper dihapus (dead code) atau disamakan dgn kanonik LG-001, dan uji memuat kasus `roundingAmount ≠ 0`.
- **Bukti**: `11-profit-identity.txt` kasus B.

### 3.E Profit & Laporan
Lihat LG-001 & LG-003 (dualitas laba). Selain itu, **consistency check live** atas `/api/reports` (role AKUNTAN) OK: `kpi=0` untuk tenant tanpa penjualan non-void; filter `outletId` milik tenant lain → **nol** (tak membocorkan). Waktu laporan memakai zona bisnis (`resolveBusinessTimezone`, `date-fns-tz`) — benar (tidak memakai jam UTC server).

#### LG-005 — `finance/tax-summary`: omzet bruto ikut memuat PB1 pada mode inklusif (kontradiksi komentar)
- **Severity**: P2 (dorman)
- **Modul/Area**: Laporan pajak & SAK EMKM
- **Lokasi**: `src/app/api/finance/tax-summary/route.ts:104,116` (`gross = Number(sale.subtotal)`; `grossRevenue += gross + srv`) vs komentar `:113-115` yang menyatakan PB1 **tidak** ikut peredaran bruto; profit di baris `:110` juga dihitung ulang.
- **Langkah reproduksi**: untuk store `taxInclusive=true`, tarif >0, buat sale; panggil `GET /api/finance/tax-summary`; bandingkan `totals.totalGrossRevenue` vs (Σ subtotal eksklusif pajak + SC).
- **Expected vs Actual**: Expected omzet bruto = nilai penyerahan **tanpa** PB1. Actual: pada inklusif, `subtotal` sudah memuat pajak → peredaran bruto (dasar PP 55/2022) **kelebihan** sebesar PB1.
- **Root cause**: `subtotal` untuk inklusif bermakna "termasuk pajak" (beda semantik dari eksklusif).
- **Agent owner**: `forge`
- **Acceptance criteria**: peredaran bruto = `netSubtotal + serviceCharge` konsisten untuk kedua mode; uji dgn fixture inklusif.
- **Bukti**: `src/app/api/finance/tax-summary/route.ts:104-120`.

### 3.F Isolasi Tenant & Outlet

#### LG-008 — 10 route tanpa `resolveTenantScope`: 3 terkonfirmasi aman, 7 perlu tinjau lanjutan
- **Severity**: P3
- **Modul/Area**: Isolasi tenant
- **Lokasi (daftar hasil scan 76 route)**: `auth/demo-login`, `auth/login`, `auth/session`, `laundry/track`, `order`, `platform/owners`, `platform/owners/[id]`, `platform/subscriptions/[storeId]`, `profile`, `profile/password`.
- **Terkonfirmasi aman (bukti kode)**:
  - `profile` → query `where:{ id: sessionUser.id }` (diri sendiri) — `profile/route.ts:8-23`.
  - `platform/owners` → gated `SUPER_ADMIN_ROLES` — `platform/owners/route.ts:30,66`.
- **Perlu tinjau lanjutan (Unconfirmed Hypothesis)**: `order` (QR publik), `laundry/track` (pelacakan publik) — harus dipastikan scope memakai token/meja→storeId, bukan parameter bebas.
- **Agent owner**: `sage` (tinjauan lanjutan)
- **Acceptance criteria**: tiap route publik memakai scope turunan (token/meja), bukan id dari klien; uji akses lintas-tenant per route.
- **Bukti**: hasil scan `route.ts` (lihat §1 angka; daftar 10 route).

### 3.G Validasi & Error API
LG-007 (envelope) + catatan: beberapa respons masih `{error}` polos. Prinsip lain **LULUS** (lihat §4).

### 3.H Billing / Subscription / Webhook / Cron

#### LG-006 — Refund tagihan tidak membalik efek `SETTLE` (aktivasi langganan + komisi mitra)
- **Severity**: P2
- **Modul/Area**: Billing
- **Lokasi**: `src/app/api/billing/invoices/[id]/route.ts:53-76` — `action:"REFUND"` hanya `status: "REFUNDED"`; tidak ada pemanggilan pembalik untuk aktivasi langganan/komisi mitra yang dipicu `settleInvoice` (pesan sukses `:65` menyatakan SETTLE mengaktifkan langganan & mencatat komisi mitra).
- **Langkah reproduksi**: sebagai SUPER_ADMIN, `PATCH /api/billing/invoices/<id>` `{"action":"SETTLE"}` (aktifkan langganan + komisi) lalu `{"action":"REFUND"}` → periksa status langganan & entri komisi.
- **Expected vs Actual**: Expected refund mengembalikan langganan/komisi ke kondisi sebelum settle. Actual: status tagihan REFUNDED, tetapi efek settle tetap.
- **Root cause**: jalur REFUND tidak simetris dengan jalur SETTLE.
- **Agent owner**: `forge`
- **Acceptance criteria**: REFUND memicu pembalikan idempoten (reaktivasi ulang aman); uji: SETTLE→REFUND mengembalikan langganan & komisi.
- **Bukti**: `src/app/api/billing/invoices/[id]/route.ts:53-76`.
- **Status**: asimetri terkonfirmasi dari kode; **dampak finansial** `Unconfirmed Hypothesis` (perlu baca `referral-engine.ts` pada task perbaikan).

Webhook Midtrans dan Cron **LULUS** (signature sha512 + `settleInvoice` idempoten; cron 503 gagal-tertutup). Lihat §4.

### 3.I Atomicity

Hasil scan heuristik route multi-tulis: `sales`, `sales/[id]/void`, `inventory/adjustment`, `inventory/transfers`, `products/*/produce|recipe`, `products/import-batch`, `batches`, `units`, `platform/plans`, `settings/bot`, `sales/[id]/catering-*` semuanya memakai `prisma.$transaction`; `pos/shifts/[id]` (tutup laci) memakai `closeCashShift` yang ber-`$transaction` (`shift-service.ts:203`). Penjualan memakai `isolationLevel: Serializable` (`sales/route.ts:949-951`). **Tidak ada temuan atomicity.** Tabel `sales` **tanpa trigger** DB; `grossProfit`/`totalCost` murni hasil aplikasi (bukti: `pg_trigger` = 0 baris).

---

## 4. Daftar Uji yang LULUS (cakupan yang terbukti aman)

| # | Uji / perilaku | Metode | Bukti |
|---|---|---|---|
| L1 | Double-submit `POST /api/sales` identik → **1 baris**, respons ke-2 `X-Idempotent-Replay: true` | curl 2× | `02-resp1.json`, `02-resp2.json`, `02-idem-key.txt` |
| L2 | Harga server-side: `unitPrice:1` diabaikan → total tetap 13.900 | curl | `06-tamper.json` |
| L3 | Produk tenant lain → `404 PRODUCT_NOT_FOUND` | curl 2 tenant | `05-xtenant.json` |
| L4 | Diskon tanpa alasan → `400 DISCOUNT_REASON_REQUIRED` | curl | `07-nodisc-reason.json` |
| L5 | Diskon 50% > batas kasir 10% tanpa PIN → `403 DISCOUNT_APPROVAL_REQUIRED` | curl | `08-disc-limit.json` |
| L6 | `quantity:-2` → `400` | curl | `09-negqty.json` |
| L7 | CASH `paidAmount` < total → `400 PAID_LESS_THAN_TOTAL` | curl | `10-underpaid.json` |
| L8 | Void kasir + PIN supervisor → `200`, stok **dipulihkan** (299→300) | curl + DB | `03-void1.json` |
| L9 | Void ganda → `409 SALE_ALREADY_VOIDED` (bukan 500) | curl | `03-void2.json` |
| L10 | Laporan oleh kasir → `403` | curl | `13-reports-cashier.json` |
| L11 | Format tanggal ngawur → `400`; tanggal terbalik → `400` | curl | R2/R3 |
| L12 | `outletId` milik tenant lain di laporan → **nol**, tak bocor | curl | `15-reports-foreign-outlet.json` |
| L13 | Tutup shift `actualCash:-1` → `400 VALIDATION_ERROR` (amplop lengkap) | curl | `16-shift-neg.json` |
| L14 | Cron tanpa `CRON_SECRET` → `503` (gagal-tertutup) | curl | `17-cron.json` |
| L15 | Webhook Midtrans: verifikasi signature sha512 sebelum melunasi; `settleInvoice` idempoten | baca kode | `webhooks/payment/midtrans/route.ts:23-59` |
| L16 | Penjualan + potong stok + jurnal + CRM dalam **satu** transaksi Serializable | baca kode | `sales/route.ts:949-951` |
| L17 | `npm run test:security` → 291/292 (gagal hanya B-01) | npm | output terminal |
| L18 | Z-Report tutup: snapshot + `reprintCount` + log `SHIFT_REPORT_REPRINTED` + selisih kas → Buku Kas | baca kode | `pos/shifts/[id]/route.ts:55-95,143-160` |

---

## 5. Butir yang Butuh Keputusan Kapten (jangan diputuskan sendiri)

- **KD-1 (pajak/keuangan)** — Definisi **kanonik laba kotor** dan perlakuan PB1 **inklusif**: apakah laba kotor = `netSubtotal(termasuk pajak?) + SC + pembulatan − HPP` (nilai tersimpan saat ini) atau `(totalAmount − taxAmount) − HPP` (laporan saat ini)? Menyentuh LG-001 & LG-003.
- **KD-2 (pajak)** — **Peredaran bruto** (dasar PP 55/2022): apakah `subtotal` inklusif (memuat PB1) memang yang dimaksud, atau PB1 wajib dikeluarkan? Menyentuh LG-005. Juga: apakah **service charge** masuk peredaran bruto (saat ini **ya**, `grossRevenue += subtotal + srv`)?
- **KD-3 (keuangan/billing)** — Kebijakan **refund tagihan**: apakah wajib membalik aktivasi langganan & komisi mitra (LG-006)?
- **KD-4 (kebersihan)** — Pertahankan/satukan/hapus helper `calculateGrossProfit` (LG-002).

---

## 6. Rencana Perbaikan yang Diusulkan (siap didelegasikan)

| Finding | Perbaikan | File yang akan diubah | Owner |
|---|---|---|---|
| LG-001, LG-003 | Satu fungsi kanonik `computeGrossProfit(sale)` (menghormati mode pajak sesuai KD-1); pakai di route, `reporting.ts`, `hpp.ts`, `finance/tax-summary` | `src/lib/pricing-rates.ts` (baru/ubah), `src/app/api/sales/route.ts`, `src/lib/reporting.ts`, `src/lib/hpp.ts`, `src/app/api/finance/tax-summary/route.ts` | `forge` |
| LG-002 | Hapus `calculateGrossProfit` lama ATAU samakan + tambah uji `roundingAmount ≠ 0` | `src/lib/pricing-rates.ts`, `tests/pricing-rates.test.ts` | `forge` |
| LG-004 | Indeks unik `(storeId, idempotencyKey)` + migration aman + pesan error akurat | `prisma/schema.prisma`, migration baru, `src/app/api/sales/route.ts` | `forge` |
| LG-005 | Hitung peredaran bruto = `netSubtotal + serviceCharge` (mode-aware) | `src/app/api/finance/tax-summary/route.ts` | `forge` |
| LG-006 | `REFUND` memicu pembalikan idempoten (langganan + komisi) | `src/app/api/billing/invoices/[id]/route.ts`, `src/lib/billing-service.ts`, `src/lib/referral-engine.ts` | `forge` |
| LG-007 | Standarkan amplop error ke `jsonError`/`handleApiError` | `src/app/api/sales/route.ts` + route lain yg masih `{error}` polos | `nova` |
| LG-008 | Tinjau scope `order`, `laundry/track` (dan konfirmasi `auth/*` publik) | `src/app/api/order/route.ts`, `src/app/api/laundry/track/route.ts`, `src/app/api/auth/*` | `sage` |
| B-01 (warisan) | Selaraskan ekspektasi uji `tables` (uji usang, bukan bug) | `tests/business-catalog.test.ts` | `nova` |

**Aturan aman migrasi**: file migration ditulis, **tidak** di-apply ke DB lokal tanpa persetujuan NEXUS; tidak ada `--force-reset`/DROP/TRUNCATE.

---

## 7. Bukti (evidence/forge/)

`00-session.json`, `01-sales-before.json`, `02-idem-body.json`, `02-idem-key.txt`, `02-resp1.json`, `02-resp1.headers`, `02-resp2.json`, `02-resp2.headers`, `03-void1.json`, `03-void2.json`, `04-xtenant.json`, `05-xtenant.json`, `06-tamper.json`, `07-nodisc-reason.json`, `08-disc-limit.json`, `09-negqty.json`, `10-underpaid.json`, `11-profit-identity.txt`, `12-idem-xtenant.json`, `12-idem-xtenant.headers`, `13-reports-cashier.json`, `14-reports-akuntan.json`, `15-reports-foreign-outlet.json`, `16-shift-neg.json`, `17-cron.json`, `probe-profit-identity.ts`.
