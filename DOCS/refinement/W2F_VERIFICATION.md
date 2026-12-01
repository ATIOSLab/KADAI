# W2F — VERIFIKASI NEXUS · PUTARAN 4 (Wave 2)

- **Batch:** `deleg_5a01c7a5` (2 worker leaf) · dispatch 2026-11-27 14:59:41 · durasi total **2023.24s** · model `combos-harbor-deepseek`
- **Repo:** `D:\Aplikasi\KADAI\kasir-pro` @ branch `refinement/product-refinement-20261123` · dev server hidup di `http://localhost:3000`
- **Verifikator:** NEXUS (default). Verdict ditulis **setelah** menjalankan ulang setiap klaim; klaim worker yang tak terbukti tidak diterima apa adanya.

## 1. Verdict

| ID | Task | Verdict | Bukti inti |
|---|---|---|---|
| **R-023** | KADAI-W2-KPI-TITLE — kartu KPI dashboard memakai primitif kanonik | **PASS (dengan batas)** | Live CDP NEXUS: 6 kartu identik — tinggi **130.5px**, radius **12px**, padding **16px**, font angka **20px**, label **10px**, ikon **36px/14px**, gap grid **14px**. Permukaan kartu kini `Card` kanonik (radius 18→12px) = **persis maksud R-023** ("dashboard memakai gaya kartu berbeda dari halaman lain"). Batas: komponen KPI lokal masih ada → R-075 |
| **R-026** | `metadata.title` halaman dashboard | **PASS** | SSR NEXUS: `/dashboard` → `<title>Dashboard Eksekutif \| KADAI</title>`; `/products` → judul root default (bukti bahwa perbaikan bersifat terarah, bukan kebetulan) + CDP `document.title` sama |
| **R-030** | 16 halaman `fetch` mentah → `apiFetch` | **PASS** | grep NEXUS: `fetch(` = **0** di seluruh 16 berkas, `apiFetch` hadir di semuanya; `tsc` exit 0; gate 0 fail |
| **R-033** | Laundry: daftar tiket gagal memuat tanpa pesan | **PASS** | Kode `fetchJobs()` memakai `apiFetch` + `throw new ApiError` saat `json.success === false` + toast; probe R-033 **dijalankan ulang NEXUS** → `HTTP 200 + {success:false} -> pesan ke pengguna: Gagal memuat antrean laundry [status 200]` (exit 0) |
| **R-038** | `customers/page.tsx` menampilkan `err.message` mentah | **PASS** | `git diff`: `toast.error(err.message)` & `data.error \|\| "..."` → `toast.error(err instanceof ApiError ? err.message : "Gagal …")` pada 4 blok catch (muat/aktifkan/nonaktifkan/simpan) |

## 2. Bukti independen NEXUS (dijalankan ulang, bukan klaim worker)

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Gate keamanan | `set -a && . ./.env.local && set +a && npm run test:security` | **tests 385 / pass 385 / fail 0 / cancelled 0 / skipped 0** · `duration_ms 4183.3089` · **exit 0** |
| Tipe | `npx tsc --noEmit` | **exit 0** |
| Uji baru batch 4 | `npx tsx --test tests/kpi-card-consolidation.test.ts tests/apifetch-migration.test.ts` | **8 + 5 = 13 pass**, 0 fail |
| R-030 grep | `grep -c 'fetch('` per berkas (16 berkas) | semua **0**; `apiFetch` hadir di 16/16; diff `--stat` 16 berkas **+404/−576** |
| R-023/R-026 live | `node evidence/nexus-verify/w2f/live-r023.mjs` (Chrome sistem + CDP, sesi dari `mint-sesi.mjs`) | JSON tersimpan `evidence/nexus-verify/w2f/w2f-live-r023.json`; 6 kartu identik (angka di §1), `document.title = "Dashboard Eksekutif \| KADAI"` |
| R-033 probe | `npx tsx evidence/w2f-apifetch/r033-probe.mts` | pesan galat muncul pada `{success:false}` HTTP 200 |
| Isolasi berkas | `ls -l --time-style` + `git status --porcelain` | hanya berkas dalam allowlist berubah (mtime batch 4: `summary-cards.tsx` 15:21, `dashboard/layout.tsx` 15:23, 2 uji 15:14/15:27). `globals.css` 12:31 (batch 3), `app/page.tsx` 06:36, `scripts/**` 11:25 → **tidak tersentuh** batch 4 |

## 3. Intervensi NEXUS di gate (asersi kedaluwarsa — bukan uji orang lain yang saya "perbaiki" demi hijau)

`tests/dialog-and-error-feedback.test.ts` (asimiliki putaran 1, R-031) menuntut literal
`if (!r.ok) throw new Error` pada `kds`, `finance/tax`, dan `reports`. Migrasi R-030 menghapus literal itu
di `kds` & `finance/tax` — **bukan regresi**, karena jaminan "HTTP non-OK = gagal" pindah ke dalam helper:
`src/lib/api.ts:67` (`if (!res.ok) throw new ApiError(...)`) yang diuji `tests/api-fetch.test.ts`
(502 & 400 → `ApiError` dengan status benar).

Keputusan (pemilik gate = NEXUS): asersi **diperbarui, diperkuat** — bukan dilonggarkan:

```ts
// lama
assert.match(source, /if \(!r\.ok\) throw new Error/, `${name} harus memperlakukan HTTP non-OK sebagai kegagalan`);
// baru (dua asersi)
assert.ok(!/fetch\(/.test(source) || /if \(!r(?:es)?\.ok\) throw new Error/.test(source),
          `${name} masih memakai fetch() mentah tanpa penjaga eksplisit`);   // ← asersi BARU: melarang fetch mentah tanpa penjaga
assert.match(source, /if \(!r(?:es)?\.ok\) throw new Error|apiFetch\b/, `${name} harus memperlakukan HTTP non-OK sebagai kegagalan`);
```

**Jebakan yang ditemukan saat mengerjakan ini** (layak diingat untuk uji berbasis sumber lain):
pola `apiFetch\(` **gagal** cocok pada pemanggilan bergenerik `apiFetch<T>(url)` — `<` menyisipkan karakter
sebelum `(`. Pola yang benar: `apiFetch\b`. Diverifikasi node langsung:
`tax: /apiFetch\(/ = false, /apiFetch\b/ = true`.

## 4. Yang TIDAK dapat saya verifikasi ulang (dinyatakan apa adanya)

1. **Delta tinggi kartu "0px"** hanya dibuktikan oleh harness worker (`before.json`/`after.json`, skrip `measure.mjs` tersimpan di `evidence/w2f-kpi-title/`). Kondisi *sebelum* sudah tidak ada lagi di disk, jadi NEXUS hanya bisa memverifikasi kondisi *sesudah* (130.5px, 6 kartu seragam). Skrip pengukur dapat diulang, angka *sebelum* tidak.
2. Snapshot `summary-cards-BEFORE.tsx.txt` milik worker **berbeda dari `git HEAD`** (127 baris) — wajar karena berkas itu sudah `M` sejak wave sebelumnya; yang penting, diff BEFORE↔SEKARANG hanya menyentuh **cangkang** (`<div className="rounded-2xl …">` → `<Card className="…">`, `</div>` → `</Card>`), sedangkan markup isi kartu (ikon, badge, label, angka) tidak berubah — saya periksa sendiri lewat `diff` setelah normalisasi spasi.
3. Radius layar 18→12px **tidak bisa dibandingkan lagi secara live**; yang terukur sekarang 12px = radius `Card` kanonik (R-052 mencatat `.neo-card` 0.75rem/12px).

## 5. Temuan residu → baris backlog baru

| Baru | Sev | Isi | Owner | Est |
|---|---|---|---|---|
| **R-072** | P2 | Sisa `fetch` mentah di **4 halaman** (di luar 16 berkas R-030): `products/page.tsx:532,552,566`, `reports/page.tsx:131`, `inventory/adjustments/page.tsx:125`, `inventory/restock/page.tsx:102` (6 pemanggilan) → lanjutkan migrasi `apiFetch`. Bukti: grep NEXUS 27 Nov 2026 | forge | S |
| **R-073** | P3 | `apiFetch` hanya memeriksa `!res.ok`; amplop `{success:false}` pada HTTP 200 tidak dianggap gagal → tiap halaman menulis penjaganya sendiri (kini hanya `laundry/page.tsx`). Pindahkan deteksi ke helper agar seragam. Bukti: `src/lib/api.ts:67` | forge | S |
| **R-074** | P3 | Hanya `/dashboard` punya `metadata.title`; halaman dashboard lain masih judul root default. Bukti SSR NEXUS: `/products` → `KADAI - Satu Sistem untuk Gerai…`. Perluas pola R-026 | nova | S |
| **R-075** | P3 | Dua komponen kartu KPI masih hidup: `KpiCard` lokal (`summary-cards.tsx`) vs `shared/stat-card.tsx`. Penyatuan penuh mengubah tipografi terukur (angka 20px → 24px) → **butuh keputusan desain**. Bukti: live NEXUS + `read_file` kedua berkas | muse → nova | M |

Catatan yang **tidak** jadi baris backlog (sudah diperiksa, tidak terbukti):
- Kekhawatiran worker bahwa `apiFetch` bisa menampilkan objek bila API membalas `{error:{code,message}}` → grep `error: {` di `src/app/api/**` = **0 berkas**; seluruh 66 `error: "Unauthorized"`, 53 `error: scope.message`, dst. semuanya string. **Tidak terbukti ada.**
- Semua kode HTTP yang saya pakai untuk halaman terproteksi diverifikasi lewat sesi asli (`mint-sesi.mjs`), bukan mock.

## 6. Gate akhir (setelah intervensi §3)

| Pemeriksaan | Hasil |
|---|---|
| `npx tsc --noEmit` | exit **0** |
| `npm run test:security` (env dimuat) | **385 tests / 385 pass / 0 fail / 0 cancelled / 0 skipped / 0 todo** · exit **0** |
| Uji baru batch 4 | `kpi-card-consolidation` **8/8** · `apifetch-migration` **5/5** |
| Baseline antar-putaran | r1 355 → r2 367 → r3 385 → **r4 385** (jumlah uji tetap; 4 uji `idempotency-scope` yang sebelumnya *skip diam-diam* kini **berjalan dan lulus** setelah env dimuat — lihat catatan pitfall lama) |

## 7. Kesimpulan

Putaran 4 **SELESAI & TERVERIFIKASI**: R-023, R-026, R-030, R-033, R-038 tertutup dengan bukti yang dapat diulang;
gate hijau tanpa sisa kegagalan; tidak ada berkas di luar allowlist yang tersentuh. Sisa antrean Wave 2 dialihkan
ke putaran berikutnya beserta 4 baris baru (R-072..R-075). Dua item tetap **ditahan untuk Kapten**: R-034 & R-039.
