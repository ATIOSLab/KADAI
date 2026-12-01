# KADAI REFINEMENT — PROGRESS

Sumber koordinasi tunggal: **NEXUS** (profil `default`). Terakhir diperbarui: 24 Nov 2026, 08:20 WIB.

## Status fase

| Fase | Isi | Status |
|---|---|---|
| 0 | Repository discovery & baseline | **SELESAI** → `BASELINE.md` |
| 1 | Audit produk menyeluruh | **SELESAI** → `PRODUCT_AUDIT.md` (ATLAS-01, 42 KB) |
| 2 | Penyatuan design system | **SELESAI** → `DESIGN_SYSTEM_AUDIT.md` + `DESIGN_SYSTEM_SPEC.md` (MUSE-01) |
| 3 | Refinement backend & logika bisnis | AUDIT SELESAI → `LOGIC_AUDIT.md` (FORGE-03, 8 temuan, 0×P0/P1) |
| 4 | Uji user journey nyata (browser) | BELUM MULAI |
| 5 | Security, performa, infrastruktur | BELUM MULAI |
| 6 | Loop fix-verify-review | BELUM MULAI |

## Baseline yang sudah terbukti (Phase 0)

- Commit baseline `527dd48`, branch kerja `refinement/product-refinement-20261123`.
- `npx tsc --noEmit` **lulus**; `npm run test:security` **291/292 lulus** (1 gagal: B-01 uji usang modul `tables` FNB_WARUNG); `eslint` **1 error + 264 warning** (B-02/B-03).
- Dev server berjalan: `http://localhost:3000` (Next 16.4.5 + Turbopack, PID 23952, env `.env.local`, DB `postgres-dev`/`db_kadai`).
- **Harness uji lokal aktif** (dipakai ARGUS/NEXUS):
  - Token sesi 7 peran dimint tanpa password via `scripts/e2e/mint-sesi.mjs`, disimpan di
    `C:\Users\User5\.kadai-refinement\tokens\<role>.txt` — **di luar repo**, tidak akan ter-commit.
  - Terbukti: `GET /api/products` → MANAGER 200, CASHIER 200, anon 401, SUPER_ADMIN 403 (RBAC benar).
- E2E HTTP suite (`scripts/e2e/regression-*.py`) belum dijalankan: butuh build produksi + `KADAI_TOKEN_*` + `KADAI_PIN` + `KADAI_CRON_SECRET`.

## Backlog awal (dari baseline, sebelum audit ATLAS/MUSE masuk)

| ID | Sev | Judul | Owner | Status |
|---|---|---|---|---|
| B-01 | P2 | Uji `tables` masih mengharapkan `FNB_WARUNG` (implementasi sudah benar) | forge/nova | OPEN |
| B-02 | P2 | Lint error `react-hooks/set-state-in-effect` di `searchable-select.tsx:70` | nova | OPEN |
| B-03 | P3 | 264 lint warning (`no-explicit-any`, unused import) | nova/forge | OPEN |
| B-04 | P1 | Jalankan & hijaukan E2E HTTP suite lokal (butuh build produksi + secret uji) | titan | OPEN |

## Log batch

- **Batch 0** (NEXUS, 23–24 Nov): recon repo, npm ci, baseline tsc/test/lint, branch kerja,
  dokumentasi konteks misi, start dev server, buat harness token 7 peran. Output: `BASELINE.md`,
  `_MISSION_CONTEXT.md`.
- **Batch 1** (24 Nov): delegasi ATLAS-01 (audit produk) + MUSE-01 (audit design system) — paralel 2.
  - **MUSE-01 SELESAI** → `DESIGN_SYSTEM_AUDIT.md` (30 temuan: 3×P1, 13×P2, 13×P3, 1×P4) +
    `DESIGN_SYSTEM_SPEC.md` + bukti `evidence/muse/` (15 screenshot pada 390×844 / 834×1112 /
    1440×900 + `metrics.json` + `capture.mjs`).
  - **Review NEXUS atas MUSE-01 (verifikasi independen, bukan percaya klaim):**
    - `ui/table.tsx` dipakai **0×** ✔ ; `<table>` mentah di **21** file `src/app` ✔ ;
      `<h1>` inline di **tepat 10** berkas dashboard (daftar cocok persis) ✔ ;
      `PageHeader` dipakai di **23** berkas ✔ ; badge status inline **50** berkas ✔.
    - Koreksi: temuan "POS kosong / tidak bisa jualan" dari screenshot **BUKAN bug**. Probe sendiri
      (Playwright + sesi MANAGER Resto) → `/pos` status 200, `/api/products` 200 (8 KB, kategori +
      produk tampil), empty-state tidak muncul. Screenshot MUSE memakai cookie yang tidak cocok
      tenant-nya. Bukti: `evidence/nexus/pos-probe-mobile.png`.
    - Temuan tambahan milik NEXUS: `window.confirm()` mentah masih dipakai di
      `src/app/(dashboard)/catering/page.tsx:958` (menembus `ConfirmProvider`) → P2.
      Placeholder pencarian POS terpotong di 390px (`product-search.tsx:198`) → P3.
      Dev-mode CSP tanpa `unsafe-eval` memicu error konsol React (dev saja) → P3.
- **Batch 1b** (24 Nov): **FORGE-03** (audit backend & logika bisnis → `LOGIC_AUDIT.md`) selesai 05:20 WIB
  (durasi 11.731 s) → 8 temuan berbukti, 0×P0/P1, `npm run test:security` 291/292 (sisa 1: B-01 uji usang
  FNB_WARUNG), + uji langsung idempotency penjualan, void ganda 409, isolasi tenant 404, bawah-bayar CASH.
- **Batch 2 — VERIFIKASI DELEGASI PROFIL** (24 Nov, permintaan Kapten). Bukti mentah:

| Task | Subagent ID | Delegation ID | Profil yang diminta | Profil yang BENAR-BENAR jalan | Status | Bukti rute |
|---|---|---|---|---|---|---|
| KADAI-ATLAS-01 (audit produk) | `sa-0-ee999b45` | `deleg_d7af348e` | atlas | **default (tanpa SOUL)** | completed | `route_request: {}` |
| KADAI-MUSE-01 (audit design) | `sa-1-027b4a68` | `deleg_d7af348e` | muse | **default (tanpa SOUL)** | completed | `route_request: {}` |
| KADAI-FORGE-03 (audit logika) | `sa-0-3a85cc5a` | `deleg_6963ad1b` | forge | **default (tanpa SOUL)** | completed | `route_request: {}` |
| KADAI-VERIFY-PROFILE-01 | `sa-0-385ad82e` | `deleg_449dee3f` | sage | **default (tanpa SOUL)** | completed | `route_request: {}` |
| PROBE-ROUTE-ARGUS | `sa-0-18001cae` | `deleg_0101fe2e` | argus | **argus (SOUL dimuat)** | completed 08:06 | `route_request: {"profile":"argus"}` |

  - **Akar masalah (terbukti, bukan dugaan):** pada 5 delegasi pertama, objek task yang dikirim TIDAK memuat
    kunci `profile` (dibuktikan dari `messages.tool_calls` di `state.db`: keys = `context, goal,
    output_schema`). Karena itu plugin `profile_routes` mengembalikan rute kosong → anak berjalan di rute
    induk: prompt = prompt NEXUS (24.463 char, tanpa persona spesialis), `billing_provider: custom`.
    Penyebabnya: skema `delegate_task` di sesi ini ter-pin saat sesi dibuat, yaitu sebelum parameter
    `profile` tersedia (plugin ter-registrasi ulang 02:53 & 04:13).
  - **Bukti bahwa rute profil BEKERJA setelah perbaikan** (probe `argus`): `HERMES_HOME=C:\Users\User5\
    AppData\Local\hermes\profiles\argus` di env anak; system prompt anak 21.853 char dibuka dengan
    `# ARGUS — SENIOR SOFTWARE QA & TEST AUTOMATION ENGINEER (NEXUS ENGINEERING)`; `billing_provider:
    9router-proxy` (config profil, bukan config delegasi induk).
  - **Konsekuensi & keputusan:** 3 audit sudah dijalankan anak tanpa persona — isinya tetap dipakai karena
    sudah/bisa diverifikasi NEXUS sendiri (klaim MUSE sudah dicek ulang, 1 temuan dikoreksi). SEMUA delegasi
    berikutnya wajib lolos **Gate 0** (cek `resumable_subagents.route_request` memuat `profile` sebelum
    hasil dipercaya). Prosedur tersimpan di skill `engineering-orchestration`.

## Blocker

- Tidak ada blocker keras. Catatan: `KADAI_DEMO_PIN_SECRET` & `CRON_SECRET` tidak ada di `.env.local`
  lokal → sebagian uji PIN/cron E2E akan di-skip atau butuh nilai uji yang harus dibuat lokal
  (bukan dari produksi).
- Dua anak (ATLAS-01, MUSE-01) mencoba menjalankan `npx next dev -p 3000` sendiri → `EADDRINUSE` karena
  dev server NEXUS sudah jalan. Tidak merusak hasil, tapi brief berikutnya wajib menyebut
  "dev server sudah jalan di localhost:3000, jangan start sendiri" (tercatat di skill).

## Batch 3 — MASTER BACKLOG (ATLAS-02, rute profil AKTIF)

- **KADAI-ATLAS-02** `sa-0-db967755` / `deleg_0514b9a6` / profil **atlas** (Gate 0: `route_request:
  {"profile":"atlas"}`, `billing_provider: 9router-proxy`) → `MASTER_BACKLOG.md` 33.003 B, 264 baris,
  selesai 11:22:58 (3.515 s).
- **Angka diverifikasi ulang oleh NEXUS** (parse mandiri file, bukan percaya klaim anak): 62 baris backlog,
  ID unik **R-001..R-062** tanpa gap/duplikat; severity **P1=5 · P2=27 · P3=30 · P0=0**; wave
  **W1=13 · W2=28 · W3=21**; 60/62 baris menyebut token sumber `PA/DS/LG/B` (2 sisanya = temuan NEXUS,
  sumber `PROGRESS.md`); owner nova=30 · forge=18 · muse=5 · atlas=3 · titan=3 · sage=2 · aegis=1 · argus=0.
- **Diskrepansi yang ATLAS angkat, saya selesaikan dengan hitung ulang per-ID:**
  - `PRODUCT_AUDIT.md`: 23/23 temuan berlabel → **P1=1 · P2=10 · P3=12** (ringkasan internal dokumen
    "P2=9/P3=13" **salah**; pakai label per-temuan).
  - `DESIGN_SYSTEM_AUDIT.md`: 30/30 berlabel → **P1=3 · P2=12 · P3=15** (ringkasan internal "P2=16/P3=11"
    **salah**).
  - `LOGIC_AUDIT.md`: label per-temuan (dibaca langsung dari dokumen) = **P0=0 · P1=0 · P2=4** (LG-001,
    LG-003, LG-005, LG-006) · **P3=4** (LG-002, LG-004, LG-007, LG-008) → konsisten dengan klaim FORGE
    "0×P0/P1". Catatan penting: temuan P2 di sini **dorman** (belum ada tenant memakai pajak inklusif),
    jadi urgensinya di bawah P1 klien/UI meski dampaknya uang. Fix-nya tetap menunggu KD-1/KD-2.
  - Hitung `<table>` mentah: beda scope (MUSE 23 / NEXUS 21 di `src/app` / ATLAS 24 di `src`) → scope resmi
    ditetapkan `src/app`.
- **15 butir butuh keputusan Kapten** (KD-P1..P5, KD-1..4, KD-D1..D6 — diverifikasi: 15 kode unik
  `KD-*` di §5) yang memblokir **16 ID**: R-002/003/004/005/006/007/008/019/022/025/028/034/039/043/052/060.
  Dua item Wave 1 yang **tidak** bergantung keputusan sudah
  dilempar: R-011 (uji usang `FNB_WARUNG`) → argus, R-012 (lint error `searchable-select.tsx:70`) → nova.

## Batch W1-B2 — eksekusi + verifikasi NEXUS (24 Nov 2026)

Dilempar: R-011 → argus (`sa-0-6d5641b9`), R-012 → nova (`sa-1-e37917a9`); keduanya Gate 0 lulus
(`route_request` berisi profil, billing `9router-proxy`).

| ID | Hasil pekerja | Verifikasi NEXUS (independen, saya jalankan sendiri) |
|---|---|---|
| R-011 | Uji **USANG**, bukan regresi produk. Perbaikan hanya di `tests/business-catalog.test.ts` (+3/−1 + komentar alasan); kode produksi tidak disentuh. | `npm run test:security` → **292 pass / 0 fail** (sebelumnya 291/1). Diff dibaca; commit `2d3eac7` memang sengaja mengubah `business-catalog.ts:445`. **LULUS** |
| R-012 | Reset `query` dipindah dari `useEffect` ke event handler `handleOpenChange` (`searchable-select.tsx` +15/−3); error gate sebenarnya (di berkas lain) ikut dibereskan (+8/−2). | `npx eslint . -f json` → **0 error / 263 warning** (sebelum 1 error/264); rule `react-hooks/purity` = **0**. `npx tsc --noEmit` exit 0. Diff dibaca: satu jalur reset, autofocus tetap di effect tanpa setState. **LULUS (statis)** |

**Premis brief yang salah (dikoreksi, terbukti):** B-02/PA-023 menyebut `searchable-select.tsx:70` sebagai
*error* pengunci gate lint. Kenyataannya `eslint.config.mjs:12` menyetel rule itu `"warn"`; satu-satunya
*error* adalah `react-hooks/purity` di `src/app/(dashboard)/catering/page.tsx:196` (`Date.now()` saat
render). `BASELINE.md` + baris R-012 di `MASTER_BACKLOG.md` sudah dianotasi ulang. Hunk
`catering/page.tsx` **dipertahankan** (perlu agar gate hijau, 1 hunk minimal, semantik setara) dan dicatat
sebagai butir baru **R-063**.

**Perintah uji kanonik:** `npm run test` **tidak ada** di `package.json` (brief saya keliru) → pakai
`npm run test:security` (memuat `business-catalog.test.ts`) + `test:referral` + `test:bot`; total permukaan
uji repo **301 uji hijau** (klaim argus, log tersimpan di `kasir-pro/evidence/r011/`).

**Sisa verifikasi (jujur):** uji perilaku dropdown di browser **belum tuntas**. Harness browser mentok di
`Memuat halaman...` pada `/pos` (6× reload + 36 s tunggu; juga di sesi terpisah) sementara HTTP langsung
dengan token manager yang sama memberi `/api/products` **200** dan `/pos` **200**, dan pada sesi harness
sebelumnya grid produk + keranjang + pemicu `FIFO Otomatis` (`aria-haspopup="dialog"`) sempat ter-render.
Jadi tersangka = harness, bukan aplikasi/perbaikan. Penutup celah: login manual di `http://localhost:3000`
lalu cek dropdown "Batch Stok" → ketik → pilih → buka lagi (input harus kosong).

## Batch W1-C — dilempar (24 Nov 2026)

| ID | Prioritas | Spesialis | Subagent | Gate 0 |
|---|---|---|---|---|
| R-001 (gate otorisasi `/finance` untuk ACCOUNTANT, konsisten dengan RBAC pusat) | P1 | forge | `sa-0-a65875e7` | LULUS (`route_request: {"profile":"forge"}`) |
| R-010 (audit isolasi tenant 10 route tanpa `resolveTenantScope`, vonis + bukti HTTP) | P3 | aegis | `sa-1-5fefdbe8` | LULUS (`route_request: {"profile":"aegis"}`) |

Dilempar lewat `deleg_f4e0fa35`. Catatan insiden: percobaan pertama (`deleg_1b28ce71`) saya kirim **tanpa key
`profile`** (profil hanya disebut di dalam teks goal) → Gate 0 menunjukkan `route_request: {}` untuk kedua
anak; keduanya di-stop lalu dilempar ulang dengan key `profile`. Pelajaran sudah ditulis ke skill
`engineering-orchestration` (Gate 0 dijalankan di turn yang sama dengan dispatch). Sisa Wave 1 yang belum
dilempar: R-009 (sage, butuh indeks unik komposit `(tenantId, idempotencyKey)` — menunggu slot) dan R-013
(P1, E2E lokal, butuh build di port cadangan agar `.next` dev server tidak tertimpa).

## Batch W1-C — hasil + verifikasi NEXUS (24 Nov 2026)

| ID | Hasil pekerja | Verifikasi independen NEXUS (saya jalankan sendiri) | Vonis |
|---|---|---|---|
| R-001 | Gate klien `/finance` diganti `canAccessPath("/finance", user?.role)` dari `@/lib/rbac`; `rbac.ts` **tidak** diubah (1 berkas, +9/−4) | `npx tsx -e` langsung ke `src/lib/rbac.ts`: ACCOUNTANT → `true`, CASHIER → `false` (gate klien & middleware kini fungsi yang sama). Live: `GET /finance` ACCOUNTANT **200** (62.120 B), CASHIER **307 → /pos**; `tax-summary` ACC **200** / CASH **403** / anon **401**; `grep -n ADMIN finance/page.tsx` = NO MATCH | **LULUS** |
| R-010 | Audit **35** route (bukan 10 — daftar LG-008 ternyata subset) + 53 probe; hasil: **1 BOCOR**, **3 PERLU-PERBAIKAN**, **31 AMAN**; 4 artefak + salinan `DOCS/refinement/TENANT_SCOPE_REVIEW.md` (22.181 B) | Reproduksi sendiri dua temuan teratas: **SEC-010-01** DELETE `/api/uploads/products` (+Origin) → INVENTORY **200 `{"success":true}`**, MANAGER **200**, ACCOUNTANT **403** (hanya gate peran; sumber `product-image.ts:65-78` memang `rm -f` tanpa cek tenant); **SEC-010-02** token `superadmin@kadai.asia` (storeId NULL) → `GET /api/auth/session` memuat store tenant sembarang (`storeId cmr9a8cjc0000pm3vwemmrvk2`, `storeName KADAI`) | **LULUS** |

**Koreksi atas klaim aegis:** "0 gambar tersimpan" **salah** — `public/uploads/products/` berisi **3 berkas nyata** (44.530 B masing-masing). Yang benar: `select count(image) from products` = **0**, jadi ketiga berkas itu **yatim** (tidak dirujuk produk mana pun) → dampak SEC-010-01 laten hari ini, tetapi berkas fisiknya memang bisa dihapus peran INVENTORY/MANAGER tenant mana pun. Catatan mekanisme: tanpa `Origin`/`Referer` cocok, middleware CSRF membalas **403** — penghalang untuk serangan dari browser, bukan untuk klien non-browser (saya menembusnya hanya dengan menambahkan header `Origin`).

**Severity yang saya tetapkan atas bukti tambahan:** SEC-010-01 = **P2** (destruktif lintas-tenant; naik ke P1 begitu ada gambar yang benar-benar dirujuk produk produksi). SEC-010-02 = **P3** — saya cek DB: **hanya `SUPER_ADMIN`** yang `storeId` NULL, jadi ini konteks salah untuk peran platform, bukan kebocoran ke tenant lain; naik prioritas bila ada peran tenant yang `storeId` NULL (mis. saat alur pendaftaran).

**Batch W1-D dilempar** (`deleg_58b4e356`, Gate 0 lulus): fix SEC-010-01+02 → **forge** `sa-0-c0f1618f`; R-013 (E2E lokal) → **titan** `sa-1-9a51728f`.

## Verifikasi NEXUS atas temuan severity tertinggi (independen, sumber-level)

| Temuan | Klaim | Bukti yang saya periksa sendiri | Vonis |
|---|---|---|---|
| PA-001 (P1) | ACCOUNTANT diblokir dari `/finance` | token ACCOUNTANT segar → `GET /api/finance/tax-summary` **200** (2.127 B), `GET /api/reports` **200**; `src/lib/rbac.ts:29,57-58` izinkan ACCOUNTANT; gate klien `finance/page.tsx:269-270` hanya ADMIN/MANAGER (blokir di baris 629) | **TERKONFIRMASI** |
| PA-002 (P2) | Filter outlet gagal senyap 403 | `src/app/api/outlets/route.ts:19,46,118,222` = `ADMIN_MANAGER_ROLES`; klien menelan error `kds/page.tsx:86`, `reports/page.tsx:133` (`.catch(() => {})`) | **TERKONFIRMASI** |
| PA-003 (P2) | Struk multi-tenant selalu cetak "KADAI" | hardcode `storeName: "KADAI"` di `sales/[id]/page.tsx:255,554,604` + `checkout-dialog.tsx:279,394,442` | **TERKONFIRMASI** |
| DS-006 (P1) | Dua konvensi `<h1>` halaman | hitung ulang: `<h1>` inline di **tepat 10** berkas dashboard, `PageHeader` di **23** berkas | **TERKONFIRMASI** |

## Batch W1-D — hasil + verifikasi NEXUS (25 Nov 2026)

Batch `deleg_58b4e356` (forge `sa-0-c0f1618f` = SEC-010-01/02; titan `sa-1-9a51728f` = R-013). Semua klaim dijalankan ULANG oleh NEXUS; laporan lengkap: `DOCS/refinement/W1D_VERIFICATION.md`, skrip + log mentah: `kasir-pro/evidence/nexus-verify/`.

| Item | Verifikasi independen NEXUS | Vonis |
|---|---|---|
| SEC-010-02 `auth/session` | token `superadmin@kadai.asia` → `GET /api/auth/session` **200**: `storeId null`, `storeName null`, `store null`; token tenant → store miliknya + objek `store` | **LULUS** |
| SEC-010-01 `DELETE /api/uploads/products` | tenant apotek DELETE berkas grosir → **403**, berkas **PRESENT**; pemilik DELETE → **200**, berkas **ABSENT**; berkas `legacy` tanpa prefiks storeId → **403** (fail-closed); ACCOUNTANT → **403** | **LULUS di endpoint itu** |
| R-013 E2E (titan) | `bash evidence/r013/jalankan-lokal.sh` dijalankan NEXUS → **exit 0**; vonis 17/10/1/26/13 LULUS, **0 GAGAL**, 4 SKIP (env: 3 cek cron + 1 cek PIN) — klaim 67/0/4 **direproduksi** | **LULUS** |
| Triase "403 `/api/laundry/*` = gerbang jenis usaha" | probe: tenant `FNB_RESTAURANT` → **403** "Modul ini tidak tersedia untuk jenis usaha toko Anda"; tenant `LAUNDRY` → **200**; katalog `src/lib/business-catalog.ts:128-135` | **BENAR (by design)** |
| Gate mutu | `npx tsc --noEmit` **exit 0**; `npm run test:security` **294 pass / 0 fail** (292 baseline + 2 uji regresi W1-D) | **LULUS** |

**TEMUAN BARU — R-068 / SEC-010-05 (P2): fix SEC-010-01 bisa ditembus lewat jalur produk.** Penghapusan gambar produk juga terjadi di `src/app/api/products/[id]/route.ts:193-195` (dan jalur DELETE produk) memakai nilai `image` dari DB yang tidak divalidasi kepemilikannya (`validators/product.ts:13` = string bebas). PoC NEXUS (nyata): tenant apotek `PUT /api/products/cmwt6tj0a002jo45akir1x2m2` body `{"image":"<URL berkas store grosir>"}` → **200**, lalu `PUT {"image":null}` → **200** dan berkas store grosir **TERHAPUS**. Pelajaran: **memvalidasi kepemilikan di endpoint penghapus saja tidak cukup bila nilai tersimpan (URL gambar) dipercaya di jalur tulis lain** — validasi harus di sumber tulis (POST/PUT) dan/atau di fungsi hapus. Uji regresi W1-D berbasis regex sumber → tidak menangkap kelas bug ini; uji perilaku wajib.

**Batch W1-E dilempar** (`deleg_aa893326`, Gate 0 lulus): (1) SEC-010-05 → **forge** `sa-0-e5b77132`; (2) R-066 `admin/seed-demo` → **forge** `sa-1-8326930c`. Sisa: R-067 (`order` tanpa meja, butuh keputusan produk: tolak pesanan tanpa meja vs scopekan) dan R-009 (indeks unik) belum dilempar.

## Batch W1-E — hasil + verifikasi NEXUS (25 Nov 2026)

Batch `deleg_aa893326` selesai (2× forge, 12.028 s). Laporan verifikasi lengkap: `DOCS/refinement/W1E_VERIFICATION.md`; skrip + log mentah: `kasir-pro/evidence/nexus-verify/w1e/`.

| Item | Verifikasi independen NEXUS (skrip NEXUS sendiri, 20/20 PASS) | Vonis |
|---|---|---|
| SEC-010-05 tulis lintas-tenant | APOTEK `POST /api/products` & `PUT /api/products/cmwt6tj0a002jo45akir1x2m2` dengan `image` = URL berkas grosir → **403** | **LULUS** |
| SEC-010-05 hapus lintas-tenant (inti R-068) | **State pra-fix dipaksa di DB** (produk apotek menunjuk berkas grosir) → apotek `PUT {image:null}` **200** tetapi **berkas grosir TETAP ADA** → gerbang hapus bekerja sendiri | **LULUS** |
| SEC-010-01 tetap tertutup | apotek `DELETE /api/uploads/products` URL grosir → **403**, berkas utuh | **LULUS** |
| Bentuk URL | `https://contoh.test/x.jpg` → **400**; berkas legacy `oip-*.jpg` → **403** (lolos bentuk, gagal kepemilikan = fail-closed), berkas utuh | **LULUS** |
| Jalur sah | GROSIR pasang berkas sendiri **200** → kosongkan **200**, berkas miliknya terhapus | **LULUS** |
| R-066 gate seed-demo | anon **401**, ADMIN tenant **403**, MANAGER tenant **403** (seeder tidak jalan; snapshot DB identik), SUPER_ADMIN **500** (env `KADAI_DEMO_PASSWORD`/`PIN_SECRET` absen di dev = prasyarat, bukan otorisasi) | **LULUS** |
| Gate mutu (NEXUS jalankan sendiri) | `npx tsc --noEmit` **exit 0**; `npm run test:security` **299 pass / 0 fail** (292 → +2 W1-D → +3 SEC-010-05 → +2 R-066); tidak ada commit baru (HEAD `37089b2`), tak ada yang ter-stage | **LULUS** |

**Audit pemanggil (NEXUS):** 3/3 pemanggil `deleteProductImageByUrl` (uploads:111, products/[id]:211 & :292) kini bergerbang kepemilikan; satu-satunya pemanggil `saveProductImage` (uploads:52) mengirim `scope.storeId`. Tidak ada jalur tak-terjaga tersisa.

**Risiko sisa:** (1) berkas legacy tanpa prefiks storeId kini fail-closed bila dirujuk produk (DB hari ini **0 produk ber-image** → dampak nol); (2) seeder demo tidak bisa jalan di dev tanpa env tersebut; (3) **R-067** (`/api/order` tanpa meja → 43 produk lintas store) masih terbuka dan butuh keputusan produk; (4) **R-009** (indeks unik) belum; (5) uji lama masih berbasis regex sumber → arahkan uji baru ke perilaku.

---

## Keputusan tertutup + rencana tuntas (NEXUS, 26 Nov 2026)

Kapten memerintahkan **"lanjutkan sampai selesai semuanya"** → seluruh butir §5 `MASTER_BACKLOG.md` (KD-*) dan butir §3 yang menggantung **diputuskan NEXUS** di bawah delegasi otoritas, dan dicatat mengikat di **`DOCS/refinement/DECISIONS.md`**. Ringkasan: KD-1/KD-2 laba kotor & peredaran bruto kanonik (tanpa PB1, termasuk service charge); KD-4 helper `calculateGrossProfit` dipertahankan sebagai satu-satunya rumus; KD-P1 QR self-order = **katalog menu saja** (POST tetap 403); KD-P2 `/register` = form demo dengan label jujur; KD-P3 hapus produk = ADMIN+MANAGER; KD-P4 baca outlet = semua peran tenant (tulis tetap ADMIN/MANAGER); KD-P5 struk mencetak nama toko tenant; KD-P6 meja tanpa cabang → **400**; KD-D1..D6 (satu aksen merek, semantik status lewat token, densitas tabel kasir vs laporan, radius 12/10/9999, tabel mobile = scroll ber-affordance, token WhatsApp resmi).

**Batch W1-F dilempar** (`deleg_d40f6c40`, 2× forge, area berkas terpisah):
| Task | Item | Isi |
|---|---|---|
| `sa-0-9fd29807` KADAI-W1F-MONEY | R-005, R-006, R-007, R-060 | Satu helper laba kotor kanonik di semua jalur (simpan/KPI/grafik/pajak), laporan aditif, bruto tanpa PB1 saat inklusif; uji perilaku di `tests/finance-profit-canon.test.ts` |
| `sa-1-f209cce6` KADAI-W1F-SCOPE | R-002, R-067, R-004 | Baca outlet untuk semua peran tenant (konstanta `TENANT_READ_ROLES` diotorisasi NEXUS), meja tanpa cabang → 400 fail-closed, QR tetap katalog-only; uji di `tests/outlets-read-access.test.ts` + `tests/order-scope.test.ts` |

**Rencana gelombang sisa (menuju "selesai semuanya"):** W1-G = R-008 refund (forge) + R-009 indeks unik (sage) · W2-A heading/metadata (R-014, R-026, R-027) · W2-B target sentuh & aria (R-015, R-016, R-050, R-051, R-054) · W2-C token & utilitas merek di `globals.css` (R-028, R-052, R-053, R-055 — muse) · W2-D primitif badge/button/kartu (R-017, R-018, R-047, R-048, R-056) · W2-E warna & tabular-nums (R-019, R-020, R-021, R-043, R-044, R-045, R-046) · W2-F primitif tabel/select/kartu KPI + mobile scroll (R-022, R-023, R-024, R-025) · W2-G kontrak fetch & error (R-030, R-031, R-038, R-041) · W2-H dialog/notifikasi/CTA ganda (R-029, R-035, R-036, R-037) · W2-I laundry (R-032, R-033) · W2-J register/harga/laporan kasir (R-034, R-040, R-058) · W2-K katalog vertikal + gate hapus produk (R-039, R-059) · W3-A lint & `any` (R-042, R-049, R-057, R-061) · W3-B CSP dev + tutup E2E `exit` code (R-062, R-013 sisa).

---

## Batch W1-F — hasil + verifikasi NEXUS (26 Nov 2026)

Batch `deleg_d40f6c40` selesai (2× forge, 6.077 s). Laporan verifikasi lengkap: **`DOCS/refinement/W1F_VERIFICATION.md`**; skrip + log mentah NEXUS: `kasir-pro/evidence/nexus-verify/w1f/`.

| Item | Verifikasi independen NEXUS | Vonis |
|---|---|---|
| R-005/R-006/R-007/R-060 (KD-1/KD-2/KD-4) | Helper kanonik dipanggil langsung: eksklusif **12.640 / 10.640**, inklusif PB1 10% **100.000 / 70.000**; cross-check SQL vs API `tax-summary` Nov: bruto **5.859.600**, PB1 585.900, laba **1.074.600**; bruto lama (subtotal+service) = 5.859.000 → selisih **600 = Σ pembulatan**; 0 baris DB menyimpang dari rumus kanonik; aditif KPI = grafik = Σ per-transaksi (Δ=0) | **LULUS** |
| R-002 (KD-P4) | Probe HTTP hidup: CASHIER/KITCHEN/INVENTORY/ACCOUNTANT **200**, ADMIN/MANAGER **200**, SUPER_ADMIN **403**, anon **401**, POST non-ADMIN/MANAGER **403**, POST ADMIN/MANAGER lolos gerbang → 400 validasi | **LULUS** |
| R-067 (KD-P6) | Meja tanpa cabang → **400** + pesan "cabang"; token salah **404**; tanpa token **400**; **kontrol positif**: meja diikat sementara ke outlet → **200** dengan 5 produk scope outlet, dikembalikan → 400. Produk aktif `storeId` NULL = **40** (angka benar, backlog menulis 43) | **LULUS** |
| R-004 (KD-P1) | `POST /api/order` **403** (dengan & tanpa `Origin`); halaman katalog-only (gerbang handler + bukti render worker) | **LULUS** |
| Gate mutu (NEXUS jalankan sendiri) | `npx tsc --noEmit` **exit 0**; `npm run test:security` **316 pass / 0 fail / exit 0**; probe HTTP **22 PASS / 0 FAIL** | **LULUS** |

**Koreksi proses penting:** (a) klaim task SCOPE "2 fail pre-existing di `pos-integrity.test.ts`" adalah **artefak balapan** — kedua task paralel dan task MONEY sedang menyunting berkas itu; tree final 0 fail, tidak ada pekerjaan uji tersisa. (b) 3 berkas uji baru (`finance-profit-canon`, `outlets-read-access`, `order-scope`) **tidak** di-wire ke `test:security` oleh worker (package.json di luar izin mereka) → **NEXUS memasukkannya** ke gate (backup `package.json.nexus-bak`); tanpa ini perlindungan regresi W1-F tidak pernah dieksekusi. (c) Dev server :3000 mati saat kedua worker berjalan (mereka benar melaporkan; dilarang menyalakan) → NEXUS menghidupkan sendiri lalu menjalankan probe HTTP yang mereka tidak bisa lakukan.

**Risiko sisa setelah W1-F:** (1) tidak ada transaksi PB1 **inklusif** tarif>0 di DB dev → jalur inklusif terbukti di level modul, bukan E2E HTTP; (2) render hidup `/order/[token]` belum diuji di browser; (3) uji lama masih sebagian berbasis regex sumber.

## Batch W1-G — hasil + verifikasi NEXUS (27 Nov 2026)

Batch `deleg_e285ac9d` selesai (forge + sage, 19.445 s). Laporan verifikasi lengkap: **`DOCS/refinement/W1G_VERIFICATION.md`**; skrip + log mentah NEXUS: `kasir-pro/evidence/nexus-verify/w1g/`.

| Item | Verifikasi independen NEXUS | Vonis |
|---|---|---|
| R-008 / KD-3 (refund membalik SETTLE) | Angka DB diukur ulang sendiri: tier STARTER→**FREE**, langganan ACTIVE→**CANCELLED** (dijejak, tidak dihapus), lead 19800/99000→**0/0**, komisi asli di invoice **tetap 19800**, entri lawan **−19800** `KOMPENSASI-INV-202611-0001`. Kontrol HTTP NEXUS: refund ke-2 **200 `alreadyRefunded:true`** & state identik sebelum/sesudah; refund invoice PENDING **409 `INVOICE_NOT_SETTLED`**; anon **401**; owner tenant **403**; tenant demo **0 invoice/0 langganan** | **LULUS** |
| R-009 (idempotensi per-tenant) | Indeks global **hilang** / komposit `(storeId, idempotencyKey)` **ada**; **1 kunci dipakai di 2 toko berbeda** (mustahil di bawah indeks lama); **kontrol negatif** toko sama+kunci sama → `duplicate key … sales_storeId_idempotencyKey_key`; **2 kontrol positif** (toko beda / kunci beda) diterima; migrasi dijalankan dari DB bersih terpisah (33 migrasi OK) | **LULUS** |
| Gate mutu (NEXUS jalankan sendiri) | `npx tsc --noEmit` **exit 0**; `npm run test:security` **336 pass / 0 fail / 0 skipped / exit 0** (316 → +13 `refund-reversal` +7 `idempotency-scope`) | **LULUS** |

**Koreksi proses penting:** (a) penghalang `tsc` yang dilaporkan **kedua** worker (exit 1/2) nyata dan **berasal dari artefak probe NEXUS sendiri** (`evidence/nexus-verify/w1f/canon-probe.mts`, TS5097) → diperbaiki di akar: `tsconfig.json` `exclude: [..., "evidence"]`; percobaan `allowImportingTsExtensions` dibatalkan karena memunculkan 9× `TS2578`. (b) Dua berkas uji baru **tidak** di-wire worker (package.json di luar izin) → NEXUS memasangnya ke `test:security`. (c) `tests/idempotency-scope.test.ts` **skip diam-diam tanpa `DATABASE_URL`** (4 uji perilaku) — di gate env tersedia sehingga **0 skipped**; jalankan manual tanpa env = proteksi semu. (d) `npx prisma migrate dev` tidak bisa dipakai karena **drift DB dev pra-ada** (3 migrasi teraplikasi tanpa folder + tabel `*_bak_purge20261122`) → sage memakai `migrate deploy` + verifikasi di DB bersih terpisah; NEXUS menerima jalur itu, drift tetap utang teknis.

**Risiko sisa setelah W1-G:** (1) pemulihan `stores.tier` bergantung snapshot → invoice SETTLE pra-perubahan tidak memulihkan tier (dev: 0 kasus); (2) `ReferralLead.status` sengaja tetap `SUBSCRIBED`; (3) fallback `rollback-period` bisa salah koreksi bila langganan diperpanjang tagihan lain; (4) drift migrasi DB dev; (5) cabang 409 idempotensi praktis tak terjangkau (defensif); (6) refund tidak menyentuh pembayaran/provider (murni pembukuan internal).

**Status Wave 1:** R-001…R-009, R-011, R-060, R-063…R-068 tertutup & terverifikasi. Tersisa **R-010** (tinjauan lanjutan 35 route tanpa `resolveTenantScope`) dan **R-012** (lint `react-hooks/purity` + warning `set-state-in-effect`) sebelum Wave 2 (heading/metadata, target sentuh, token merek, primitif UI, kontrak fetch, katalog vertikal, lint & `any`).

## Batch W2 putaran 1 — hasil + verifikasi NEXUS (27 Nov 2026)

Unit `deleg_96319ab6` (2 task leaf, paralel, area berkas eksklusif). Laporan penuh: `DOCS/refinement/W2AB_VERIFICATION.md`.

| Task ID | Profil | ID | Hasil worker | Verifikasi independen NEXUS |
|---|---|---|---|---|
| `KADAI-W2-POS-A11Y` | nova | R-015, R-016 | kontrol POS + chip filter ≥40px; `<h1>` tunggal | **TERVERIFIKASI**: ukur ulang sendiri (desktop 17 kontrol min **40,00 px**/0 sisa; mobile 19 kontrol min 32 px/**1 sisa** = `Tutup` di `cart.tsx`) + `h1` tunggal "Terminal Kasir POS" di kedua viewport |
| `KADAI-W2-DIALOG-ERR` | forge | R-029, R-031, R-035 | dialog aplikasi menggantikan `window.confirm`; feedback kegagalan request | **TERVERIFIKASI (live)**: klik "Batalkan Pesanan" → dialog in-app, penghitung dialog native **0/0/0/0**, DB tak berubah (`BOOKED`); injeksi **500** `/api/outlets` → `/kds` menampilkan "Filter cabang tidak tersedia" |

**Gate:** `npx tsc --noEmit` exit 0 · `npm run test:security` **355 pass / 0 fail / 0 skipped / exit 0** (336 → +8 `pos-touch-targets` +11 `dialog-and-error-feedback`, keduanya di-wire NEXUS).

**Bukti NEXUS:** `kasir-pro/evidence/nexus-verify/w2/` — `measure-pos.mjs` + `measure-desktop.json`/`measure-mobile.json`, `interact-r029.mjs` + `interact-r029.json` + 3 PNG, `interact-w2.mjs` + `interact-w2.json` (bukti injeksi 500 KDS).

**Keterbatasan jujur yang dikonfirmasi:** R-031 hanya 1 dari 5 titik terbukti live (KDS); 4 lainnya sumber + uji perilaku. Hidrasi React 19 dev di harness browser worker memang gagal karena CSP memblokir `unsafe-eval` — NEXUS mengakalinya dengan Chrome sistem (headless baru) via CDP, bukan dengan mengklaim palsu.

**ID baru:** **R-069 (P1)** — tombol `Tutup` panel keranjang POS (`cart.tsx`) masih 32 px di mobile; satu-satunya kontrol POS < 40 px yang tersisa.

**Status Wave 2:** 6 dari 28 ID tertutup + terverifikasi (R-015, R-016, R-027, R-029, R-031, R-035). Sisa 22 ID dijadwalkan bergelombang dengan pemisahan berkas ketat; item lintas-halaman (R-017 78 badge, R-030 16 halaman `fetch`) berjalan sendirian. Item otoritas Kapten: **R-039** (RBAC hapus produk) & **R-034** (label `/register`).

## Batch W2 putaran 2 — hasil + verifikasi NEXUS (27 Nov 2026)

Unit `deleg_28add31e` (2 task leaf, paralel, area berkas eksklusif). Laporan penuh: `DOCS/refinement/W2CD_VERIFICATION.md`.

| Task ID | Profil | ID | Hasil worker | Verifikasi independen NEXUS |
|---|---|---|---|---|
| `KADAI-W2-H1-CONVENTION` | nova | R-014, R-021 | 10 halaman memakai komponen `PageHeader` kanonik (+prop opt-in `dark` untuk KDS) | **TERVERIFIKASI (live)**: pengukur CDP NEXUS sendiri — **10/10 halaman tepat 1 `<h1>`, semuanya di dalam `[data-page-header]`**, kelas identik di 9 permukaan terang (30px/700); R-021 warna menyimpang (`lab(7.78…)`) → kanonik `lab(1.7697…)` |
| `KADAI-W2-API-FEEDBACK` | forge | R-041, R-036, R-037 | amplop `jsonError` konsisten di `api/sales`, notifikasi pisahkan gagal vs kosong, CTA ganda `platform/owners` dihapus | **TERVERIFIKASI (live)**: HTTP sendiri → 400 `VALIDATION_ERROR`+`details`, 404 `PRODUCT_NOT_FOUND`; **R-036 dibuktikan LIVE** (injeksi 500 → "Gagal memuat notifikasi"+`Coba lagi` yang benar-benar mengulang request; 200-kosong → "Belum ada notifikasi"); `/platform/owners` **tepat 1** CTA "Tambah Owner" |

**Gate:** `npx tsc --noEmit` exit 0 · `npm run test:security` **367 pass / 0 fail / 0 skipped / exit 0** (355 → +12 `page-heading-convention` + `api-error-envelope`, di-wire NEXUS).

**Bukti NEXUS:** `kasir-pro/evidence/nexus-verify/w2b/` — `measure-h1.mjs` + `h1-owner.json`/`h1-super.json`, `r036-live.mjs` + `r036-live.json` + 2 PNG, `count-cta.mjs` + `r037-live.json` + `r037-owners-live.png`, `probe-A/B/C/D*.json`.

**Klaim worker yang dipatahkan:** worker menyatakan R-036 tidak bisa dibuktikan live (alasan CSP/eval) — **salah**: dengan `Fetch.fulfillRequest` CDP, tiga keadaan notifikasi terbukti live. Ini kedua kalinya klaim keterbatasan alat dikoreksi pengukuran mandiri (lihat juga R-031 putaran 1). Aturan operasional: **klaim "tidak bisa diukur" wajib diuji balik sebelum diterima.**

**Anomali jujur:** satu percobaan `POST /api/sales` (keranjang kosong) menyertakan `details.paymentType` yang menyesatkan; **tidak terulang** pada 2 percobaan identik → dicatat, tidak dijadikan temuan.

**Kebersihan:** hanya 13 berkas tugas + 2 uji baru berubah pasca 11:20; berkas terlarang (`rbac.ts`, `catering/page.tsx`, `confirm-dialog.tsx`, `searchable-select.tsx`, `tsconfig.json`) mtime tidak maju; klaim "revert terkontrol lalu dipulihkan" konsisten dengan isi akhir berkas.

**Status Wave 2:** **11 dari 28 ID** tertutup + terverifikasi (+R-014, R-021, R-036, R-037, R-041). Putaran 3 berjalan (`deleg_65312066`): **R-018** (nova — tiga peta warna status → satu sumber) + **R-028** (muse — utilitas merek `globals.css`). Catatan roster: R-055 (`globals.css` dead-code ber-off-brand) menyentuh berkas yang sama dengan R-028 → jalankan setelahnya, jangan bersamaan.

## Batch W2 putaran 3 — hasil + verifikasi NEXUS (27 Nov 2026)

Unit `deleg_65312066` (2 task leaf, paralel, area berkas eksklusif: komponen status vs `globals.css`). Laporan penuh: `DOCS/refinement/W2E_VERIFICATION.md`.

| Task ID | Profil | ID | Hasil worker | Verifikasi independen NEXUS |
|---|---|---|---|---|
| `KADAI-W2-STATUSMAP` | nova | R-018 | tiga peta warna status (`ui/badge.tsx:12-20`, `shared/status-badge.tsx:6-13`, `shared/stat-card.tsx:32-38`) → satu modul kanonik `src/lib/status-colors.ts` (13 varian, varian gelap opt-in) | **TERVERIFIKASI**: probe paritas buatan NEXUS (`evidence/nexus-verify/w2e/parity-probe.ts`) membandingkan peta dari `git HEAD` vs keluaran modul → **46/46 lulus, 0 gagal** (20 entri kelas byte-per-byte identik + 26 cek struktural, tanpa `dark:` bocor ke default). Bukti live: string kelas kontigu ada di SSR 5 halaman; computed style badge emerald/ember di dokumen hidup sesuai nilai lama |
| `KADAI-W2-BRANDPALETTE` | muse | R-028 | 5 titik di `globals.css` (`glow-orange`, `glow-blue`, `gradient-primary/secondary/success`) dari hex off-brand → token merek | **TERVERIFIKASI**: token & utilitas ter-emit di CSS dev; computed live NEXUS via CDP Chrome sistem → `gradient-primary` = `rgb(234,88,12) → rgb(251,146,60)` (#EA580C→#FB923C), `gradient-secondary` = `#020617 → #1E293B`, `gradient-success` = `#10B981 → 80% black`, token ember/glow/slate/success persis kanonik. Grep off-brand di CSS ter-emit & `globals.css` = **0** |

**Gate:** `npx tsc --noEmit` exit 0 · `npm run test:security` **385 pass / 0 fail / 0 skipped / exit 0** (370 → 385; +15 = 10 `status-color-source` + 5 `brand-utility-palette`, kedua uji di-wire NEXUS).

**Pitfall gate (wajib):** tanpa `DATABASE_URL` dari `.env.local`, 4 uji `tests/idempotency-scope.test.ts` **skip diam-diam** dan gate tetap exit 0 (370→381 pass). Jalankan selalu dengan `set -a && . ./.env.local && set +a`.

**Dampak visual R-028 terukur:** kelima utilitas merek itu **0 pemakai** di `src/` (kode mati, sejalan R-055) → perubahan warna belum mengubah tampilan pengguna; nilainya menghapus bom waktu off-brand sebelum dipakai ulang.

**Temuan baru NEXUS (residu jujur):**
- **R-070 (P2)** — peta status→kelas **ke-4** masih hidup di `src/lib/catering.ts` (`CATERING_STATUS_STYLES`, 6 status, kelas mentah `bg-indigo-50`/`bg-sky-50`/`bg-rose-600`). Berkas itu di luar izin tugas R-018, jadi sengaja tak disentuh → janji "satu sumber kebenaran status" belum utuh untuk `cateringStatus`.
- **R-071 (P3)** — `globals.css:284` `.neo-table td { color: #0F172A }` literal off-palet.
- **Penajaman:** token `--color-accent-purple` (`globals.css:30`, `#8B5CF6`) **dipakai** di `pos/checkout-dialog.tsx:47` & `lib/activity-log-presenter.ts:65` → dimasukkan ke lingkup R-019. `.glow-blue` kini bernilai oranye (Glow) → nama kelas menyesatkan, masuk R-055. `--chart-3/#34d399` & `--chart-5/#a78bfa` = palet data-viz, dinyatakan **intent** bukan pelanggaran.

**Bukti NEXUS:** `kasir-pro/evidence/nexus-verify/w2e/` — `parity-probe.ts` + `old_*.tsx` (sumber HEAD), `live-r028.mjs` + `live-r028-computed.json`, `w2e-parity.txt`. SSR live: `w2e/{dashboard,products,sales,inventory,reports}.html` (sesi di-mint via `scripts/e2e/mint-sesi.mjs`, token [REDACTED]).

**Status Wave 2:** **13 dari 28 ID** tertutup + terverifikasi (+R-018, R-028). Putaran 4 dijalankan: `deleg_5a01c7a5` — **R-023 + R-026** (nova, KADAI-W2-KPI-TITLE) dan **R-030 + R-033 + R-038** (forge, KADAI-W2-APIFETCH). Sisa antrean Wave 2: R-017, R-019, R-020, R-022, R-024, R-025, R-032, R-040, R-069 (R-034 & R-039 ditahan untuk keputusan Kapten).

## Batch W2 putaran 4 - hasil + verifikasi NEXUS (27 Nov 2026)

Unit `deleg_5a01c7a5` (2 task leaf paralel, area eksklusif: kartu KPI dashboard vs 16 halaman `fetch`). Laporan penuh: `DOCS/refinement/W2F_VERIFICATION.md`.

| Task ID | Profil | ID | Hasil worker | Verifikasi independen NEXUS |
|---|---|---|---|---|
| `KADAI-W2-KPI-TITLE` | nova | R-023, R-026 | cangkang kartu KPI dashboard pindah ke primitif kanonik `Card` (`neo-card`) + komponen lokal `KpiCard`; `dashboard/layout.tsx` baru sebagai server wrapper `metadata.title` | **TERVERIFIKASI (live, probe sendiri `evidence/nexus-verify/w2f/live-r023.mjs`)**: 6 kartu identik - tinggi **130.5px**, radius **12px**, padding **16px**, angka **20px**, label **10px**, ikon **36px/14px**, gap grid **14px**; `document.title` = `Dashboard Eksekutif | KADAI` (SSR + CDP). Radius 18->12px = maksud R-023 (permukaan kartu dashboard menyatu dengan `Card` kanonik) |
| `KADAI-W2-APIFETCH` | forge | R-030, R-033, R-038 | 16 `page.tsx` pindah ke `apiFetch`/`ApiError` (44 `fetch(` mentah -> 0); 4 blok catch `customers` memakai `ApiError`; `laundry.fetchJobs()` melempar + menampilkan pesan saat `success:false` | **TERVERIFIKASI**: grep NEXUS `fetch(` = **0** di 16/16 berkas, diff +404/-576; probe R-033 dijalankan ulang NEXUS -> `HTTP 200 + success:false` membuat pesan galat muncul; `git diff` membuktikan `err.message` mentah dan `data.error || ...` hilang dari `customers` |

**Gate:** `npx tsc --noEmit` exit 0 - `npm run test:security` **385 tests / 385 pass / 0 fail / 0 skipped / exit 0** (jumlah uji tetap 385; 4 uji `idempotency-scope` yang sebelumnya skip kini benar-benar jalan karena env dimuat) - uji baru worker **13/13** (`kpi-card-consolidation` 8 + `apifetch-migration` 5).

**Intervensi NEXUS di gate (wajib dibaca):** `tests/dialog-and-error-feedback.test.ts` menuntut literal `if (!r.ok) throw new Error` di `kds`/`finance/tax`/`reports` - literal itu memang hilang di `kds` dan `finance/tax` karena jaminannya pindah ke `src/lib/api.ts:67` (diuji `tests/api-fetch.test.ts`). Asersi diperbarui DAN diperkuat (tambahan larangan `fetch(` mentah tanpa penjaga eksplisit), bukan dilonggarkan. **Pitfall baru:** pola `apiFetch\(` GAGAL cocok pada pemanggilan bergenerik `apiFetch<T>(url)` - pakai `apiFetch\b`.

**Kebersihan:** hanya berkas dalam allowlist berubah - mtime batch 4: `summary-cards.tsx` 15:21, `dashboard/layout.tsx` 15:23, uji baru 15:14/15:27; `globals.css` (12:31, batch 3), `app/page.tsx` (06:36), `scripts/**` (11:25) tidak tersentuh. Klaim worker soal amplop `error` berbentuk objek yang bisa tampil mentah **dipatahkan**: grep `error: {` di `src/app/api/**` = 0 berkas (semua string).

**Temuan baru NEXUS (residu jujur):** **R-072** (6 `fetch` mentah di 4 halaman lain), **R-073** (`apiFetch` dan amplop `success:false`), **R-074** (halaman lain tanpa `metadata.title`), **R-075** (dua komponen kartu KPI - butuh keputusan desain).

**Status Wave 2:** **18 dari 28 ID** tertutup + terverifikasi (R-023, R-026, R-030, R-033, R-038 masuk). Putaran 5 dijalankan: `deleg_a96c5d3b` - (a) **R-069 + R-050 + R-051 + R-054** target sentuh & `aria-label`; (b) **R-017 + R-070** 78 badge inline ke `Badge`/`StatusBadge` + peta status catering ke modul kanonik. Sisa: R-019, R-020, R-022, R-024, R-025, R-032, R-040 + R-072..R-075 (R-034 & R-039 tetap ditahan untuk Kapten).

## Batch W2 putaran 5 - hasil + verifikasi NEXUS (27 Nov 2026)

Unit `deleg_a96c5d3b` (2 task leaf paralel, profil `nova`; **tidak ada area berkas yang bertabrakan** - target sentuh/aria di `layout|pos|dashboard` vs sapuan badge di halaman lain). Laporan penuh: `DOCS/refinement/W2G_VERIFICATION.md`.

| Task ID | Profil | ID | Hasil worker | Verifikasi independen NEXUS |
|---|---|---|---|---|
| `KADAI-W5-TOUCH-TARGETS` | nova | R-069, R-050, R-051, R-054 | 14 patch: `cart.tsx` Tutup/Kosongkan/Diskon → `min-h-10`; sidebar nav 36→40 + logo 28→40 + Keluar 32→40; quick-action dashboard 32→40; 4 `aria-label` di `pos/page.tsx` + toggle kisi/daftar bernama | **4/4 PASS.** Tombol `Tutup` terukur **40,00 × 58,88 px @390×844** dan panel benar-benar tertutup (top 844, live CDP); sidebar **15 item, min=maks 40 px** @1280×800; 3 quick-action **40 px**; AX tree `/pos` **0 tombol bernama kosong**; kontrol <40 px di `/pos` (keranjang kosong) **0/17** |
| `KADAI-W5-BADGE-STATUSMAP` | nova | R-017, R-070 | 33 baris badge → `statusColorClasses()` di 16 berkas; `catering.ts` → modul kanonik; `STATUS_COLORS_EXT` +21 varian; uji baru 8 butir | **R-070 PASS penuh** (catering.ts **0 literal warna**, 6 status via `statusColorClasses`, `STATUS_COLORS` tetap 13 kunci, 6 nilai **byte-identik**). **R-017 SEBAGIAN**: 42→9 baris di 16 berkas (0 baris badge; 9 sisa non-badge), tetapi repo-wide masih **39 baris inline di luar modul kanonik** → **R-076** |

**Bukti tampilan badge tidak berubah (3 lapis, diukur NEXUS sendiri):** (1) dari 35 pasangan literal-lama ↔ kelas kanonik, **0 pasangan** berisi token warna yang tidak termuat utuh di peta kanonik - 12 kasus yang tampak berbeda semuanya nirubah (`text-primary` ≡ `text-[#EA580C]` = `--primary` di `globals.css`; `hover:bg-amber-100` dihapus saat `bg` memang amber-100; border 200 tanpa utilitas lebar); (2) 16 pasangan disuntik ke DOM hidup (span lama vs span kanonik, 10 properti warna/border/dekorasi) → **0 selisih**; (3) `tests/status-color-source.test.ts` golden **10/10**, 5 nada chip landing + caution + success byte-identik, 3 badge tier pelanggan (PLATINUM/GOLD/SILVER, tak ter-render fixture) **byte-identik** (`bg-slate-900 text-white`, `bg-amber-100 text-amber-900 border-amber-300`, `bg-slate-200 text-slate-800`).

**Gate:** `npx tsc --noEmit` **exit 0** - 2 berkas uji baru putaran 5 (`tests/touch-and-aria.test.ts`, `tests/badge-primitive-migration.test.ts`) **16/16 pass** - `npm run test:security` **414 tests / 414 pass / 0 fail / 0 skipped / exit 0** (60 berkas uji; naik dari 385 karena 2 berkas uji baru ter-wire + uji putaran 4).

**Kebersihan:** berkas sumber yang berubah tepat daftar yang diklaim (7 berkas inti + 14 halaman/komponen badge); mtime berkas zona terlarang (`globals.css`, `components/ui/**`, `components/shared/**`, `pos/cart-item.tsx`, `lib/api.ts`, `prisma/**`) tetap dari putaran sebelumnya - tidak tersentuh; `evidence/nexus-verify/**` hanya ditulis NEXUS.

**Temuan baru NEXUS (residu jujur):** **R-076 (P2)** - 39 baris kelas palet mentah inline di luar modul kanonik (±20 badge/pil nyata; sisa permukaan tabel/panel/ikon), butuh keputusan desain MUSE untuk zona gelap KDS; **R-077 (P3)** - sisa kontrol <40 px terukur: navbar "Ciutkan navigasi" 32 & "Buka notifikasi" 36 (semua halaman desktop), `cart-item.tsx` @390×844 (FIFO 32, qty ± 28, input 28, X 20), `customers/page.tsx` @1280×800 **17/36** kontrol <40 px (5 chip tier 32 + 10 tombol baris `h-7`=28).

**Status Wave 2:** **21 dari 28 ID** tertutup + terverifikasi (R-069, R-050, R-051, R-054, R-070 masuk; R-017 sebagian). Sisa 7 ID + residu **R-072...R-077** (6 baru dari putaran 4-5). Putaran 6 diarahkan ke: (a) R-076 bersama keputusan MUSE, (b) R-077 target sentuh lanjutan, (c) R-072/R-073/R-074 (fetch mentah + amplop `apiFetch` + `metadata.title`), (d) R-075 komponen KPI duplikat.
