# KADAI — KONTEKS MISI REFINEMENT (WAJIB DIBACA SETIAP AGENT)

> Dokumen ini adalah konteks bersama untuk seluruh agent spesialis yang bekerja di bawah
> NEXUS pada misi **KADAI COMPLETE PRODUCT REFINEMENT**. Jangan ubah file ini tanpa perintah NEXUS.

## 1. Tujuan misi

Menjadikan aplikasi KADAI (SaaS POS multi-tenant) konsisten, matang, aman, stabil, dan siap
dipakai nyata: pemerataan UI/UX, penguatan logika bisnis, penyelesaian fungsi yang setengah jadi,
regresi menyeluruh, dan kesiapan produksi. **Bukan proyek baru** — jangan ganti arsitektur dan
jangan tulis ulang sistem yang sudah benar.

## 2. Lokasi kerja (host: laptop-reza, Windows 11, shell bash/MSYS)

| Item | Nilai |
|---|---|
| Repo | `D:\Aplikasi\KADAI` (clone `github.com/ATIOSLab/KADAI`, branch kerja `refinement/product-refinement-20261123`) |
| Aplikasi Next.js | `D:\Aplikasi\KADAI\kasir-pro` (**selalu `cd` ke sini sebelum menjalankan npm/node/npx**) |
| Dokumen deliverable | `D:\Aplikasi\KADAI\DOCS\refinement\` |
| Node / npm | node v26.4.0, npm 11.17 |
| Next.js | 16.4.5 (bukan versi yang kamu hafal — baca `kasir-pro/node_modules/next/dist/docs/` bila ragu) |
| Prisma | 6.19.3 |
| DB dev | container Docker `postgres-dev` (`postgres:16`), `postgresql://postgres:postgres@127.0.0.1:5432/db_kadai` — data hasil restore dari produksi (23 Nov 2026) |
| Env app | `kasir-pro/.env.local` (sudah ada, git-ignored) |
| Dev server | `cd kasir-pro && npx next dev -p 3000` (butuh waktu ~10-30 detik untuk siap) |

Catatan shell: `git` di PATH rusak (`/ucrt64/bin/git`) — pakai `"C:/Program Files/Git/cmd/git.exe"`.
Native tools butuh path `C:/...` atau `D:/...` (bukan `/c/...`). Untuk `docker`, pakai
`"C:/Program Files/Docker/Docker/resources/bin/docker.exe"` bila `docker` tidak ada di PATH, dan
prefix `MSYS_NO_PATHCONV=1` untuk `docker cp`/`docker exec`.

## 3. Aturan yang TIDAK boleh dilanggar

1. **Jangan menyentuh produksi.** Tidak ada deploy, merge, push ke `origin`, atau perubahan data di
   server produksi (`kadai.asia`, `prod-dokploy`). Kerja hanya di repo lokal + DB lokal.
2. **Jangan reset/migrasi destruktif DB.** `prisma db push --force-reset`, `DROP`, `TRUNCATE`,
   atau seed ulang yang menghapus data lokal dilarang. Migrasi baru harus aman & dapat ditinjau
   (file migration ditulis, TIDAK di-apply ke DB lokal tanpa persetujuan NEXUS).
3. **Jangan pakai data pelanggan nyata untuk eksperimen.** DB lokal berisi salinan prod — verifikasi
   dengan akun demo/uji, jangan mengubah data yang terlihat seperti data klien nyata tanpa alasan uji.
4. **Jangan commit ke `main`.** Kerja di branch `refinement/product-refinement-20261123`.
5. **Jangan klaim selesai tanpa bukti.** Setiap temuan butuh bukti: path+baris kode, atau output
   perintah nyata, atau response HTTP nyata. Hipotesis tanpa bukti ditandai `Unconfirmed Hypothesis`.
6. **Jangan `window.confirm()`/`alert()`** — dilarang di shell kiosk/PWA; pakai `ConfirmProvider`.
7. Bahasa laporan: **Bahasa Indonesia** (istilah teknis boleh Inggris).

## 4. Struktur deliverable

Setiap agent menulis temuannya sendiri ke file di `DOCS/refinement/` (lihat brief masing-masing),
dengan format temuan:

```
### [ID] <judul singkat>
- Severity: P0|P1|P2|P3
- Modul/Area: <nama modul>
- Lokasi: <path/file.tsx:baris>  (+ endpoint API bila ada)
- Langkah reproduksi: <langkah konkret>
- Expected vs Actual: <...>
- Root cause (sementara): <...>
- Agent owner: <atlas|muse|nova|forge|argus|titan|aegis|sage>
- Acceptance criteria: <kriteria lulus yang bisa diuji>
- Bukti: <perintah/keluaran/path bukti>
```

Severity: **P0** = kehilangan data/uang, kebocoran antar-tenant, crash pada alur kritis.
**P1** = fitur utama rusak/tidak bisa dipakai atau angka salah. **P2** = fungsi tidak lengkap,
UX menghambat. **P3** = polish/konsistensi visual.

## 5. Kontrak hasil (wajib dikembalikan ke NEXUS)

```
AGENT / TASK ID / STATUS / OBJECTIVE / ACTIONS COMPLETED / FILES CHANGED / TESTS EXECUTED /
TEST RESULTS / EVIDENCE / RISKS / BLOCKERS / NEXT ACTION
```

`STATUS: COMPLETED` tanpa bukti akan diperlakukan sebagai `IN_REVIEW` dan diverifikasi ulang oleh NEXUS.
Jika ada blocker, tulis `BLOCKED` + penyebab + keputusan yang dibutuhkan; lanjutkan pekerjaan lain.

## 6. Verifikasi standar (dipakai semua agent)

```bash
cd D:/Aplikasi/KADAI/kasir-pro
npx tsc --noEmit                 # tipe
npm run test:security            # 48 berkas uji aturan bisnis + keamanan
npx eslint .                     # lint
npx next build                   # build produksi (mahal, ~3-6 menit)
```

Untuk uji browser/HTTP lokal: `npx next dev -p 3000` (sudah berjalan: `http://localhost:3000`).

### 6.1 Harness sesi tanpa password (WAJIB dipakai ARGUS/TITAN)

```bash
cd D:/Aplikasi/KADAI/kasir-pro && set -a && . ./.env.local && set +a
T="$HOME/.kadai-refinement/tokens"          # DI LUAR repo — jangan pernah pindahkan ke dalam repo
node scripts/e2e/mint-sesi.mjs manager.resto@kadai.asia > "$T/manager.resto.txt"
```

Token siap pakai (7 peran, sudah dibuat): `superadmin`, `owner.resto`, `manager.resto`,
`kasir.resto`, `dapur.resto`, `gudang.resto`, `akuntan.resto`, plus `kasir.laundry`,
`operator.laundry`, `owner.laundry`. Pakai sebagai cookie `session=<isi file>`.
TTL 2 jam. **PITFALL:** token memuat `version = users.updatedAt`, jadi setiap UPDATE baris user
(mis. menyetel PIN) langsung membatalkan token lama → mint ulang setelah mengubah baris user.

### 6.2 PIN supervisor lokal

`KADAI_DEMO_PIN_SECRET` tidak ada di `.env.local`, jadi PIN hasil seed produksi tidak bisa dihitung.
Fixture lokal: `node C:/Users/User5/.kadai-refinement/tools/set-local-pin.mjs manager.resto@kadai.asia 111222`
(PIN `111222` untuk MANAGER Resto — terbukti `POST /api/auth/verify-pin` → 200; PIN salah → 403).
Cabang verifikasi: `src/lib/rbac/pin.ts` (ADMIN/MANAGER se-tenant, rate limit 10 percobaan/IP/10 menit).

### 6.3 Otorisasi per permintaan API

- Non-GET wajib `Origin` yang host-nya sama dengan `Host` (CSRF proxy), mis. `Origin: http://localhost:3000`.
- Header wajib menyerupai browser modern (UA Chrome 131). Tanpa itu sebagian endpoint menolak.
- `TIDAK ADA` `CRON_SECRET` di env lokal → `/api/cron/*` membalas **503 gagal-tertutup** (lihat
  `src/lib/cron-auth.ts`). Ini disengaja, bukan bug; jangan laporkan sebagai kerusakan.
- Gerbang tipe usaha: endpoint modul (laundry/kds/tables/catering) **403 "Modul ini tidak tersedia
  untuk jenis usaha toko Anda"** bila `store.businessType` tidak memuat modul itu — juga bukan bug.
  Untuk menguji modul vertikal, pakai token tenant yang sesuai (mis. `kasir.laundry@kadai.asia`).

## 7. Peta modul (ringkas)

- Publik/SaaS: `/`, `/fitur`, `/solusi`, `/harga`, `/demo`, `/hardware`, `/blog`, `/referral`,
  `/order/[token]` (self-order QR), `(auth)/login`, `(auth)/register`.
- Dashboard tenant: `/dashboard`, `/pos`, `/products`, `/inventory` (+restock/transfers/adjustments),
  `/sales`, `/shifts`, `/reports`, `/finance` (+`/finance/tax`), `/customers`, `/suppliers`,
  `/outlets`, `/units`, `/tables`, `/kds`, `/laundry`, `/catering`, `/activity-log`, `/profile`,
  `/settings`, `/demo-requests`, `/referrals`.
- Platform (SUPER_ADMIN): `/platform`, `/platform/owners`, `/platform/plans`,
  `/platform/subscriptions`, `/platform/bot`.
- API: 76 route di `kasir-pro/src/app/api/**/route.ts`; RBAC tunggal di `src/lib/rbac.ts`;
  isolasi tenant di `src/lib/tenant-scope.ts`.
