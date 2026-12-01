# KADAI — PHASE 0 BASELINE (Repository Discovery & Baseline)

- Tanggal: 23 Nov 2026 (WIB)
- Host: laptop-reza (Windows 11, bash/MSYS), DB lokal `postgres-dev` → `db_kadai` (salinan produksi 23 Nov 2026)
- Commit baseline: `527dd48` (`fix(seed-demo): produk idempotent…`) — branch `main`, sinkron dengan `origin/main` (ahead 0 / behind 0)
- Branch kerja refinement: **`refinement/product-refinement-20261123`**
- Working tree saat baseline: bersih (tidak ada uncommitted change)

## 1. Hasil baseline (apa adanya, belum diperbaiki)

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **LULUS** (0 error) |
| Uji aturan bisnis + keamanan | `npm run test:security` | **291 lulus / 1 gagal** dari 292 (durasi 9,4 s) |
| Lint | `npx eslint .` | **1 error, 264 warning** |
| Prisma migrate status | `npx prisma migrate status` | GAGAL dijalankan pada baseline (env `DATABASE_URL` tidak terbaca oleh Prisma CLI di luar Next — bukan cacat aplikasi) |
| Production build | `npx next build` | belum dijalankan pada baseline (dijadwalkan di gate akhir batch) |

Log mentah: `DOCS/refinement/baseline/baseline.log`

### B-01 (P2, uji usang) — uji `tables` masih mengharapkan `FNB_WARUNG`
```
tests/business-catalog.test.ts:120  ✖ pemetaan modul per vertikal tepat
  actual:   ['FNB_CAFE','FNB_RESTAURANT']
  expected: ['FNB_CAFE','FNB_RESTAURANT','FNB_WARUNG']
```
`src/lib/business-catalog.ts:445` sengaja mengecualikan modul `tables` untuk `FNB_WARUNG`
(`modules: FNB_MODULES.filter((m) => m !== "tables")`, tagline "Ringan & Cepat", deskripsi
"tanpa ribet meja"), dan keputusan itu diperkuat commit `2d3eac7` ("Warung tanpa modul meja").
Artinya **implementasi sudah sesuai keputusan produk dan uji-nya yang tertinggal**.
Perbaikan: selaraskan ekspektasi uji (bukan mengembalikan modul meja ke warung).
Owner: `forge`/`nova` (area katalog) — verifikasi: `npm run test:security` hijau.

### B-02 (P2, lint error) — `setState` di dalam effect
```
src/components/shared/searchable-select.tsx:70:7
  react-hooks/set-state-in-effect — Avoid calling setState() directly within an effect
```

> **Koreksi NEXUS (24 Nov 2026, terverifikasi):** rule ini disetel `"warn"` di `eslint.config.mjs:12`,
> jadi temuan di atas adalah **warning, bukan error** — gate lint tidak diblokir olehnya. Satu-satunya
> *error* keras ada di `src/app/(dashboard)/catering/page.tsx:196` (`react-hooks/purity`, `Date.now()`
> dipanggil saat render). Keduanya sudah dibereskan di batch W1-B2 (R-012).
Reset `query` saat dropdown tertutup dilakukan lewat `useEffect`; harus dipindah ke event
handler `onOpenChange` (atau `key` prop) agar tidak memicu render tambahan/cascading.
Owner: `nova`.

### B-03 (P3, kebersihan kode) — 264 lint warning
Dominan `@typescript-eslint/no-explicit-any` (mis. `src/lib/escpos/driver.ts`, `demo-seeder.ts`,
`supervisor-pin-dialog.tsx`) dan beberapa unused import (`business-catalog.ts:11` `UtensilsCrossed`,
`platform.ts:31` `options`, `tests/catering-booking.test.ts:15`). Tidak memblokir rilis; masuk
backlog P3.

## 2. Peta baseline aplikasi

- Aplikasi: `kasir-pro/` (Next.js 16.4.5, React, Prisma 6.19.3, Postgres 16).
- Halaman: **50** `page.tsx` (33 dashboard/tenant+platform, 1 POS, 2 auth, sisanya publik).
- API: **76** `route.ts`.
- Komponen: **73** `.tsx`; lib: **54** `.ts`.
- Uji: **48** berkas di `tests/` (dijalankan lewat `npm run test:security` + `test:referral`, `test:bot`).
- Harness E2E HTTP: `scripts/e2e/` (`jalankan-semua.sh` 5 suite, `ci-lokal.sh` stack throwaway).
- Fitur vertikal: RETAIL, FNB_CAFE, FNB_RESTAURANT, FNB_WARUNG, CATERING, SERVICE, LAUNDRY,
  BUILDING_SUPPLY, PHARMACY (9 vertikal, katalog tunggal `src/lib/business-catalog.ts`).
- RBAC: 7 peran (`SUPER_ADMIN, ADMIN, MANAGER, CASHIER, KITCHEN, INVENTORY, ACCOUNTANT`),
  gerbang tunggal `src/lib/rbac.ts`, isolasi tenant `src/lib/tenant-scope.ts`.
- Data lokal: 12 store (2 non-demo: KADAI + BOSS DIMSUM; 10 demo), 57 user seed demo + real.

## 3. Kredensial uji lokal (dari seed produksi — bukan rahasia baru)

| Peran | Email | Sumber |
|---|---|---|
| ADMIN tenant KADAI | `admin@kadai.com` | `KADAI_RBAC_TEST_GUIDE.md` (password default seed `admin123`) |
| MANAGER resto | `manager.resto@kadai.asia` | seed demo klaster resto |
| CASHIER resto | `kasir.resto@kadai.asia` | seed demo klaster resto |
| PIN supervisor | `888222` (admin/demo) / `999222` (fixture supervisor) | `scripts/e2e/README.md`, `KADAI_RBAC_TEST_GUIDE.md` |

Catatan: skrip `scripts/e2e/mint-sesi.mjs` dipakai untuk membuat cookie sesi lokal tanpa password
(dipakai ARGUS untuk uji role). Jangan menulis password/hash apa pun ke dalam repo.

## 4. Aturan lingkungan yang dipakai sepanjang misi

- Prisma CLI butuh `DATABASE_URL` eksplisit: `export DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/db_kadai`
  (Prisma membaca `.env`, bukan `.env.local` yang dipakai Next).
- Dev server: `cd kasir-pro && npx next dev -p 3000` → `http://localhost:3000`.
- Non-GET ke API memerlukan header `Origin` yang host-nya == `Host` (CSRF proxy), mis.
  `Origin: http://localhost:3000`.
- `git` rusak di PATH → pakai `"C:/Program Files/Git/cmd/git.exe"`.
