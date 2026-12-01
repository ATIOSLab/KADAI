# W1-F — VERIFIKASI INDEPENDEN NEXUS
**Tanggal:** 26 Nov 2026 · **Batch:** `deleg_d40f6c40` (2 task paralel, profile `forge`) · **Repo:** `D:\Aplikasi\KADAI\kasir-pro` · **Branch:** `refinement/product-refinement-20261123`
**Verifikator:** NEXUS (orkestrator) — memakai skrip & probe sendiri, tidak memakai skrip worker.
**Dasar keputusan:** `DECISIONS.md` KD-1, KD-2, KD-4 (uang), KD-P1, KD-P4, KD-P6 (otorisasi/kontrak).

---

## 1. Vonis ringkas

| Item | Judul | Vonis NEXUS |
|---|---|---|
| **R-005** | Dua definisi laba kotor | **SELESAI & TERVERIFIKASI** |
| **R-006** | Laporan tidak aditif (KPI vs grafik) | **SELESAI & TERVERIFIKASI** |
| **R-007** | `tax-summary` bruto memuat PB1 | **SELESAI & TERVERIFIKASI** |
| **R-060** | Helper `calculateGrossProfit` tanpa `roundingAmount` | **SELESAI & TERVERIFIKASI** |
| **R-002** | Filter outlet 403 senyap (KITCHEN/INVENTORY/ACCOUNTANT) | **SELESAI & TERVERIFIKASI** |
| **R-067** | Order tanpa meja → produk tanpa scope | **SELESAI & TERVERIFIKASI** |
| **R-004** | QR self-order dijanjikan tapi non-fungsional | **SELESAI & TERVERIFIKASI** (kontrak = katalog menu saja, KD-P1) |

**Gate terukur mandiri (NEXUS, 26 Nov 2026):** `npx tsc --noEmit` → **exit 0**; `npm run test:security` → **316 pass / 0 fail / exit 0** (299 baseline + 17 uji baru W1-F yang kini **di-wire ke gate**); probe HTTP hidup → **22 PASS / 0 FAIL, exit 0**.

---

## 2. Kebenaran uang (R-005/006/007/060, KD-1/KD-2/KD-4)

### 2.1 Helper kanonik — probe NEXUS sendiri (`evidence/nexus-verify/w1f/canon-probe.mts`, exit 0)
Memanggil modul produksi `src/lib/pricing-rates.ts` langsung:

| Kasus | `calculateNetRevenue` | `calculateGrossProfit` (HPP) | Harap |
|---|---|---|---|
| Eksklusif: sub 12.000 + svc 600 + round 40 + PB1 1.260 → total 13.900, HPP 2.000 | **12.640** | **10.640** | 12.640 / 10.640 ✔ |
| Inklusif PB1 10%: harga 110.000 memuat PB1 10.000, HPP 30.000 | **100.000** | **70.000** | 100.000 / 70.000 ✔ |
| Pembanding rumus lama (eksklusif) `netSubtotal+svc−HPP` | — | 10.600 | selisih **40 = pembulatan** ✔ sesuai R-060 |

Mode inklusif benar: `totalAmount − taxAmount` = 110.000 − 10.000 = 100.000 (PB1 terkandung dikeluarkan dari pendapatan) → definisi KD-1 tidak lagi bergantung pada `subtotal` yang ambigu.

### 2.2 Cross-check SQL mandiri vs API `finance/tax-summary` (tenant Resto, November 2026)
Filter yang saya replikasi: join `outlets.storeId` = tenant, `isVoided = false`, bulan Nov.

| Besaran | SQL NEXUS | API `tax-summary` Nov | Cocok |
|---|---|---|---|
| jumlah transaksi | 30 | 30 | ✔ |
| bruto (tanpa PB1) = Σ(total − tax) | **5.859.600** | **5.859.600** | ✔ |
| PB1 dipungut = Σ tax | 585.900 | 585.900 | ✔ |
| service charge | 279.000 | 279.000 | ✔ |
| HPP | 4.785.000 | 4.785.000 | ✔ |
| laba kotor = Σ(total − tax − HPP) | **1.074.600** | **1.074.600** | ✔ |
| baris DB yang `grossProfit` tersimpannya ≠ rumus kanonik | **0** | — | ✔ |

**Bukti R-007 (bruto tidak lagi memuat PB1):** rumus lama `Σ(subtotal) + Σ(serviceCharge)` = 5.859.000 → rumus kanonik **5.859.600**; selisih **600 = Σ roundingAmount** (30 dari 30 transaksi berpembulatan ≠ 0). Artinya bruto lama **bukan hanya** kelebihan PB1 pada mode inklusif — ia juga **kehilangan** komponen pembulatan pada mode eksklusif.
**Bukti R-006 (aditif):** KPI, seri grafik, dan Σ per-transaksi sama-sama 1.074.600 (Δ=0); jumlah baris DB yang menyimpang dari rumus kanonik = **0**.
**Catatan batas:** tidak ada baris `sales` bertarif PB1 **inklusif > 0** di DB dev (semua transaksi eksklusif), sehingga kasus inklusif dibuktikan lewat eksekusi modul produksi (§2.1), bukan lewat baris DB. Ini keterbatasan data, bukan asumsi rumus.

### 2.3 Kode
`calculateGrossProfit(sale|totals, cost)` di `src/lib/pricing-rates.ts` = `calculateNetRevenue(...) − cost`; `calculateNetRevenue` diekspor sebagai primitif kanonik. Pemakaian terverifikasi (grep): `src/app/api/sales/route.ts` (penyimpanan), `src/lib/hpp.ts`, `src/lib/reporting.ts` (`getProfitSummary` + KPI + seri grafik), `src/lib/dashboard.ts`, `src/app/api/finance/tax-summary/route.ts`. Tidak ada rumus laba/bruto duplikat tersisa di berkas-berkas itu. `src/lib/rbac.ts` **tidak** disentuh oleh task MONEY.

---

## 3. Otorisasi & kontrak API (R-002/067/004, KD-P4/P6/P1)

Probe HTTP hidup oleh NEXUS — server dev **saya hidupkan sendiri** (kedua worker benar melaporkan server mati; mereka dilarang menyalakan). Skrip: `evidence/nexus-verify/w1f/probe-w1f.sh`, log: `evidence/nexus-verify/w1f/probe-run.log`.

### 3.1 R-002 / KD-P4 — `GET /api/outlets`
| Peran | GET | POST (tulis) |
|---|---|---|
| anon | **401** ✔ | — |
| ADMIN (owner.resto) | 200 ✔ | 400 (gerbang lolos → validasi body) ✔ |
| MANAGER | 200 ✔ | 400 ✔ |
| CASHIER | **200** ✔ (sebelumnya 403 senyap) | 403 ✔ |
| KITCHEN (dapur.resto) | **200** ✔ | 403 ✔ |
| INVENTORY (gudang.resto) | **200** ✔ | — |
| ACCOUNTANT (akuntan.resto) | **200** ✔ | 403 ✔ |
| SUPER_ADMIN | **403** ✔ | — |

Kode: `rbac.ts` + `TENANT_READ_ROLES` (tanpa SUPER_ADMIN); `resolveTenantScope` dipertahankan → scope baca tetap per-toko.

### 3.2 R-067 / KD-P6 — `GET /api/order`
| Uji | Hasil |
|---|---|
| DB: produk aktif dengan `storeId` NULL | **40** (angka pra-fix yang dulu tersaji tanpa scope; backlog menulis 43 — angka benar = 40) |
| GET `/api/order?token=table-01` (meja tanpa cabang, 5/5 meja DB `outletId` NULL) | **400** + pesan menyebut "cabang" ✔ |
| GET `/api/order?token=tidak-ada` | 404 ✔ |
| GET `/api/order` tanpa token | 400 ✔ |
| **Kontrol positif** — `table-01` saya ikat sementara ke outlet `cmwt6tjo1003so45aldgpd7ls` | **200**, body memuat `table,store,categories,products,selfOrderEnabled` dengan **5 produk** scope outlet ✔ |
| Sesudah ikatan dikembalikan ke NULL | 400 lagi ✔ |

Kontrol positif ini membuktikan fix **fail-closed hanya pada data tidak valid**, bukan mematikan jalur sah — yang tidak diuji kedua worker.

### 3.3 R-004 / KD-P1 — self-order
`POST /api/order` → **403** (dengan `Origin` maupun tanpa `Origin`). Halaman `/order/[token]` bergerbang katalog-only; uji perilaku handler (`tests/order-scope.test.ts`) + bukti render worker (tanpa affordance pesan) → kontrak KD-P1 berdiri. Bonus: gate `GET` pasca-fix tidak merusak `GET /api/sales`, `/api/products`, `/api/categories`, `/api/finance/tax-summary` untuk ACCOUNTANT (semua **200**).

---

## 4. Gate mutu — koreksi klaim worker

| Klaim | Kenyataan terukur NEXUS |
|---|---|
| Task MONEY: `test:security` 299/0 exit 0 | **BENAR** (terukur ulang) |
| Task SCOPE: `test:security` 299 tests / **297 pass / 2 fail** / exit 1, "pre-existing" | **KELIRU sebagai gambaran akhir tree.** Kedua task berjalan paralel dan task MONEY sedang mengedit `tests/pos-integrity.test.ts` (uji rumus lama) saat SCOPE menjalankan suite → 2 kegagalan itu **artefak balapan**, bukan kondisi repo. Ukur ulang NEXUS pada tree final: **299 pass / 0 fail / exit 0**. Tidak ada pekerjaan perbaikan uji yang tersisa untuk `pos-integrity.test.ts`. |
| Uji baru tidak masuk gate | **BENAR & DIPERBAIKI NEXUS:** `package.json` `test:security` kini memuat `tests/finance-profit-canon.test.ts`, `tests/outlets-read-access.test.ts`, `tests/order-scope.test.ts` (backup `package.json.nexus-bak`). Tanpa ini, perlindungan regresi W1-F tidak akan pernah dieksekusi gate. |

---

## 5. Artefak verifikasi (milik NEXUS)
- `evidence/nexus-verify/w1f/probe-w1f.sh` — skrip probe independen (22 cek).
- `evidence/nexus-verify/w1f/probe-run.log` — **PASS=22 FAIL=0**.
- `evidence/nexus-verify/w1f/canon-probe.mts` — probe helper kanonik (eksklusif/inklusif), exit 0.
- `evidence/nexus-verify/w1f/02-outlets-kitchen.json`, `03-order-nulloutlet.body`, `04-post-order.body`, `05-tax-summary.json`, `06-order-legit.json`.

## 6. Risiko sisa (tidak menghalangi penutupan item di atas)
1. `sales` DB dev tidak punya transaksi PB1 inklusif tarif>0 → jalur inklusif hanya terbukti di level modul, bukan end-to-end HTTP. Seed data inklusif bila ingin bukti E2E.
2. `src/app/order/[token]/page.tsx` sendiri belum diuji render hidup (server sempat mati); yang ada = uji perilaku handler + bukti render worker.
3. Item lama berbasis regex masih rapuh terhadap refactor (catatan W1-D/W1-E tetap berlaku).
4. Uji baru kini masuk gate — perlu diingat gate bertambah 17 kasus; bila suite gagal di masa depan, cek dulu 3 berkas ini.
5. **Tidak ada commit/push** (tanpa perintah Kapten). Working tree memuat seluruh perubahan W1-B2…W1-F.
