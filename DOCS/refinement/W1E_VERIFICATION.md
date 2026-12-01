# W1-E — Verifikasi Independen NEXUS
**Batch:** `deleg_aa893326` (2× forge) · **Diverifikasi:** 25 Nov 2026 · **Branch:** `refinement/product-refinement-20261123`
**Metode:** semua klaim worker dijalankan ULANG oleh NEXUS dengan skrip sendiri (`kasir-pro/evidence/nexus-verify/w1e/verify-w1e.sh`, ditulis dari nol — tidak memakai skrip worker). Log: `VERIFY-RUN.log`, `tsc-nexus.log`, `test-security-nexus.log`.

## Vonis ringkas
| Task | Objektif | Vonis |
|---|---|---|
| `KADAI-W1E-SEC01005` (forge) | Tutup penghapusan gambar produk lintas-tenant (R-068/SEC-010-05) | **LULUS — TERVERIFIKASI** |
| `KADAI-W1E-R066` (forge) | Batasi `POST /api/admin/seed-demo` ke peran platform | **LULUS — TERVERIFIKASI** |

## 1. SEC-010-05 / R-068 — probe independen NEXUS (20/20 PASS, exit 0)
Titik uji kunci: NEXUS **tidak** mempercayai "sesudah fix tidak bisa" saja, tapi juga menguji **lapis kedua** dengan memaksa state pra-fix di DB (meniru kondisi R-068).

| # | Skenario | Hasil |
|---|---|---|
| 1a–1c | GROSIR unggah gambar → 200, nama berkas berprefiks `cmwt6tpj500bso45ajpii52yp-`, berkas lahir di disk | PASS |
| 2a–2b | APOTEK `POST /api/products` dengan `image` = URL berkas grosir → **403** "Gambar produk bukan milik toko Anda" | PASS |
| 2c | APOTEK `PUT /api/products/cmwt6tj0a002jo45akir1x2m2` dengan URL grosir → **403** | PASS |
| **3a–3b** | **DB dipaksa** menyimpan URL grosir pada produk apotek (mimik state pra-fix), lalu apotek `PUT {"image":null}` → **200** tetapi **berkas grosir TETAP ADA** → gerbang hapus bekerja sendiri, bukan hanya gerbang tulis | **PASS** |
| 4a–4b | APOTEK `DELETE /api/uploads/products` dengan URL grosir → **403**, berkas utuh (SEC-010-01 tetap tertutup) | PASS |
| 5a | `image` = `https://contoh.test/x.jpg` → **400** (bentuk ditolak skema) | PASS |
| 5b–5c | `image` = `/uploads/products/oip-….jpg` (berkas legacy tanpa prefiks storeId) → lolos bentuk skema tetapi **403** by ownership (fail-closed), berkas utuh | PASS |
| 6a–6c | Jalur sah GROSIR: pasang berkas sendiri → **200**, kosongkan → **200** dan berkas miliknya **terhapus** | PASS |
| 8 | Sisa artefak: 0 baris produk ber-`image` / produk probe; direktori uploads kembali ke 3 berkas legacy | bersih |

Catatan: probe awal NEXUS sempat menandai 2 "FAIL" — keduanya **salah kalibrasi ekspektasi di skrip NEXUS**, bukan bug produk (prefiks diperiksa pada URL utuh, dan berkas legacy diharapkan 400 padahal 403). Skrip dikoreksi, dijalankan ulang → 20/20 PASS.

## 2. R-066 — probe independen NEXUS
| Probe | Peran | Hasil |
|---|---|---|
| tanpa sesi | — | **401** |
| `owner.apotek@kadai.com` (ADMIN tenant) | tenant | **403** (`hanya peran platform (SUPER_ADMIN)…`), seeder tidak dieksekusi |
| `manager.grosir@kadai.com` (MANAGER tenant) | tenant | **403** |
| `superadmin@kadai.asia` | SUPER_ADMIN | **500** — gerbang lolos; 500 berasal dari prasyarat env `KADAI_DEMO_PASSWORD`/`KADAI_DEMO_PIN_SECRET` yang tidak di-set di dev server (bukan kegagalan otorisasi) |

Kode final dibaca ulang: urutan `X-Seed-Key` (fail-closed bila env kosong) → tanpa sesi 401 → sesi non-platform 403 → baru `runDemoSeeding()`. Tidak ada jalur lolos lain.

## 3. Bedah kode (diff nyata, bukan klaim)
- `src/lib/validators/product.ts` — `image` kini union(`""` | URL `/uploads/products/<nama aman>.(png|jpg|webp)` ≤255) nullable, `""`→`null`. URL bebas/`javascript:`/`data:`/path traversal ditolak.
- `src/lib/product-image.ts` — `productImageFileBelongsToStore(url, storeId)` (kepemilikan dari prefiks `storeId-` pada nama berkas server-side) + `productImageUrlAllowedForStore()` (null/"" → true); `saveProductImage(file, storeId)` wajib storeId (divalidasi `^[a-z0-9]{1,64}$`), basename dipotong 40 char.
- `src/app/api/products/route.ts:168` — POST menolak 403 bila `image` bukan milik tenant pemanggil.
- `src/app/api/products/[id]/route.ts:126` (PUT tulis), `:205` & `:287` (hapus berkas PUT/DELETE) — semua penghapusan kini di dalam `productImageFileBelongsToStore(existingProduct.image, scope.storeId)`.
- `src/app/api/uploads/products/route.ts` — `resolveTenantScope` + `saveProductImage(file, scope.storeId)` + gerbang 403 sebelum `deleteProductImageByUrl(imageUrl)`.
- `src/app/api/admin/seed-demo/route.ts` — `ADMIN_ONLY_ROLES` → `PLATFORM_ROLES`.
- **Audit pemanggil (NEXUS):** 3 dari 3 pemanggil `deleteProductImageByUrl` (uploads:111, products/[id]:211, :292) kini bergerbang kepemilikan; satu-satunya pemanggil `saveProductImage` (uploads:52) mengirim `scope.storeId`. Tidak ada jalur tak-terjaga yang tersisa.

## 4. Gate mutu — dijalankan sendiri oleh NEXUS
- `npx tsc --noEmit` → **exit 0**.
- `npm run test:security` → **299 pass / 0 fail** (baseline 292 → +2 W1-D → +3 SEC-010-05 → +2 R-066), exit 0.
- Worker `sec01005` juga melaporkan demo-revert (kode dikembalikan ke HEAD) → 2 dari 3 uji gagal, artinya uji benar-benar mengunci perilaku; NEXUS tidak mengulang revert (pengujian lapis kedua setara sudah dilakukan lewat probe 3a–3b).
- `git`: tidak ada commit baru (HEAD tetap `37089b2`), tidak ada yang ter-stage; berkas yang berubah sesuai lingkup 2 task (5 berkas produk + tests + seed-demo + platform-rbac).

## 5. Risiko sisa (jujur, belum tertutup)
1. **Berkas legacy tanpa prefiks storeId** kini fail-closed: bila ada produk lama menunjuk `oip-*.jpg`, penyuntingan gambar produk itu ditolak 403. DB hari ini **0 produk ber-image** → dampak nol, tapi seeder/klaster lain harus memakai jalur unggah (bukan URL mentah) agar tidak kena.
2. **Prasyarat env seeder**: `KADAI_DEMO_PASSWORD`/`KADAI_DEMO_PIN_SECRET` tidak ada di dev server → SUPER_ADMIN pun berakhir 500. Bukan bug otorisasi, tapi seeder demo tidak bisa dijalankan dari UI/endpoint di dev tanpa env tersebut.
3. **R-067 (belum dikerjakan)** — `/api/order` tanpa meja → `storeId = null` → produk lintas store tersaji. Butuh keputusan produk (tolak pesanan tanpa meja vs scopekan).
4. **R-009 (belum dikerjakan)** — indeks unik.
5. Uji regresi `tenant-isolation.test.ts` masih mencampur uji perilaku (helper/validator) dengan uji berbasis regex sumber; regex tetap rapuh terhadap refactor — arahkan uji baru ke perilaku.

## 6. Rekomendasi
- Rilis: **SEC-010-05 & R-066 boleh masuk** (semua gate lulus + verifikasi independen). Untuk modul unggah gambar secara keseluruhan, status isolasi tenant kini **tertutup**, kecuali R-067 yang masih terbuka.
- Wajib commit terkontrol (belum ada commit sejak `37089b2`) sebelum tim menyentuh berkas yang sama lagi.
- Lanjut: putuskan R-067 (produk) & R-009 (schema/indeks → sage), lalu batch W1-F.
