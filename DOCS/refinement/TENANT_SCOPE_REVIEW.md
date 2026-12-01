# TENANT_SCOPE_REVIEW — R-010 (audit isolasi tenant 10+ route tanpa `resolveTenantScope`)

- **Task**: KADAI-W1C-R010 (profil: aegis)
- **Repo/branch**: `kasir-pro` @ `refinement/product-refinement-20261123`
- **Dev server**: http://localhost:3000 (dipakai apa adanya; TIDAK di-restart)
- **Artefak bukti mentah**: `evidence/r010/probes.tsv`, `evidence/r010/raw/*.body.json`
- **Tanggal**: 2026-11-24 (WIB)
- **Mode**: audit read-only. Kode aplikasi TIDAK diubah (`git status --porcelain` → hanya `evidence/` baru milik task ini; tidak menyentuh `evidence/r001/`, `src/app/(dashboard)/finance/`, `catering/`, `searchable-select.tsx`, `tests/business-catalog.test.ts`).

---

## 0. Koreksi jumlah target (WAJIB dibaca)

Klaim brief/`LOGIC_AUDIT@LG-008` menyebut **10 route** tidak memanggil `resolveTenantScope`.
Hasil verifikasi ulang:

```
$ grep -rLn "resolveTenantScope" --include=route.ts src/app/api | wc -l
35
```

**Jumlah sebenarnya = 35 route**, bukan 10. Daftar 10 pada LG-008 adalah *subset terkurasi*
(7 "perlu tinjau lanjutan" + 3 "terkonfirmasi aman"), bukan daftar lengkap. Review ini mencakup
**seluruh 35** agar tidak ada route yang luput.

```
src/app/api/admin/seed-demo/route.ts
src/app/api/auth/demo-login/route.ts
src/app/api/auth/login/route.ts
src/app/api/auth/logout/route.ts
src/app/api/auth/register/route.ts
src/app/api/auth/session/route.ts
src/app/api/auth/verify-demo-code/route.ts
src/app/api/auth/verify-pin/route.ts
src/app/api/billing/invoices/[id]/route.ts
src/app/api/billing/invoices/route.ts
src/app/api/cron/billing-referral/route.ts
src/app/api/cron/daily-summary/route.ts
src/app/api/demo-requests/[id]/route.ts
src/app/api/demo-requests/route.ts
src/app/api/health/route.ts
src/app/api/laundry/track/route.ts
src/app/api/order/route.ts
src/app/api/platform/owners/[id]/route.ts
src/app/api/platform/owners/route.ts
src/app/api/platform/plans/[id]/route.ts
src/app/api/platform/plans/route.ts
src/app/api/platform/subscriptions/[storeId]/route.ts
src/app/api/platform/subscriptions/route.ts
src/app/api/profile/password/route.ts
src/app/api/profile/route.ts
src/app/api/public/plans/route.ts
src/app/api/referrals/[id]/route.ts
src/app/api/referrals/payouts/route.ts
src/app/api/referrals/register/route.ts
src/app/api/referrals/route.ts
src/app/api/settings/bot/route.ts
src/app/api/telegram/webhook/route.ts
src/app/api/uploads/products/route.ts
src/app/api/webhooks/payment/midtrans/route.ts
src/app/api/webhooks/payment/xendit/route.ts
```

Catatan metodologi: `resolveTenantScope` (`src/lib/tenant-scope.ts`) adalah SATU pola scoping;
tidak memanggilnya **tidak otomatis** berarti bocor. Banyak route aman karena berada di kategori
lain (super-admin-only, self-scoped, publik-by-design, atau shared-secret). Justru itu yang
dibuktikan per route di bawah.

---

## 1. Ringkasan vonis (35 route)

| Vonis | Jumlah | Route |
|---|---|---|
| **BOCOR** (kemampuan lintas-tenant, terbukti) | **1** | `uploads/products` |
| **PERLU-PERBAIKAN** (scoping lemah / fail-open, bukan read lintas-tenant penuh) | **3** | `auth/session`, `admin/seed-demo`, `order` |
| **AMAN** | **31** | sisanya |
| TOTAL | 35 | |

**Tidak ada route yang membocorkan *pembacaan* data milik tenant lain** ke pengguna tenant
(ADMIN/MANAGER/CASHIER) hanya dengan mengganti ID. Satu route (`uploads/products`) memberi
**kapabilitas destruktif lintas-tenant** (hapus file), tiga route punya scoping lemah.

---

## 2. Tabel vonis per route + bukti HTTP

Legenda kolom bukti = `probeID→HTTP status` (detail body di `evidence/r010/raw/<probeID>.body.json`
dan `evidence/r010/probes.tsv`). Sesi uji:
`TA`= ADMIN `owner.resto@kadai.com` (Resto, store `cmwt6tjny003qo45a4m05d5kw`) ·
`TB`= ADMIN `owner.sembako@kadai.com` (Sembako, store `cmwt6tmdl007xo45an9iwvond`) ·
`TA-mgr`/`TA-cash` · `SA`= `superadmin@kadai.asia` (tanpa storeId).
Catatan: semua metode non-GET memakai header `Origin: http://localhost:3000` (gate CSRF `src/proxy.ts:137`).

### 2A. PUBLIK-BY-DESIGN (tanpa sesi, dideklarasikan di `src/proxy.ts:64-80`)

| # | Route | Scope (file:line) | Param dikendalikan klien | own / foreign / not-found / no-auth | Vonis |
|---|---|---|---|---|---|
|1| `order/route.ts` | `:34` `table.outlet?.storeId ?? null` (dari QQ token server-side, bukan input) | `token` | P03→200 / — / P04→404 / P05→400 | **PERLU-PERBAIKAN** |
|2| `laundry/track/route.ts` | `:53-54` token/code+phone; `:92-94` 404 identik (anti-oracle) | `token`,`code`,`phone` | P07→404 / P08→404 / P06→400 | **AMAN** |
|3| `health/route.ts` | tanpa data tenant | — | P01→200 | **AMAN** |
|4| `public/plans/route.ts` | katalog global | — | P02→200 | **AMAN** |
|5| `auth/login/route.ts` | `:77` storeId dari user yang login | — | (tidak diprobe; butuh password) | **AMAN** |
|6| `auth/logout/route.ts` | hapus cookie | — | — | **AMAN** |
|7| `auth/register/route.ts` | dinonaktifkan 403 | — | O07→403 | **AMAN** |
|8| `auth/demo-login/route.ts` | `:97` storeId dari kode demo tervalidasi | `code`,`email` | M04→400 (kode salah) | **AMAN** |
|9| `auth/verify-demo-code/route.ts` | lookup kode demo | `code` | M05→400 | **AMAN** |
|10| `demo-requests/route.ts` | POST submit publik; GET `:super-admin` | `status`,`page` | S10→403 (tenant) | **AMAN** |
|11| `referrals/register/route.ts` | publik + rate-limit; tak ada oracle tenant | `code` | — | **AMAN** |

### 2B. SHARED-SECRET / SERVER-TO-SERVER (`src/proxy.ts:56-63`)

| # | Route | Scope (file:line) | Param klien | own/foreign/not-found/no-auth | Vonis |
|---|---|---|---|---|---|
|12| `cron/daily-summary/route.ts` | `CRON_SECRET`; fail-closed | — | C01→503 (tanpa secret) | **AMAN** |
|13| `cron/billing-referral/route.ts` | `CRON_SECRET`; fail-closed | `task` | C02/M10→503 | **AMAN** |
|14| `webhooks/payment/midtrans/route.ts` | signature Midtrans | body | C03→403 | **AMAN** |
|15| `webhooks/payment/xendit/route.ts` | callback token | body | C04→403 | **AMAN** |
|16| `telegram/webhook/route.ts` | secret header | body | C05→403 | **AMAN** |
|17| `admin/seed-demo/route.ts` | `:33-36` sesi ADMIN **ATAU** `X-Seed-Key` | — | O01→401 / O02/M06→401 | **PERLU-PERBAIKAN** |

### 2C. SUPER-ADMIN-ONLY (tidak ada isolasi tenant karena memang platform-level; tenant → 403)

| # | Route | Gate (file:line) | own/foreign/not-found/no-auth | Vonis |
|---|---|---|---|---|
|18| `billing/invoices/route.ts` | `:25`,`:56` SUPER_ADMIN_ROLES | S07→403 (tenant) | **AMAN** |
|19| `billing/invoices/[id]/route.ts` | SUPER_ADMIN | M08→403 | **AMAN** |
|20| `platform/owners/route.ts` | SUPER_ADMIN | S01/S14→403 | **AMAN** |
|21| `platform/owners/[id]/route.ts` | SUPER_ADMIN | S02→403; M11→404 (SA, id tak ada) | **AMAN** |
|22| `platform/plans/route.ts` | SUPER_ADMIN | S05→403 | **AMAN** |
|23| `platform/plans/[id]/route.ts` | SUPER_ADMIN | S06→403 | **AMAN** |
|24| `platform/subscriptions/route.ts` | SUPER_ADMIN | S03→403; S13→200 (SA) | **AMAN** |
|25| `platform/subscriptions/[storeId]/route.ts` | SUPER_ADMIN (`[storeId]`=id tenant B) | S04→403 | **AMAN** |
|26| `referrals/route.ts` | SUPER_ADMIN | S08→403 | **AMAN** |
|27| `referrals/[id]/route.ts` | SUPER_ADMIN | M09→403 | **AMAN** |
|28| `referrals/payouts/route.ts` | SUPER_ADMIN | S09→403 | **AMAN** |
|29| `demo-requests/[id]/route.ts` | SUPER_ADMIN | M07→403 | **AMAN** |
|30| `settings/bot/route.ts` | SUPER_ADMIN | S11→403; S12→200 (SA) | **AMAN** |

Catatan penting: route `platform/*`, `billing/*`, `referrals/*` **tidak butuh** `resolveTenantScope`
secara desain — hanya SUPER_ADMIN yang boleh masuk, dan SUPER_ADMIN memang mengelola semua tenant.
Penambahan `resolveTenantScope` justru akan **mematahkan** modul platform (fungsi itu menolak
SUPER_ADMIN dengan 403, lihat `src/lib/tenant-scope.ts:26-32`).

### 2D. SELF-SCOPED (berbasis identitas sesi sendiri)

| # | Route | Scope (file:line) | own/foreign/not-found/no-auth | Vonis |
|---|---|---|---|---|
|31| `profile/route.ts` | hanya `sessionUser.id` | A01→401 / A02(T A)→200 / A03(T B)→200 | **AMAN** |
|32| `profile/password/route.ts` | hanya `sessionUser.id` | M01→400 (verifikasi password gagal) | **AMAN** |
|33| `auth/session/route.ts` | `:14` **fallback `where: undefined`** | A04→401 / A05(T A)→200 / A06(T B)→200 / **A07(SA)→200 bocor** | **PERLU-PERBAIKAN** |
|34| `auth/verify-pin/route.ts` | `:25` `sessionUser.storeId` | bukan probe utama | **AMAN** |

### 2E. ROLE-GATED TAPI TIDAK TENANT-SCOPED

| # | Route | Scope (file:line) | own/foreign/not-found/no-auth | Vonis |
|---|---|---|---|---|
|35| `uploads/products/route.ts` | `:20`,`:68` hanya `INVENTORY_ROLES`; hapus by URL `:88` | M02→403 (cashier) / **M03→200 (mgr hapus URL apa pun)** | **BOCOR** |

---

## 3. Bukti probe mentah (potongan body nyata)

**A07 — `auth/session` fallback `where: undefined` (lead tambahan, TERKONFIRMASI).**
`src/app/api/auth/session/route.ts:13-14`:
```ts
const store = await prisma.store.findFirst({
  where: sessionUser.storeId ? { id: sessionUser.storeId } : undefined,   // :14
});
```
Sesi SUPER_ADMIN tidak punya `storeId` → `where: undefined` → `findFirst` mengembalikan **store
pertama di tabel (sembarang)**. Body nyata (A07→200):
```json
{"data":{"id":"cmwf9optl0000rufd7gscgru3","name":"Super Admin KADAI","email":"superadmin@kadai.asia",
"role":"SUPER_ADMIN","version":"2026-11-23T14:50:02.136Z","businessType":"FNB_CAFE",
"storeTier":"PRO_BUSINESS","storeName":"KADAI","storeId":"cmr9a8cjc0000pm3vwemmrvk2","outletId":null}}
```
→ Sesi tanpa `storeId` menerima identitas store `cmr9a8cjc0000pm3vwemmrvk2` ("KADAI") yang **bukan**
miliknya. Bandingkan A05 (TA→ storeName "Resto…") dan A06 (TB→ storeName "Toko Sembako…"):
untuk user tenant, `where` terisi sehingga benar. Bahaya = **fail-open**: setiap sesi yang kehilangan
`storeId` (super-admin, user legacy tanpa store, payload cookie cacat) menerima store arbitrer alih-alih
gagal. Yang **tidak** terjadi: endpoint tidak membocorkan sesi pengguna lain (payload = `...sessionUser`
milik pemanggil, bukan user lain). Dampak = kebocoran identitas store (name/tier/businessType) lintas-tenant
level rendah, bukan data transaksi. Verdict: **PERLU-PERBAIKAN**.

**M03 — `uploads/products` DELETE tanpa cek kepemilikan tenant (BOCOR, kapabilitas destruktif).**
`src/app/api/uploads/products/route.ts:61-90`: hanya cek `INVENTORY_ROLES`, lalu
`deleteProductImageByUrl(body.url)` — **tidak ada** verifikasi bahwa `body.url` milik store si pemanggil.
Probe (sesi **tenant A** MANAGER, URL file yang tidak ada):
```
DELETE /api/uploads/products   {"url":"/uploads/products/does-not-exist-zzzz-0000.png"}  → 200 {"success":true}
```
Body nyata: `{"success":true}`. Artinya endpoint menerima & mengeksekusi URL apa pun di namespace global
`/uploads/products/`. Jalur serang nyata: `/api/order` (publik, P03) mengembalikan field `image` produk —
siapa pun yang punya satu token QR meja tenant B dapat meng-enumerasi URL gambar produk tenant B, lalu
memanggil DELETE ini dengan sesi MANAGER tenant A → menghapus aset gambar tenant B. **Status hari ini:
LATEN** — `select count(*) from products where image is not null` = 0 (belum ada file gambar tersimpan),
sehingga dampak nyata belum terealisasi. Vonis tetap **BOCOR** (tidak ada otorisasi berbasis tenant).

**P03 — `order` (publik) mengembalikan produk tanpa scope tenant.**
`token=table-01` → 200, tetapi `restaurant_tables.outletId` **NULL untuk semua 5 meja** (tidak ada meja
ter-bind ke outlet), sehingga `storeId = null` dan query produk (`:49-54`, `storeId`) mengembalikan
**43 produk ber-`storeId` NULL** (katalog legacy: rokok, "minyak bensin", sample dimsum). Body:
```json
{"table":{"id":"cmw0o3c8k0009mw49wza1ufw8","tableNo":"Meja 01"},"store":{"name":"KADAI Indonesia",...},
 "products":[{"name":"in kretek",...},{"name":"Oolong Tea Imperial Pot",...}, ...]}
```
Ini **bukan** pembacaan lintas-tenant (tidak ada produk milik tenant lain yang terbaca), tetapi menu
dapat menyajikan produk **tanpa ikatan tenant**. Vonis: **PERLU-PERBAIKAN** (seharusnya 404/503 bila
meja tak ter-bind, atau produk diwajibkan ber-`storeId`). P04 (token ngawur)→404, P05 (tanpa token)→400
sudah benar.

**`admin/seed-demo` (kode, tidak dieksekusi).** `src/app/api/admin/seed-demo/route.ts:33-36`:
`viaAdminSession = hasRequiredRole(role, ADMIN_ONLY_ROLES)` — **ADMIN tenant apa pun** memenuhi syarat,
lalu `runDemoSeeding()` melakukan seeding **global lintas-tenant**. Tidak dieksekusi karena bersifat
tulis. O01/O02/M06 (tanpa sesi / CASHIER) → 401 (fail-closed benar). Vonis: **PERLU-PERBAIKAN**
(effect global dari peran tenant).

**Bukti AMAN kunci (gate bekerja dua arah):**
```
S07 GET /api/billing/invoices                (TA) -> 403 {"error":"Hanya Super Admin yang dapat melihat daftar tagihan"}
S14 GET /api/platform/owners                 (TA-mgr) -> 403
S04 GET /api/platform/subscriptions/<storeB> (TA) -> 403 {"error":"Hanya Super Admin yang dapat mengelola langganan"}
S13 GET /api/platform/subscriptions          (SA) -> 200 {"success":true,"data":[{"storeName":"KADAI Clean & Fresh Laundry",...}]}
M11 GET /api/platform/owners/does-not-exist  (SA) -> 404 {"error":"Akun owner tidak ditemukan"}
C02 POST /api/cron/billing-referral          (none) -> 503 {"error":"Cron dinonaktifkan: CRON_SECRET belum dikonfigurasi di server"}
C03 POST /api/webhooks/payment/midtrans      (none) -> 403 {"success":false,"message":"Invalid signature"}
```

---

## 4. Klasifikasi: PUBLIK-BY-DESIGN vs yang MEMANG bocor

**PUBLIK-BY-DESIGN (aman, sengaja tanpa login — terdaftar di `src/proxy.ts:64-80`):**
- `order` (menu QR meja) — aman *by design* untuk **read**: identitas tenant **diturunkan server-side**
  dari `qrToken` (bukan dari parameter klien), dan `POST` sudah dinonaktifkan (`order/route.ts:148-153`
  → 403). Tidak ada storeId yang bisa dikendalikan klien ⇒ tidak ada IDOR lintas-tenant.
- `laundry/track` — kredensial = `trackingToken` acak **atau** pasangan `jobCode`+`phone`; salah →
  404 **identik** dengan "tidak ada" (`:89-94`), jadi **bukan oracle** untuk memetakan resi tenant lain;
  `customerPhone` di-mask (`:134`).
- `health`, `public/plans` — tanpa data tenant sama sekali (P01/P02 → 200).
- `auth/login|logout|register|demo-login|verify-demo-code`, `demo-requests` (POST), `referrals/register`
  — gerbang masuk/kontak publik; tidak mengembalikan data tenant.

**BENAR-BENAR LEMAH/BOCOR (butuh perbaikan):** `uploads/products` (BOCOR), `admin/seed-demo`,
`auth/session`, `order` (lih. §3 & §5).

**Unconfirmed Hypothesis (TIDAK ada bukti, dinyatakan jujur):**
- Tabel `laundry_job_orders` **kosong** di DB dev ⇒ tidak ada data lintas-tenant untuk diuji langsung di
  `/api/laundry/track`; penilaian "AMAN" murni dari kode (gate kredensial + anti-oracle). Uji ideal:
  buat 1 job laundry di dua tenant, lalu probe `code`+`phone` salah-tenant → harap 404.
- Tidak ada file gambar tersimpan ⇒ dampak `uploads/products` masih laten; jika nanti ada gambar,
  severity naik efektif (lihat §5).

---

## 5. Rekomendasi perbaikan per route lemah (JANGAN diimplementasikan di sini — audit saja)

### SEC-010-01 — `auth/session` fallback `where: undefined` (LOW, CWE-639, OWASP A01)
- **Lokasi**: `src/app/api/auth/session/route.ts:13-21`, khusus `:14`.
- **Usul**: fail-closed alih-alih `findFirst` tanpa filter:
  ```ts
  const store = sessionUser.storeId
    ? await prisma.store.findUnique({ where: { id: sessionUser.storeId }, select: {...} })
    : null;                                  // tanpa storeId → jangan ambil store sembarang
  ```
  Lalu jangan menurunkan `storeId`/`storeName`/`storeTier` dari `store` bila `sessionUser.storeId`
  kosong (`:54-56`): biarkan `storeId: null`, `storeTier` default, `storeName` dari sesi saja.
- **Uji regresi** (`tests/`): (1) sesi ADMIN tenant A → `storeId`/`storeName` = tenant A; (2) sesi tanpa
  `storeId` (super-admin) → respons **tidak** memuat `storeId` tenant mana pun (`storeId` null/undefined),
  dan `store.fetch` memakai `findUnique` ber-filter (mock memastikan tidak ada `findFirst({where:undefined})`).

### SEC-010-02 — `uploads/products` DELETE/GET tanpa scope tenant (MEDIUM, CWE-639/CWE-862, OWASP A01)
- **Lokasi**: `src/app/api/uploads/products/route.ts:61-90` (DELETE), `:13-59` (POST).
- **Usul**: (1) simpan gambar di bawah prefix per-tenant (`/uploads/products/<storeId>/<file>`) dan
  tolak URL yang tidak berawalan `storeId` pemanggil; ATAU (2) verifikasi kepemilikan di DB sebelum
  `deleteProductImageByUrl` (gagalkan bila tidak ada produk ber-`image=url` **dan** `storeId` pemanggil);
  sesuaikan `validUploadUrl` (`src/app/api/_lib/access.ts`) untuk memvalidasi segmen `storeId`.
- **Uji regresi**: (1) MANAGER tenant A menghapus URL milik tenant B → **403/404**, file tenant B utuh;
  (2) MANAGER tenant A menghapus URL milik tenant A → 200; (3) CASHIER → 403 (sudah ada).

### SEC-010-03 — `admin/seed-demo` dapat dipicu ADMIN tenant (MEDIUM, CWE-269, OWASP A01)
- **Lokasi**: `src/app/api/admin/seed-demo/route.ts:33-36`.
- **Usul**: buang jalur `viaAdminSession` untuk peran tenant; izinkan hanya `X-Seed-Key` (env
  `SEED_ADMIN_SECRET`) **atau** `sessionUser.role === "SUPER_ADMIN"`. Seeding bersifat global ⇒ bukan
  wewenang tenant.
- **Uji regresi**: (1) ADMIN tenant → 401/403; (2) SUPER_ADMIN → 200; (3) header `X-Seed-Key` valid → 200;
  (4) tanpa keduanya → 401.

### SEC-010-04 — `order` menyajikan produk tanpa ikatan tenant bila meja tak ter-bind (LOW, CWE-284)
- **Lokasi**: `src/app/api/order/route.ts:34-37` + `:49-54`.
- **Usul**: bila `table.outlet?.storeId` null → `404` "meja tidak terkonfigurasi" (jangan query produk
  dengan `storeId: null`); dan/atau wajibkan `Product.storeId` non-null untuk produk menu.
- **Uji regresi**: meja tanpa outlet → 404 (bukan 200 + produk); meja ter-bind → hanya produk `storeId`
  meja itu.

### Tidak perlu ditambah `resolveTenantScope` (pernyataan tegas)
Route `platform/*`, `billing/invoices*`, `referrals*`, `demo-requests*`, `settings/bot` **bukan** kandidat
`resolveTenantScope`: mereka SUPER_ADMIN-only dan menolak tenant dengan 403 (bukti §3). Menambahkan
`resolveTenantScope` akan merusak fungsi tersebut (menolak SUPER_ADMIN, `tenant-scope.ts:26-32`).
Route publik-by-design (`order`, `laundry/track`, `health`, `public/plans`, auth publik) juga **tidak
boleh** diberi `resolveTenantScope` (akan memaksa login dan mematikan QR tracking/menu).
Kandidat penambahan scoping yang **tepat** hanyalah dua route tenant-opsional di SEC-010-02/-03, dan itu
bukan `resolveTenantScope` (yang berbasis sesi) melainkan **cek kepemilikan berbasis sumber daya**.

---

## 6. Cakupan

**Diperiksa**: 35/35 route `--include=route.ts` di `src/app/api` yang tidak memanggil `resolveTenantScope`;
pola benar (`src/lib/tenant-scope.ts`), gerbang sesi+CSRF (`src/proxy.ts`), CSRF helper
(`src/lib/security.ts:154-172`); probe HTTP nyata 53 permintaan (status + body) terhadap dev server hidup
dengan 5 sesi (TA ADMIN/MANAGER/CASHIER, TB ADMIN, SUPER_ADMIN).

**TIDAK diperiksa (dan alasan)**: (1) route di `src/app/api` yang **memang** memakai `resolveTenantScope`
(41 route lain — di luar scope R-010, sudah punya pola benar); (2) alur UI/dashboard (audit ini API-only);
(3) data `laundry_job_orders` lintas-tenant nyata — tabel kosong di DB dev; (4) komponen lain
(`src/app/api/_lib/*` selain `access.ts`). Tidak ada kode aplikasi yang diubah.

---

## 7. Blok hasil

```
AGENT: AEGIS
TASK ID: KADAI-W1C-R010
STATUS: COMPLETED
OBJECTIVE: Audit isolasi tenant 35 route src/app/api yang tidak memanggil resolveTenantScope; buktikan
           per route apakah tenant A bisa membaca/mengubah data tenant B via manipulasi parameter/ID.
ACTIONS COMPLETED:
  - Verifikasi ulang daftar: 35 route (bukan 10; LG-008 = subset). Dilaporkan.
  - Review kode 35 route + tenant-scope.ts + proxy.ts (CSRF/sesi) + security.ts.
  - 53 probe HTTP nyata via /c/Windows/System32/curl.exe ke localhost:3000 dgn 5 sesi multi-peran.
  - Menemukan tantangan CSRF (403) lalu mengulang dengan header Origin yang benar.
  - Menulis TENANT_SCOPE_REVIEW.md, SECURITY_FINDINGS.md, SECURITY_REPORT.md, REMEDIATION_PLAN.md.
FILES CHANGED: (tidak ada kode aplikasi) artefak baru:
  - kasir-pro/evidence/r010/probe.sh, probe2.sh, probes.tsv, raw/*.body.json (53 file)
  - kasir-pro/evidence/r010/TENANT_SCOPE_REVIEW.md, SECURITY_FINDINGS.md, SECURITY_REPORT.md, REMEDIATION_PLAN.md
  - D:/Aplikasi/KADAI/DOCS/refinement/TENANT_SCOPE_REVIEW.md (salinan deliverable)
TESTS EXECUTED: bash evidence/r010/probe.sh ; bash evidence/r010/probe2.sh ; grep -rLn "resolveTenantScope"
  --include=route.ts src/app/api ; docker exec postgres-dev psql (query read-only: tabel, user, store)
TEST RESULTS:
  - 35 route tanpa resolveTenantScope (bukan 10).
  - BOCOR=1 (uploads/products: M03 DELETE 200 {"success":true}); PERLU-PERBAIKAN=3 (auth/session A07
    fallback store arbitrer 200; admin/seed-demo kode; order P03 produk null-scope 200); AMAN=31.
  - Tidak ada route yang membaca data tenant lain ke sesi tenant (0 read-IDOR terbukti).
EVIDENCE:
  - evidence/r010/probes.tsv + evidence/r010/raw/*.body.json
  - A07->200 body: {"...","storeName":"KADAI","storeId":"cmr9a8cjc0000pm3vwemmrvk2"} (fallback where:undefined)
  - M03->200 body: {"success":true} (DELETE URL apa pun, sesi MANAGER tenant A)
  - P03->200 body: produk storeId=null tampil di menu QR
  - S01-S11/S14/M07-M09 -> 403 (tenant diblok dari modul platform); S12/S13 -> 200 (SA)
RISKS:
  - uploads/products: kapabilitas hapus lintas-tenant (laten; 0 gambar tersimpan saat ini).
  - auth/session: fail-open bila storeId hilang.
  - admin/seed-demo: efek global dari peran tenant.
BLOCKERS:
  - laundry_job_orders kosong -> tak bisa bukti cross-tenant live pada laundry/track (dinilai dari kode).
  - Tidak ada file gambar -> dampak uploads/products belum terealisasi (dinilai dari kode + probe 200).
NEXT ACTION:
  - Serahkan rekomendasi SEC-010-01..04 ke NEXUS untuk ditugaskan ke FORGE (implementasi) + uji regresi.
  - (Opsional) Buat fixture 2 tenant utk laundry/track & 1 gambar produk agar uji lintas-tenant jadi live.
```
