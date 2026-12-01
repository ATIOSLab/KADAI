# W1-D — Verifikasi Independen NEXUS + Temuan Baru SEC-010-05

**Tanggal:** 2026-11-25 · **Repo:** `D:\Aplikasi\KADAI\kasir-pro` · **Branch:** `refinement/product-refinement-20261123`
**Batch diverifikasi:** `deleg_58b4e356` — KADAI-W1D-SEC010 (forge `sa-0-c0f1618f`) + KADAI-W1D-R013 (titan `sa-1-9a51728f`)
**Metode:** setiap klaim worker dijalankan ULANG oleh NEXUS sendiri (probe HTTP nyata + baca kode + jalankan tes), bukan dipercaya dari ringkasan.
**Artefak NEXUS:** `kasir-pro/evidence/nexus-verify/` (`probe-sec010.sh`, `probe-sec010-output.txt`, `r013-nexus-run.out`)

---

## 1. Vonis ringkas

| Item | Klaim worker | Verifikasi independen NEXUS | Vonis |
|---|---|---|---|
| SEC-010-02 `auth/session` fail-open | fixed | token `superadmin@kadai.asia` → `GET /api/auth/session` **200**: `storeId: null`, `storeName: null`, `store: null`. Token INVENTORY tenant → `storeId` miliknya + `store` objek lengkap | **LULUS** |
| SEC-010-01 `DELETE /api/uploads/products` | fixed | tenant B (Apotek) DELETE berkas tenant A → **403 `{"error":"Gambar bukan milik toko Anda"}`**, berkas **PRESENT**; tenant A delete berkasnya → **200**, berkas **ABSENT**; berkas `legacy` (tanpa prefiks storeId) → **403** (fail-closed); ACCOUNTANT → **403** (gate peran) | **LULUS (di endpoint itu)** |
| R-013 E2E lokal (titan) | 67 LULUS / 0 GAGAL / 4 SKIP, 5/5 suite, exit 0 | `bash evidence/r013/jalankan-lokal.sh` dijalankan NEXUS → **exit 0**, vonis per suite 17/10/1/26/13 LULUS, **0 GAGAL**, 2 baris SKIP (4 cek env) | **LULUS** |
| Triase titan: `403 /api/laundry/*` = gerbang jenis usaha | by design, bukan bug produk | probe: tenant `FNB_RESTAURANT` → **403 `{"error":"Modul ini tidak tersedia untuk jenis usaha toko Anda"}`**; tenant `LAUNDRY` → **200**; katalog: `src/lib/business-catalog.ts:128-135` (`apiPaths: ["/api/laundry","/api/laundry/jobs"]`) | **BENAR** |
| Gate mutu | `tsc` exit 0; `test:security` ≥292 pass | `npx tsc --noEmit` → **exit 0**; `npm run test:security` → **tests 294 / pass 294 / fail 0** (292 baseline + 2 uji regresi W1-D) | **LULUS** |
| Perubahan berkas | hanya berkas sendiri | `git status --porcelain` + `git diff --stat`: fix hanya di `auth/session/route.ts`, `uploads/products/route.ts`, `src/lib/product-image.ts`, `tests/tenant-isolation.test.ts` (+ skrip/artefak e2e titan) | **LULUS** |

---

## 2. TEMUAN BARU — SEC-010-05 (P2): perbaikan SEC-010-01 bisa ditembus lewat jalur produk

**Klasifikasi:** Authorization bypass / cross-tenant destructive write (CWE-639 · OWASP A01:2021)
**Status:** TERBUKTI dengan PoC live · belum diperbaiki · owner: forge (W1-E)

### Akar masalah
Fix W1-D memvalidasi kepemilikan **di endpoint penghapus** (`DELETE /api/uploads/products`) saja. Tetapi penghapusan
foto produk terjadi juga di jalur produk, dari **nilai yang tersimpan di DB** tanpa divalidasi kepemilikannya:

- `src/lib/validators/product.ts:13` → `image: z.string().optional().nullable()` — **URL apa pun** diterima.
- `src/app/api/products/route.ts:244` → `image: data.image` (POST simpan apa adanya).
- `src/app/api/products/[id]/route.ts:193-195` → saat PUT mengubah gambar, `deleteProductImageByUrl(existingProduct.image)` dipanggil —
  **tanpa** `productImageFileBelongsToStore`. DELETE produk memakai pola yang sama.

Karena `image` boleh berisi URL milik tenant lain, tenant penyerang cukup menyimpannya sebagai "gambar lamanya"
lalu memicunya lewat update berikutnya.

### PoC (dijalankan NEXUS, hasil mentah di `evidence/nexus-verify/probe-sec010-output.txt`)
```
[setup] TENANT A (INVENTORY) upload  -> /uploads/products/<storeId_A>-…-73b7a347….jpg   (disk: PRESENT)
[P8] TENANT B (Apotek, ADMIN) PUT /api/products/<produk B> body {"image":"<URL milik A>"}
     -> HTTP 200 {"success":true,…}      ; DB image produk B sekarang = URL milik A
[P9] TENANT B PUT lagi body {"image":null}   -> HTTP 200
     berkas TENANT A setelahnya: ABSENT  <-- TERHAPUS OLEH TENANT B
[cleanup] image produk B dikembalikan NULL; produk demo tidak berubah permanen
```
Dampak: tenant mana pun dengan peran INVENTORY/MANAGER/ADMIN dapat **menghapus berkas gambar produk tenant lain**
(merusak katalog & tampilan toko korban) bila ia mengetahui URL berkasnya — URL memuat UUID acak sehingga tidak
bisa ditebak, tetapi URL muncul di halaman produk publik, ekspor, atau tangkapan layar.

### Rekomendasi perbaikan (untuk forge)
1. **Validasi kepemilikan di sumber tulis:** pada `POST /api/products` dan `PUT /api/products/[id]`, jika `data.image`
   bernilai, tolak (`400`/`403`) URL `/uploads/products/…` yang tidak berawalan `${scope.storeId}-` — pakai helper
   `productImageFileBelongsToStore` yang sudah ada; nilai non-`/uploads/products/` dibiarkan (URL eksternal tanpa efek hapus).
2. Sabuk pengaman kedua: beri `deleteProductImageByUrl(url, storeId?)` parameter opsional; bila diisi, hapus hanya
   bila prefiks cocok (defense in depth untuk pemanggil lain).
3. Terapkan pola sama pada `DELETE /api/products/[id]` (gambar lama dari baris DB).
4. Skrip migrasi/one-off untuk 3 berkas lama tanpa prefiks `storeId` di `public/uploads/products/` (kini fail-closed →
   tidak dapat dihapus siapa pun; aman tapi menumpuk). Sahkan sebagai *orphan sweep* dengan bukti `count(image)=0`.

---

## 3. Catatan kualitas pekerjaan W1-D

- **Uji regresi `tests/tenant-isolation.test.ts` (+77)** berbasis **sumber** (regex atas isi berkas). Uji ini mengunci
  bentuk perbaikan, namun **tidak** akan menangkap SEC-010-05 karena ia tidak mengeksekusi jalur produk. Tambahkan
  uji perilaku (panggil route dengan Prisma tiruan atau uji integrasi) agar regresi nyata tertangkap.
- **3 dari 5 suite `scripts/e2e/*.py` tidak pernah keluar non-nol** (cacat lama). Runner titan
  (`evidence/r013/jalankan-lokal.sh`) menutupinya dengan **vonis berbasis isi log** (grep `GAGAL`) + cek `*.retry.log`
  → exit 1 bila ada baris gagal. Ini mitigasi yang sah; tetap disarankan menambahkan `sys.exit(1)` pada suite.
- **4 cek di-SKIP jujur** (bukan dipalsukan): 3 cek cron (server tanpa `CRON_SECRET` → 503) dan 1 cek "PIN benar"
  (`KADAI_DEMO_PIN_SECRET` tidak ada di `.env.local`; PIN uji sintetis). Agar tertutup: jalankan dev server dengan
  `CRON_SECRET` + `KADAI_DEMO_PIN_SECRET` pada tugas terpisah.
- Tidak ada token/secret yang tertulis di laporan mana pun; nilai tetap [REDACTED].

---

## 4. Kesimpulan gate

| Gate | Hasil |
|---|---|
| SEC-010-02 tertutup | **YA**, terbukti |
| SEC-010-01 tertutup penuh | **TIDAK** — endpoint DELETE-nya tertutup, jalur produk (SEC-010-05) masih terbuka. Rilis fitur unggah/hapus gambar produk: **HOLD** sampai W1-E |
| R-013 (E2E lokal hijau) | **YA**, 67/0/4, exit 0, direproduksi |
| Gate mutu (tsc + test:security) | **LULUS** (294/294) |
| Sisa Wave 1 | R-066 (`admin/seed-demo`), R-067 (`order` tanpa meja), R-009 (indeks unik) belum dilempar |
