# Wave 2 — Putaran 2: Verifikasi Independen NEXUS

- **Unit delegasi:** `deleg_28add31e` (2 task, leaf, profil `nova` + `forge`) · dispatched 2026-11-27 11:25:24 · durasi 2.163,08 s
- **Repo/branch:** `D:\Aplikasi\KADAI\kasir-pro` · `refinement/product-refinement-20261123` (tanpa commit/push)
- **Verifikator:** NEXUS (orkestrator) · 27 Nov 2026
- **Vonis:** **KEDUA TASK SELESAI & TERVERIFIKASI** — 5 ID terbukti; 1 klaim keterbatasan worker (`R-036` tak bisa diambil live) **dipatahkan** oleh NEXUS; 1 anomali tak-terulang dicatat apa adanya.

| Task ID | Profil | ID backlog | Vonis |
|---|---|---|---|
| `KADAI-W2-H1-CONVENTION` | nova | R-014, R-021 | **SELESAI & TERVERIFIKASI** (10 halaman diukur live oleh NEXUS) |
| `KADAI-W2-API-FEEDBACK` | forge | R-041, R-036, R-037 | **SELESAI & TERVERIFIKASI** (R-036 dibuktikan LIVE oleh NEXUS —worker menyatakan tak bisa) |

## 1. Gate rilis (diukur NEXUS)

| Gerbang | Sebelum (baseline W2 putaran 1) | Sesudah wiring | Hasil |
|---|---|---|---|
| `npx tsc --noEmit` | exit 0 | exit **0** | **LULUS** |
| `npm run test:security` | 355 pass / 0 fail / 0 skipped | **367 pass / 0 fail / 0 skipped / exit 0** | **LULUS** (+12) |
| `npx tsx --test tests/page-heading-convention.test.ts tests/api-error-envelope.test.ts` | — | **12 pass / 0 fail** | **LULUS** |

Dua berkas uji baru **di-wire NEXUS** ke `test:security` (`package.json`) — worker tidak berizin menyentuh berkas itu, tanpa wiring ini perlindungan regresinya nol.

## 2. R-014 / R-021 — konvensi judul, **diukur live oleh NEXUS**

Pengukur mandiri NEXUS `evidence/nexus-verify/w2b/measure-h1.mjs` (Chrome sistem via CDP, cookie sesi dicolok, viewport 1440×900, tiap halaman ditunggu sampai `h1` ada **dan** isi bukan keadaan memuat):

| Halaman | Sesi | `h1` count | di dalam `[data-page-header]` | fontSize | fontWeight | warna terhitung |
|---|---|---|---|---|---|---|
| `/customers` | owner resto | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/finance/tax` | owner resto | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/inventory/transfers` | owner resto | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/kds` | owner resto | 1 | ya | 30px | 700 | putih (permukaan gelap, opt-in) |
| `/outlets` | owner resto | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/suppliers` | owner resto | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/tables` | owner resto | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/shifts` | owner resto | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/demo-requests` | SUPER_ADMIN | 1 | ya | 30px | 700 | `lab(1.7697 …)` |
| `/referrals` | SUPER_ADMIN | 1 | ya | 30px | 700 | `lab(1.7697 …)` |

- **10/10 halaman: tepat satu `<h1>`, semuanya berasal dari komponen kanonik** (`data-page-header`), dengan **satu string kelas identik** di 9 halaman permukaan terang → R-021 (warna judul menyimpang) **beres**.

**R-021 before → after (warna terhitung, diukur sendiri):** 4 halaman yang dulu menyimpang (`customers`, `suppliers`, `demo-requests`, `referrals`) sebelumnya `lab(7.78 …)` (≈`slate-900`) / variabel `foreground`; sesudah semuanya `lab(1.7697 …)` (= token judul kanonik, `slate-950`). Dua halaman yang sudah kanonik tetap sama — tidak ada perubahan yang tak diminta.

**Yang diverifikasi ulang & TIDAK bermasalah:**
1. **KDS 2 baris bukan regresi.** Rect `h1` di `/kds` memang 2 baris **sebelum** (64px @24px) dan sesudah (72px @30px) — judul memang sudah membungkus karena kolom kiri berbagi baris dengan banyak chip kontrol. Tidak ada perubahan struktur.
2. **Tinggi band header pada 2 halaman bertambah** (`/inventory/transfers` 54→80px, `/kds` 109→125px pada 1280px; pada 1440px pekerjaan tata letak sama) — konsekuensi wajar dari memakai komponen kanonik (kotak ikon 44px + `mb-6`), **diungkap worker sendiri** di `evidence/w2b-h1/PAGES.md`/diff tabel before-after. Bukan penyimpangan tersembunyi; tidak ada teks/hierarki yang hilang.
3. Prop `dark?: boolean` **opt-in default `false`** → kelas kanonik lama identik untuk 9 halaman terang (dibuktikan string kelas seragam di tabel §2).

## 3. R-041 — amplop error API, **direproduksi sendiri lewat HTTP**

`POST /api/sales` (sesi `kasir.resto@kadai.asia`, header `Origin: http://localhost:3000`), perintah & respons nyata tersimpan di `evidence/nexus-verify/w2b/probe-*.json`:

| Kasus | Status | Body (nyata) |
|---|---|---|
| Validation (`quantity: -2`) | **400** | `{"success":false,"error":"Jumlah minimal 1 unit","code":"VALIDATION_ERROR","details":{"items":["Jumlah minimal 1 unit"]}}` |
| Bisnis (`productId` hantu) | **404** | `{"success":false,"error":"Produk tidak ditemukan pada tenant Anda","code":"PRODUCT_NOT_FOUND"}` |
| Keranjang kosong | **400** | `{"success":false,"error":"Keranjang tidak boleh kosong","code":"VALIDATION_ERROR","details":{"items":["Keranjang tidak boleh kosong"]}}` |

Amplop sekarang **konsisten** (`success` + `code` + `details` opsional) dan pesan bisnis tidak lagi dibungkus "error tak dikenal". Laba kotor kini lewat helper kanonik `calculateGrossProfit` (KD-1/KD-4) dan tabrakan idempotensi → `ApiBusinessError` 409 `IDEMPOTENCY_KEY_CONFLICT`.

**Anomali jujur (tak terulang):** pada percobaan pertama kasus keranjang kosong, `details` sempat memuat baris `paymentType` yang menyesatkan ("Metode pembayaran tidak dikenal (CASH, …)" padahal dikirim `CASH`). Dua percobaan ulang identik **tidak mereproduksi** — dianggap artefak satu kali; tidak dicatat sebagai temuan. Bukti: `probe-C.json` vs `probe-D1/D2`.

## 4. R-036 — keadaan notifikasi: **LIVE, dipatahkan dari klaim worker**

Worker menyatakan keadaan error-vs-kosong hanya bisa dibuktikan lewat render statis (alasan: CSP dev memblokir `eval()`). NEXUS menjalankan `evidence/nexus-verify/w2b/r036-live.mjs` — Chrome sistem + **injeksi kegagalan `/api/activity-log` lewat CDP `Fetch.fulfillRequest`** (500 lalu 200-kosong lalu 200-satu-entri), lalu membuka menu notifikasi dengan klik koordinat nyata:

| Keadaan (dipaksa dari sisi server) | Teks yang benar-benar tampil di DOM live |
|---|---|
| **500** dari server | `Notifikasi — Tidak ada notifikasi baru — Tandai semua — **Gagal memuat notifikasi** — Simulasi kegagalan server — **[Coba lagi]** — Lihat semua notifikasi` |
| Klik **Coba lagi** (server tetap 500) | request **benar-benar diulang** (penghitung intersepsi 1→3); keadaan tetap `Gagal memuat notifikasi` (bukan menampilkan kosong palsu) |
| **200** `data: []` | `Belum ada notifikasi — Aktivitas terbaru akan muncul di sini.` (**berbeda jelas** dari keadaan gagal; tombol `Coba lagi` hilang) |
| **200** berisi 1 entri | `1 belum dibaca` + baris notifikasi ter-render (relatif "Baru saja") |

Tangkapan layar: `evidence/nexus-verify/w2b/r036-state-1-gagal.png`, `r036-state-3-daftar.png`. **Vonis: R-036 beres, keadaan gagal ≠ keadaan kosong, dan retry berfungsi.**
Catatan: pada state daftar, label baris menampilkan `Aktivitas undefined` — itu **artefak payload sintetis probe NEXUS** (nama field tidak sesuai presenter), bukan cacat produk.

## 5. R-037 — CTA ganda di `/platform/owners`

Hitungan live `evidence/nexus-verify/w2b/count-cta.mjs` (regex `Tambah Owner`): **count = 1** (BUTTON, terlihat, di bilah atas halaman). Satu kemunculan lain di berkas adalah **teks empty-state** (`Klik "Tambah Owner" untuk onboarding tenant baru`) — bukan duplikasi kontrol. Bukti layar: `r037-owners-live.png`. **Vonis: beres.**

## 6. Kebersihan perubahan

- Berkas yang berubah pada jendela tugas (pasca 27 Nov 11:20) **tepat 15**: 13 berkas tugas + 2 berkas uji baru. `git diff --stat` 13 berkas = **325 insertions / 228 deletions**.
- Berkas terlarang **tidak tersentuh** — mtime tidak maju: `src/lib/rbac.ts` (26 Nov 19:51), `src/app/(dashboard)/catering/page.tsx` (06:14), `src/components/shared/confirm-dialog.tsx` (06:19), `src/components/shared/searchable-select.tsx` (24 Nov), `tsconfig.json` (03:35).
- Klaim worker "BEFORE diambil via revert terkontrol lalu dipulihkan (`RESTORED_OK` / `OWNERS_RESTORED_OK`)" **konsisten** dengan temuan NEXUS: isi akhir kedua berkas = versi setelah perbaikan (diff & perilaku live cocok); tidak ada sisa revert.

## 7. Sisa risiko

1. **R-069 (turunan, P1):** 1 kontrol POS mobile <40px (`Tutup` = 32px, `src/components/pos/cart.tsx`) — di luar berkas pemilik task R-015; perlu task tersendiri (berkas itu juga pemilik temuan R-011).
2. **R-031 (P2) sebagian:** hanya titik KDS yang terbukti live; 4 titik lain bersandar sumber + uji perilaku.
3. **R-036:** bukti live NEXUS memakai payload sintetis; presenter label baris tidak diuji dengan payload asli server.
4. **Tinggi band header** beberapa halaman berubah karena komponen kanonik (didokumentasikan §2.2) — perlu keputusan Kapten bila dianggap perubahan visual yang harus dikembalikan.
5. **Gate** `test:security` hanya memverifikasi berkas yang ter-wire; berkas uji yang tidak ter-wire tidak melindungi regresi.

## 8. Cara reproduksi

```bash
cd D:/Aplikasi/KADAI/kasir-pro
set -a && . ./.env.local && set +a
# gate
npx tsc --noEmit && npm run test:security
# sesi
S="C:/Users/User5/AppData/Local/hermes/cache/scratch"
node --experimental-strip-types scripts/e2e/mint-sesi.mjs owner.resto@kadai.asia     > "$S/w2b-owner.sess"
node --experimental-strip-types scripts/e2e/mint-sesi.mjs superadmin@kadai.asia      > "$S/w2b-super.sess"
node --experimental-strip-types scripts/e2e/mint-sesi.mjs kasir.resto@kadai.asia     > "$S/w2b-kasir.sess"
# R-014/R-021 live 10 halaman
node evidence/nexus-verify/w2b/measure-h1.mjs owner-resto "$S/w2b-owner.sess" /customers /finance/tax /inventory/transfers /kds /outlets /suppliers /tables /shifts
node evidence/nexus-verify/w2b/measure-h1.mjs superadmin  "$S/w2b-super.sess" /demo-requests /referrals
# R-041
curl -s -w ' status=%{http_code}\n' -X POST http://localhost:3000/api/sales -H 'Origin: http://localhost:3000' \
  -H 'Content-Type: application/json' -H "Cookie: session=$(cat "$S/w2b-kasir.sess")" \
  --data '{"items":[{"productId":"no-such-product-xyz","productName":"Hantu","quantity":1,"unitPrice":1000}],"paymentType":"CASH"}'
# R-036 live + R-037 live
node evidence/nexus-verify/w2b/r036-live.mjs "$S/w2b-owner.sess"
node evidence/nexus-verify/w2b/count-cta.mjs "$S/w2b-super.sess" /platform/owners "Tambah Owner"
```
