# W1-G — VERIFIKASI INDEPENDEN NEXUS

**Tanggal:** 27 November 2026 · **Repo:** `D:\Aplikasi\KADAI\kasir-pro` · **Branch:** `refinement/product-refinement-20261123`
**Unit delegasi:** `deleg_e285ac9d` (2 task paralel) · **Metode:** NEXUS menjalankan sendiri — baca kode, psql atas DB dev, panggil ulang endpoint HTTP, kontrol negatif/positif di DB, jalankan gate penuh. Klaim worker **tidak** diterima apa adanya.

| Task | Profil | ID | Vonis NEXUS |
|---|---|---|---|
| R-008 refund membalik efek SETTLE | forge | `KADAI-W1G-REFUND` | **SELESAI & TERVERIFIKASI** |
| R-009 idempotensi penjualan per-tenant | sage | `KADAI-W1G-IDEM` | **SELESAI & TERVERIFIKASI** |

---

## 1. Gate mutu (NEXUS jalankan sendiri)

| Item | Angka | Vonis |
|---|---|---|
| `npx tsc --noEmit` | **exit 0** | LULUS |
| `npm run test:security` | **336 pass / 0 fail / 0 skipped / exit 0** | LULUS |
| Delta gate | 316 → **336** (= +13 `refund-reversal` +7 `idempotency-scope`) | tidak ada regresi |

**Akar masalah `tsc` yang dilaporkan kedua worker (exit 1/2) — NYATA, dan itu artefak milik NEXUS, bukan milik mereka.** Penye­bab tunggalnya: `evidence/nexus-verify/w1f/canon-probe.mts(1,59) TS5097` (impor `../../../src/lib/pricing-rates.ts`, ekstensi `.ts`, milik verifikasi W1-F saya). Perbaikan di sumbernya oleh NEXUS: `tsconfig.json` → `"exclude": ["node_modules", "evidence"]` (skrip probe di `evidence/` dijalankan via `tsx`, bukan bagian build/gate; sebelumnya ikut ter-type-check dan merusak gate untuk semua pekerja). Percobaan pertama saya — `allowImportingTsExtensions: true` — **dibatalkan**: ia justru memunculkan 9× `TS2578` (direktif `@ts-expect-error` di uji lama menjadi tak terpakai). Kedua worker benar melaporkan dan benar tidak menyentuh berkas itu.

**Koreksi proses penting:** `tests/refund-reversal.test.ts` dan `tests/idempotency-scope.test.ts` **belum ter-wire** ke `test:security` saat worker selesai (package.json di luar izin mereka). NEXUS memasang keduanya → angka 336 di atas sudah termasuk mereka. Tanpa ini, perlindungan regresi KD-3 dan R-009 tidak akan pernah dieksekusi gate. Uji perilaku `idempotency-scope` akan **skip diam-diam tanpa `DATABASE_URL`** (terbukti: run pertama saya → 4 skip); di dalam gate env tersedia sehingga **0 skipped** — dipastikan dari angka akhir.

---

## 2. R-008 — Refund membalik efek SETTLE (forge)

**Kode (review NEXUS, bukan klaim):** `src/lib/billing-refund.ts` (224 baris) + `src/lib/billing-refund-plan.ts` (136 baris, logika murni & teruji tanpa DB); `settleInvoice` kini mencatat snapshot pra-SETTLE (`details.reversal` = tier store + langganan) di activity log; `attributeInvoiceToReferral` diberi pasangan `reverseInvoiceReferral` (decrement lead berlantai 0 + **entri kompensasi** `amount = -commission`, `period = KOMPENSASI-<invoiceNumber>`, baris asli TIDAK dihapus).
Rute `PATCH /api/billing/invoices/[id]` action `REFUND` tidak lagi sekadar `update({status:'REFUNDED'})`; action `FAIL` tetap `FAILED`.

**Bukti DB nyata (psql NEXUS, `evidence/nexus-verify/w1g/verify-w1g.log`):**

| Fakta | Pra-SETTLE | Setelah SETTLE | Setelah REFUND (NEXUS ukur ulang) |
|---|---|---|---|
| `payment_invoices.status` (INV-202611-0001) | PENDING | SETTLED | **REFUNDED** |
| `stores.tier` (w1gstore…0001) | FREE | STARTER | **FREE** |
| `store_subscriptions` | tidak ada | ACTIVE s/d 2026-12-26 | **1 baris CANCELLED** (dijejak, tidak dihapus) |
| `referral_leads.commissionEarned` / `subscriptionAmount` | 0 / 0 | 19800 / 99000 | **0.00 / 0.00** |
| `payment_invoices.commissionEarned` (komisi asli) | — | 19800 | **19800 tetap ada** (jejak audit utuh) |
| `referral_payouts` (baris lawan) | — | tidak ada | **1 baris −19800** `period=KOMPENSASI-INV-202611-0001` |
| Activity log | — | `INVOICE_SETTLED` + `reversal:{storeTierBefore:FREE, subscriptionBefore:null}` | + `SUBSCRIPTION_UPDATED` `event=INVOICE_REFUNDED` (subscription & commission detail) |

**Kontrol HTTP NEXUS (independen dari probe worker, atas baris yang sudah ada — tanpa membuat fixture baru; sesi di-mint untuk `superadmin@kadai.asia`; nilai token/cookie = [REDACTED]):**

| Kontrol | Harapan | Hasil NEXUS |
|---|---|---|
| Refund **kedua** atas invoice yang sudah REFUNDED | idempoten, tanpa pembalikan kedua | **200**, `alreadyRefunded: true`, pesan "Tagihan ini sudah di-refund sebelumnya"; `referral_payouts` tetap **1 baris**, tier tetap FREE, lead tetap 0 — **dibandingkan sebelum & sesudah: identik** |
| Refund invoice **PENDING** (INV-202611-0002) | fail-aman | **409** `INVOICE_NOT_SETTLED`; status invoice tetap **PENDING**, tidak ada langganan/payout baru, tidak ada angka negatif |
| Refund **tanpa sesi** | 401 | **401** |
| Refund oleh **owner tenant** (bukan SUPER_ADMIN) | 403 | **403** |
| Tenant demo (Resto/Apotek/Grosir) tersentuh? | tidak | **0 invoice / 0 langganan** untuk ketiga tenant demo |

**Idempotensi di level kode (bukan hanya hasil):** klaim atomik `updateMany({ where: { id, status: "SETTLED" } })` di dalam transaksi; `count !== 1` → keluar sebagai `alreadyRefunded` (aman terhadap dua pemanggil berbarengan). Jalur "sudah REFUNDED" diputus lebih awal.

**Risiko sisa R-008 (jujur, milik produk — bukan kegagalan task):**
1. **Pemulihan `stores.tier` bergantung snapshot.** Invoice yang di-SETTLE *sebelum* perubahan ini (tanpa `details.reversal`) akan membalik langganan/periode lewat jaring pengaman deterministik, tetapi **tier store tidak dipulihkan** (fallback tier belum ada). Di DB dev hari ini tidak ada invoice legacy seperti itu → dampak nol, tapi jalur ini belum terbukti E2E.
2. **`ReferralLead.status` sengaja tetap `SUBSCRIBED`** dan `linkedStoreId` tetap terisi setelah refund — hanya angka uang yang dikoreksi, demi jejak audit. Bila KD menghendaki status ikut mundur, perlu reverter terpisah.
3. Fallback `rollback-period` (kurangi 1 siklus) bisa salah koreksi bila langganan yang sama kemudian diperpanjang tagihan LAIN. Butuh snapshot untuk kasus itu.
4. Refund tidak menjalankan apa pun terhadap **pembayaran/provider** (uang keluar) — murni pembalikan pembukuan internal. Di luar cakupan KD-3.

---

## 3. R-009 — Idempotency key per-tenant (sage)

**Kode & migrasi (review NEXUS):** `schema.prisma` model `Sale` → `@@unique([storeId, idempotencyKey], map: "sales_storeId_idempotencyKey_key")`; migrasi baru `prisma/migrations/20261126130000_sales_idempotency_per_tenant/migration.sql` = `DROP INDEX IF EXISTS "sales_idempotencyKey_key"` + `CREATE UNIQUE INDEX IF NOT EXISTS "sales_storeId_idempotencyKey_key" ON "sales"("storeId","idempotencyKey")`; cabang 409 `IDEMPOTENCY_KEY_CONFLICT` berpesan jujur ("sudah dipakai pada toko ini") menggantikan 400 "Nomor transaksi bentrok" yang menyesatkan.

**Bukti DB NEXUS (bukan `\d` worker):**
- `sales_idempotencyKey_key` (global) **HILANG**; `sales_storeId_idempotencyKey_key` (komposit, UNIQUE) **ADA**; migrasi tercatat di `_prisma_migrations`.
- **Koeksistensi lintas-tenant nyata:** kunci `W1G-XT-20261126231536` dipakai oleh **2 baris di 2 toko berbeda** — mustahil di bawah indeks global lama.
- **Kontrol negatif** (transaksi, di-ROLLBACK): toko SAMA + kunci SAMA, `invoiceNumber` dibedakan agar tidak tertutup indeks lain → **`ERROR: duplicate key value violates unique constraint "sales_storeId_idempotencyKey_key"`**. Indeks benar-benar menegakkan aturan, bukan sekadar ada.
- **Kontrol positif a** toko BERBEDA + kunci SAMA → `INSERT 0 1` (diterima). **Kontrol positif b** toko SAMA + kunci BERBEDA → `INSERT 0 1` (diterima).
- Tidak ada state liar akibat pembalikan: 0 lead negatif; satu-satunya payout negatif = 1 baris kompensasi yang memang dikehendaki.

**Interpretasi `storeId` NULL:** Postgres memperlakukan tiap NULL berbeda → baris legacy berkunci sama di dalam satu "toko NULL" bisa berdampingan. Aman: tiap jalur checkout selalu menegakkan `storeId` (`resolveTenantScope` menolak ADMIN tanpa storeId); didokumentasikan di uji.

**Migrasi dari nol:** `npx prisma migrate dev` **tidak bisa** dipakai karena **drift pra-ada** di DB dev (tabel backup `*_bak_purge20261122` + 3 migrasi teraplikasi yang foldernya tak ada: `20260704194009`, `20260705053000_add_bot_support`, `20260705070000_add_bot_secret_storage`) — Prisma hanya menawarkan `migrate reset` (terlarang). Jalur setara yang dipakai sage: `migration.sql` manual → `prisma migrate deploy` ke DB dev → verifikasi "dari nol" di database terpisah bersih (33 migrasi OK, `\d sales` benar, DB verify lalu di-drop). **NEXUS menerima jalur ini** — tetapi **drift DB dev itu utang teknis terpisah yang belum diselesaikan** (lihat risiko sisa).

**Risiko sisa R-009:** (1) drift DB dev (3 migrasi hilang dari repo + tabel `_bak`) tetap ada → `migrate dev` akan tetap gagal sampai dibersihkan/dibaseline; perlu item tersendiri agar CI/DB baru tidak menabrak. (2) cabang 409 kini praktis tak terjangkau (defensif) — tidak berbahaya, tapi uji statis atas keberadaannya saja tidak membuktikan perilaku. (3) `tests/sale-idempotency-durable.test.ts` diubah worker untuk menyesuaikan ekspektasi indeks — sah dan memang wajib agar gate tidak turun; NEXUS sudah membaca diff-nya.

---

## 4. Delapan kontrol kualitas NEXUS atas hasil unit ini

1. **Kode dibaca, bukan laporan dipercaya** — refund, plan, route, referral-engine, sales route, migrasi.
2. **Angka DB diukur ulang dari nol** oleh NEXUS (`verify-w1g.log`), bukan mengutip worker.
3. **Endpoint dipanggil ulang** untuk idempotensi & fail-aman, plus dua kontrol otorisasi yang tidak diuji worker (401 anon, 403 owner tenant).
4. **Kontrol negatif/positif berpasangan** di DB untuk indeks komposit (dua arah, semua `ROLLBACK` — tidak meninggalkan data).
5. **Gate dijalankan penuh** oleh NEXUS, dengan uji baru **di-wire** dulu.
6. **Artefak faktor-faktor penghalang gate diselesaikan di akarnya** (tsconfig), bukan diabaikan sebagai "pre-existing".
7. **Klaim worker diverifikasi satu per satu** — semuanya konsisten, tidak ada klaim palsu ditemukan.
8. **Risiko sisa ditulis apa adanya**, termasuk batas yang belum bisa dibuktikan di dev.

**Tidak ada temuan baru (R-xxx) dari W1-G.** Gate mutu: seluruh Wave 1 kini tertutup kecuali R-010 (tinjauan 35 route tanpa `resolveTenantScope` — audit `TENANT_SCOPE_REVIEW.md`, item W1-B4 lanjutan) dan R-012 lint.
