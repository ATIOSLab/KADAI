# PRODUCT_AUDIT.md — Audit Produk Menyeluruh KADAI

**Agent:** ATLAS (Product Manager, tim NEXUS)
**Task ID:** KADAI-ATLAS-01
**Branch:** `refinement/product-refinement-20261123`
**Repo:** `D:\Aplikasi\KADAI` · **App:** `kasir-pro/` (Next.js 16.4.5 + Prisma 6.19.3)
**Tanggal audit:** 24 Nov 2026
**Metode:** audit read-only (rg + pembacaan file). Tidak ada file source aplikasi yang diubah. Semua klaim berbukti path:baris / output perintah; hipotesis tak terbukti ditandai `Unconfirmed Hypothesis`.

---

## 1. Ringkasan Eksekutif

KADAI adalah SaaS POS multi-tenant yang **cukup matang pada lapisan data & keamanan**, namun memiliki **inkonsistensi pada lapisan UI/UX, beberapa fitur yang tampil namun non-fungsional, dan penanganan error yang tidak seragam**. Arsitektur berlapisnya rapi dan telah diverifikasi secara langsung:

- **Gerbang keamanan terpusat nyata dan kuat** di `kasir-pro/src/proxy.ts` (middleware Next 16): CSRF (Origin==Host) untuk non-GET `/api`, allowlist halaman/API publik, revalidasi identitas ke DB tiap request (role/isActive/version), `canAccessPath()` per-halaman (fail-closed), serta gerbang vertikal (`isRouteAvailableForBusinessType`, fail-closed) untuk modul spesifik-vertical (tables/kds/catering/laundry). RBAC terpusat di `src/lib/rbac.ts` (gerbang tunggal, 7 peran).
- **Otorisasi API konsisten**: 76 route API. Pengecekan role/tenant dilakukan di route handler (mis. `hasRequiredRole`, `assertFinanceAccess`, `SALES_READ_ROLES`), ditambah gerbang sesi di proxy. **Tidak ditemukan** endpoint API dari route dashboard tanpa proteksi (kandidat `NO-AUTH?` diverifikasi satu per satu; `/api/demo-requests` & `/api/demo-requests/[id]` ada di allowlist publik proxy — untuk POST lead — **tetapi** GET/PATCH melakukan cek `SUPER_ADMIN_ROLES` sendiri → **bukan kebocoran PII**).
- **Tidak ada TODO/FIXME/HACK** di `src` (`(0 hasil)`), tidak ada `href="#"`, tidak ada `onClick` kosong, tidak ada `console.log` di `.tsx`.

**Masalah nyata yang ditemukan** justru dari **duplikasi logika otorisasi di sisi klien yang melenceng dari RBAC pusat** (1 temuan P1), **bug branding multi-tenant pada struk** (P2), **filter yang gagal senyap (403)** untuk peran non-ADMIN_MANAGER (P2), dan **fitur QR Self-Order yang tampil tetapi dinonaktifkan** (P2).

### Angka audit

| Metrik | Nilai |
|---|---|
| Halaman diaudit (`page.tsx`) | **50** (32 dashboard + 1 POS + 2 auth + 15 publik/marketing) |
| Route API diaudit (`route.ts`) | **76** |
| Modul/area dinilai | **31** |
| Layout (`layout.tsx`) | 8 |
| Fungsi ekspor React | 32 |
| Temuan **P0** | **0** |
| Temuan **P1** | **1** |
| Temuan **P2** | **9** |
| Temuan **P3** | **13** |
| **Total temuan** | **23** |

> **Catatan penting:** 0 temuan P0 **bukan** berarti aplikasi bebas risiko — berarti tidak ditemukan bukti kehilangan data/uang, kebocoran antar-tenant, atau crash pada alur kritis dalam cakupan yang diperiksa. Isolasi tenant (semua query memakai `storeId`/`outlet.storeId` dari sesi) dan gerbang otorisasi terverifikasi kuat.

### Status klaim kontrak
- **AGENT:** atlas · **STATUS:** SELESAI (audit) · **OBJECTIVE:** audit menyeluruh + backlog terprioritas (tercapai)
- **TESTS EXECUTED:** `rg` sweep (anti-pattern, role-gate, raw-fetch, silent-catch, brand, endpoint-coverage), pembacaan file terverifikasi
- **TEST RESULTS:** semua klaim temuan punya bukti path:baris; daftar route/halaman tersimpan di `evidence/atlas/`
- **BLOCKERS:** tidak ada blocker keras

---

## 2. Tabel Inventaris Modul

Legend status: **LENGKAP** = CRUD + state + otorisasi utuh · **SETENGAH** = berfungsi sebagian / ada jalur rusak · **RUSAK** = alur utama tidak berfungsi untuk satu atau lebih peran sah · **BELUM ADA** = belum dibangun.

| Modul / Area | Halaman | Endpoint (route.ts) | Status | Catatan |
|---|---|---|---|---|
| Landing & marketing | `page.tsx`, `fitur`, `solusi`(+`/fnb`,`/ritel`), `harga`, `hardware`, `demo` | `demo-requests` (POST publik) | LENGKAP | Statis/SEO; harga paket ada duplikasi literal (PA-016) |
| Blog | `blog`, `blog/[slug]` | — | LENGKAP | Konten statis (array `articles`), `dynamicParams=false` — sengaja statis |
| Referral (publik) | `referral` | `referrals/register` (publik) | LENGKAP | — |
| Kebijakan/Syarat | `kebijakan-privasi`, `syarat-ketentuan` | — | LENGKAP | Statis |
| Auth | `(auth)/login`, `(auth)/register` | `auth/login`, `auth/logout`, `auth/register`, `auth/verify-demo-code`, `auth/demo-login` | SETENGAH | `/register` = form **permintaan demo**, bukan pendaftaran akun (PA-010) |
| POS Kasir | `(pos)/pos` | `pos/*`, `sales` | LENGKAP | — |
| QR Self-Order | `order/[token]` | `order` (GET publik, POST 403) | RUSAK | Menulis order dinonaktifkan (PA-004) |
| Lacak (publik) | `(public)/lacak/[token]` | `laundry/track` (publik) | LENGKAP | — |
| Dashboard | `dashboard` | `dashboard/overview`, `dashboard/summary` | LENGKAP | — |
| Produk & Resep | `products`, `products/new`, `products/[id]` | `products`, `products/[id]`, `products/generate-sku`, `products/import-batch`, `categories`, `categories/[id]` | LENGKAP | Hapus produk hanya ADMIN (PA-021) |
| Inventori | `inventory`, `inventory/restock`, `inventory/transfers`, `inventory/adjustments` | `inventory`, `inventory/adjustment`, `inventory/transfers`, `inventory/transfers/[id]`, `batches` | SETENGAH | Filter outlet 403 utk INVENTORY (PA-002) |
| Transaksi | `sales`, `sales/[id]` | `sales`, `sales/[id]`, `sales/[id]/void`, `sales/[id]/catering-payment`, `sales/[id]/catering-status` | SETENGAH | Brand struk hardcoded "KADAI" (PA-003) |
| Shift | `shifts` | `pos/shifts`, `pos/shifts/[id]`, `pos/shifts/history`, `pos/shifts/current` | LENGKAP | — |
| Laporan | `reports` | `reports` | SETENGAH | Filter outlet 403 utk ACCOUNTANT (PA-002) |
| Keuangan | `finance`, `finance/tax` | `finance`, `finance/categories`, `finance/categories/[id]` | RUSAK | ACCOUNTANT tidak bisa membuka `/finance` (PA-001) |
| Pelanggan | `customers` | `customers`, `customers/[id]` | SETENGAH | `catch(err:any)` (PA-018); raw fetch (PA-006) |
| Supplier | `suppliers` | `suppliers`, `suppliers/[id]` | LENGKAP | Raw fetch (PA-006) |
| Outlet | `outlets` | `outlets`, `outlets/[id]` | LENGKAP | `@/api/outlets` ADMIN_MANAGER → akar PA-002 |
| Satuan | `units` | `units`, `units/[id]` | LENGKAP | — |
| Meja | `tables` | `tables`, `tables/[id]` | SETENGAH | QR self-order bergantung PA-004 |
| KDS Dapur | `kds` | `kds` | SETENGAH | Filter outlet 403 utk KITCHEN (PA-002) |
| Laundry | `laundry` | `laundry/jobs` | SETENGAH | Rak hardcoded (PA-008), error senyap (PA-009) |
| Catering | `catering` | `sales/[id]/catering-*` | SETENGAH | `window.confirm` (PA-005) |
| Activity Log | `activity-log` | `activity-log` | LENGKAP | — |
| Profil | `profile` | `auth/profile` | LENGKAP | — |
| Pengaturan | `settings` | `settings/store`, `settings/bot`, `users`, `users/[id]` | LENGKAP | Komentar mati (PA-017); `any` (PA-013) |
| Demo Requests | `demo-requests` | `demo-requests`, `demo-requests/[id]` | LENGKAP | SUPER_ADMIN; proteksi server benar |
| Referral (ops) | `referrals` | `referrals` | LENGKAP | — |
| Platform (SUPER_ADMIN) | `platform`, `platform/owners`, `platform/plans`, `platform/subscriptions`, `platform/bot` | `platform/owners`, `platform/plans`, `platform/subscriptions`, `platform/stores` | LENGKAP | CTA ganda (PA-016) |
| Notifikasi | `notification-menu` (komponen) | `activity-log` | SETENGAH | Label stub (PA-015) |

---

## 3. Matriks User Journey Kritis per Peran

Peran (dari `src/lib/rbac.ts`): `SUPER_ADMIN, ADMIN, MANAGER, CASHIER, KITCHEN, INVENTORY, ACCOUNTANT`.

| Peran | Landing default | Journey kritis | Status | Bukti/Blocker |
|---|---|---|---|---|
| **SUPER_ADMIN** | `/platform` | Kelola owner/plan/subscription/bot, moderasi demo-requests, lihat referral | ✅ Jalan | `rbac.ts:getDefaultPathForRole`; `platform/*` dicek `SUPER_ADMIN_ROLES` |
| **ADMIN** | `/dashboard` | Atur toko/outlet/meja/pengguna, kelola produk, lihat keuangan | ✅ Jalan | `settings/store`,`users` = ADMIN_ONLY |
| **MANAGER** | `/dashboard` | Operasi harian, laporan, void, transfer stok | ✅ Jalan | — |
| **CASHIER** | `/pos` | Buka shift → POS → bayar → struk → tutup shift; riwayat transaksi sendiri | ⚠️ Struk cacat | `/api/sales` scope `cashierId` benar; **struk cetak "KADAI"** (PA-003) |
| **KITCHEN** | `/kds` | Lihat & ubah status tiket dapur | ⚠️ Filter hilang | `/kds` diizinkan, tapi filter outlet 403 (PA-002) |
| **INVENTORY** | `/inventory` | Stok, restock, adjustment, transfer, unit, supplier | ⚠️ Filter hilang | `/inventory*` diizinkan, filter outlet 403 (PA-002) |
| **ACCOUNTANT** | `/finance` | Buku kas, laporan keuangan, pajak, riwayat transaksi | ❌ **RUSAK** | `/finance` **diblokir** oleh gate klien (PA-001); filter outlet 403 di `/reports` & `/finance/tax` (PA-002) |

**Journey lintas-peran (publik & QR):** tamu scan QR meja → lihat menu katalog → **tidak bisa memesan** (PA-004); tamu lacak laundry via token → ✅ jalan.

**Journey lintas-peran (shift):** CASHIER buka shift (`pos/shifts`) → transaksi → tutup shift (`closeCashShift`, kode penolakan `OUTLET_HAS_OPEN_SHIFT`, dst.) → ✅ konsisten dengan `ATURAN-BISNIS.md`.

---

## 4. Daftar Temuan Lengkap (diurut severity)

Format tiap temuan: **ID · Severity · Modul/Area · Lokasi · Repro · Expected vs Actual · Root cause sementara · Agent owner · Acceptance criteria · Bukti**.

---

### PA-001 — [P1] Peran ACCOUNTANT tidak bisa membuka halaman `/finance` (gate klien melenceng dari RBAC pusat)

- **Modul/Area:** Keuangan (finance)
- **Lokasi:** `kasir-pro/src/app/(dashboard)/finance/page.tsx:270` (`canAccessFinance = user?.role === "ADMIN" || user?.role === "MANAGER"`) · pembanding sah: `kasir-pro/src/lib/finance.ts:160-165` (`canAccessFinance` **menyertakan ACCOUNTANT**) · `kasir-pro/src/lib/rbac.ts:29,57` (`FINANCE_ROLES` utk `/finance`) & `:110-111` (`getDefaultPathForRole("ACCOUNTANT") -> "/finance"`) · API `kasir-pro/src/app/api/finance/route.ts:163,370` (guard `assertFinanceAccess`, mengizinkan ACCOUNTANT)
- **Langkah reproduksi:**
  1. Login sebagai ACCOUNTANT (`*.@kadai.asia` peran ACCOUNTANT).
  2. Proxy mengarahkan ke `/finance` (landing default ACCOUNTANT).
  3. Halaman menampilkan EmptyState "Akses Dibatasi" dan **tidak memuat data keuangan apa pun**.
- **Expected vs Actual:** **Expected** — ACCOUNTANT (peran keuangan utama) dapat membuka `/finance` untuk melihat buku kas/laporan, sebagaimana diizinkan `rbac.ts`, `lib/finance.ts`, dan API `finance/route.ts`. **Actual** — gate di sisi klien hanya mengizinkan ADMIN/MANAGER sehingga ACCOUNTANT melihat pesan akses ditolak meski secara otorisasi sah.
- **Root cause sementara:** Logika otorisasi **diduplikasi di klien** dengan daftar peran yang tidak menyertakan ACCOUNTANT, alih-alih memakai helper tunggal `canAccessFinance` dari `src/lib/finance.ts`. RBAC pusat, API, dan gate UI tidak sinkron.
- **Agent owner:** forge (frontend) + nova (validasi sisi bisnis)
- **Acceptance criteria (dapat diuji):** Login ACCOUNTANT → `/finance` menampilkan tabel/kartu data keuangan (bukan EmptyState "Akses Dibatasi"); role yang tidak berhak (mis. CASHIER) tetap ditolak oleh proxy; `canAccessFinance` klien memakai satu sumber (helper) sehingga hasilnya identik dengan API. Uji: unit test membandingkan `canAccessFinance(page)` dengan `assertFinanceAccess` untuk ketujuh peran.
- **Bukti:** grep role-gate: `finance/page.tsx:270` (lihat `evidence/atlas/grep-role-gates.txt`); `lib/finance.ts:160-165` dan `api/finance/route.ts:163` (baca file langsung).

---

### PA-002 — [P2] Filter outlet gagal senyap (HTTP 403) untuk 4 peran non-ADMIN_MANAGER di 5 halaman

- **Modul/Area:** KDS, Reports, Finance/Tax, Inventory (restock & adjustments)
- **Lokasi:** sumber daya `kasir-pro/src/app/api/outlets/route.ts:19` (gate `ADMIN_MANAGER_ROLES` → hanya ADMIN & MANAGER) vs konsumen:
  - `src/app/(dashboard)/kds/page.tsx:81` (fetch `/api/outlets`) — peran sah: KITCHEN (`KDS_ROLES`)
  - `src/app/(dashboard)/reports/page.tsx:127-133` (fetch `/api/outlets`, `.catch(() => {})`) — peran sah: ACCOUNTANT (`FINANCE_ROLES`)
  - `src/app/(dashboard)/finance/tax/page.tsx:46-51` (fetch `/api/outlets`, `.catch(() => {})`) — peran sah: ACCOUNTANT
  - `src/app/(dashboard)/inventory/restock/page.tsx:102` — peran sah: INVENTORY (`INVENTORY_ROLES`)
  - `src/app/(dashboard)/inventory/adjustments/page.tsx:125` — peran sah: INVENTORY
  - Filter dirender hanya bila `outlets.length > 0` (mis. `kds/page.tsx:323`, `reports/page.tsx`).
- **Langkah reproduksi:** Login sebagai KITCHEN → buka `/kds` (atau ACCOUNTANT → `/reports` / `/finance/tax`, atau INVENTORY → `/inventory/restock`). Buka DevTools Network: request `GET /api/outlets` mengembalikan **403**. Filter outlet **tidak muncul**, tanpa pesan error.
- **Expected vs Actual:** **Expected** — setiap peran yang berhak membuka halaman menerima daftar outlet (paling tidak outlet milik tokonya) atau filter disembunyikan bila memang multi-outlet hanya untuk ADMIN/MANAGER, dengan penjelasan. **Actual** — request 403, error ditelan `.catch(() => {})`, filter senyap hilang; di toko multi-outlet, peran ini tidak bisa memfilter per-outlet.
- **Root cause sementara:** `/api/outlets` terlalu ketat (`ADMIN_MANAGER_ROLES`) untuk kebutuhan pembacaan outlet yang seharusnya read-only bagi peran operasional; ketidaksesuaian antara grup RBAC halaman vs grup RBAC endpoint; kegagalan ditelan tanpa state error.
- **Agent owner:** forge (UI) + nova (kontrak RBAC/endpoint)
- **Acceptance criteria (dapat diuji):** `GET /api/outlets` mengizinkan baca untuk peran yang berhak atas halaman konsumen (KITCHEN/INVENTORY/ACCOUNTANT) dengan scope `storeId` sesi, **atau** header/kontrol filter outlet disembunyikan secara eksplisit untuk peran tsb. Tidak ada lagi `.catch(() => {})` yang menelan 403; kegagalan menampilkan state error/toast.
- **Bukti:** `evidence/atlas/grep-role-gates.txt`, `evidence/atlas/grep-silentcatch-brand.txt`; `kds/page.tsx:81`, `reports/page.tsx:127`, `finance/tax/page.tsx:46`; `api/outlets/route.ts:19`.

---

### PA-003 — [P2] Struk/thermal print multi-tenant selalu tercetak "KADAI" (nama toko tenant diabaikan)

- **Modul/Area:** Transaksi/POS (cetak struk) — pelanggaran akurasi data & white-label
- **Lokasi:**
  - `src/app/(dashboard)/sales/[id]/page.tsx:255` (`storeName: "KADAI"`), `:554`, `:604`
  - `src/components/pos/checkout-dialog.tsx:279,394,442` (`storeName: "KADAI"`)
  - `src/components/shared/thermal-receipt.tsx:42` (default param `storeName = "KADAI"`)
  - `src/lib/escpos/encoder.ts:158` (`data.storeName || "KADAI"` fallback)
  - `src/app/(dashboard)/shifts/page.tsx:161` (`report.store?.name ?? "KADAI"`)
- **Langkah reproduksi:** Login tenant non-KADAI (mis. BOSS DIMSUM), lakukan penjualan di POS, cetak struk / buka detail transaksi lalu "Cetak". Perhatikan header struk.
- **Expected vs Actual:** **Expected** — struk mencetak nama **toko/tenant** yang bertransaksi (mis. "BOSS DIMSUM"). **Actual** — struk selalu menampilkan "KADAI" karena `storeName` di-hardcode; hanya `outletName` yang benar-benar memakai `sale.outlet?.name`.
- **Root cause sementara:** `storeName` di-hardcode sebagai literal di banyak komponen cetak, alih-alih diteruskan dari data toko sesi (`store.name`) atau `NEXT_PUBLIC_APP_NAME`.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Pada tenant "BOSS DIMSUM", struk (HTML & ESC/POS) menampilkan nama toko tenant. Tidak ada lagi literal `"KADAI"` yang dipakai sebagai `storeName` produksi (kecuali fallback terdokumentasi `NEXT_PUBLIC_APP_NAME`).
- **Bukti:** `evidence/atlas/grep-silentcatch-brand.txt` bagian `## Hardcoded 'KADAI' (brand/receipt)`.

---

### PA-004 — [P2] QR Self-Order tampil di UI tetapi penulisan order selalu 403 (fitur dijanjikan, non-fungsional)

- **Modul/Area:** Meja & QR Self-Order (`tables`, `order/[token]`)
- **Lokasi:** `src/app/api/order/route.ts:146-151` (`POST` **selalu** `403`) dan `:135` (`GET` mengembalikan `selfOrderEnabled: false`); UI `src/app/order/[token]/page.tsx:75-78` (komentar "POST /api/order masih 403 ... tamu tidak boleh menyusun pesanan yang pasti ditolak"; tombol tambah dinonaktifkan) · modul mengklaim `src/lib/business-catalog.ts:101-108` ("Meja & QR Self-Order … menu QR mandiri untuk dine-in").
- **Langkah reproduksi:** Buka `/tables` (tenant F&B) → tampilkan QR meja → buka URL QR `/order/<token>` di perangkat tamu → coba tambah item/checkout.
- **Expected vs Actual:** **Expected** — sesuai katalog modul ("menu QR mandiri"), tamu dapat menyusun pesanan dari meja. **Actual** — frontend sengaja menonaktifkan penambahan; backend `POST /api/order` mengembalikan 403 tanpa opsi; `selfOrderEnabled:false`. Fitur **belum dibangun/dinonaktifkan sengaja** namun sudah dipromosikan di katalog modul & halaman Meja.
- **Root cause sementara:** Keputusan produk menonaktifkan penulisan order dari token QR publik (alasan keamanan stok) tetapi kontrol UI/katalog belum disejajarkan (masih menampilkan alur self-order). Klasifikasi: **(b) sengaja dibatasi** — butuh keputusan Kapten (lihat §6).
- **Agent owner:** atlas (keputusan) + titan (implementasi bila diaktifkan)
- **Acceptance criteria (dapat diuji):** Salah satu: (i) tombol "Self-Order" di `/tables` & katalog modul diganti label netral/keterangan "katalog menu saja", **atau** (ii) `POST /api/order` diimplementasikan (dengan validasi stok/token) dan `selfOrderEnabled` menjadi `true`. Tidak boleh ada janji fitur yang di-403.
- **Bukti:** `src/app/api/order/route.ts:135,146-151`; `src/app/order/[token]/page.tsx:75-78`; `src/lib/business-catalog.ts:101-108`.

---

### PA-005 — [P2] Pelanggaran aturan #6: `catering/page.tsx` memakai `window.confirm` langsung

- **Modul/Area:** Catering (pembatalan pesanan)
- **Lokasi:** `src/app/(dashboard)/catering/page.tsx:958` — `if (!window.confirm(\`Batalkan pesanan ${shown.invoiceNumber}?\`)) return;` — dibandingkan pemakaian benar `useConfirm()` di `customers/page.tsx:116`, `units/page.tsx:122`, `tables/page.tsx`, `outlets/page.tsx:116`, `finance/page.tsx:266`, `inventory/transfers/page.tsx`, `platform/subscriptions/page.tsx`. Provider global: `src/app/layout.tsx:5,254`.
- **Langkah reproduksi:** Halaman Catering → tombol "Batalkan" pada sebuah pesanan.
- **Expected vs Actual:** **Expected** — konfirmasi memakai dialog in-app `ConfirmProvider` (aturan #6 melarang `window.confirm` di shell kiosk/PWA). **Actual** — memanggil `window.confirm` native; di shell kiosk/PWA (yang memblokir dialog native) tombol berpotensi **tidak bereaksi tanpa pesan**, dan tampilan berbeda dari seluruh modul lain.
- **Root cause sementara:** Satu titik pemanggilan belum dimigrasikan ke `useConfirm()`.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Tidak ada lagi `window.confirm`/`window.alert` di jalur aplikasi (hanya fallback terdokumentasi di `confirm-dialog.tsx`); pembatalan catering memakai dialog in-app; uji grep `rg "window\.confirm" src/app` → 0 di `page.tsx`.
- **Bukti:** `evidence/atlas/grep-antipatterns.txt` bagian `## window.confirm / alert`.

---

### PA-006 — [P2] Lapisan pengambilan data tidak konsisten: 16 halaman memakai `fetch` mentah, melewati `apiFetch`

- **Modul/Area:** Lintas-modul (integrasi FE–BE)
- **Lokasi:** halaman yang memakai `fetch(` tanpa `apiFetch`: `(auth)/login`, `(auth)/register`, `(dashboard)/customers`, `(dashboard)/demo-requests`, `(dashboard)/finance/tax`, `(dashboard)/inventory/transfers`, `(dashboard)/kds`, `(dashboard)/laundry`, `(dashboard)/outlets`, `(dashboard)/referrals`, `(dashboard)/suppliers`, `(dashboard)/tables`, `(dashboard)/units`, `(public)/lacak/[token]`, `demo`, `order/[token]` — vs halaman yang memakai helper `@/lib/api` (`apiFetch`+`ApiError`): `products*`, `sales*`, `settings`, `dashboard`, `reports`, `shifts`, dll.
- **Langkah reproduksi:** `for f in $(find src/app -name page.tsx); do rg -q "fetch\(" "$f" && ! rg -q apiFetch "$f" && echo "$f"; done`.
- **Expected vs Actual:** **Expected** — semua pemanggilan API lewat satu helper (`apiFetch`/`ApiError`) agar penanganan 401/403/500, parsing error, dan pesan user konsisten. **Actual** — separuh halaman memanggil `fetch` mentah dengan pola `res.ok`/`json.success` ad-hoc; beberapa tanpa cek `res.ok` sama sekali → perilaku error berbeda antar-halaman.
- **Root cause sementara:** Tidak ada aturan/utility wajib; sebagian halaman ditulis sebelum/terlepas dari `api.ts`.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Semua halaman dashboard memakai `apiFetch` (atau helper setara) untuk panggilan API; tidak ada `fetch(` mentah di `page.tsx` dashboard (kecuali kasus terdokumentasi seperti URL absolut streaming). Pesan error 401/403/500 seragam.
- **Bukti:** `evidence/atlas/grep-rawfetch-any.txt` bagian pertama.

---

### PA-007 — [P2] Kegagalan request ditelan senyap (`.catch(() => {})` / `catch {}`) → pengguna tanpa umpan balik

- **Modul/Area:** Lintas-modul (state/error)
- **Lokasi:** `src/components/pos/checkout-dialog.tsx:106,115,129`; `src/app/page.tsx:47` (`} catch {}`); `src/app/(dashboard)/kds/page.tsx:86`; `src/app/(dashboard)/finance/tax/page.tsx:51`; `src/app/(dashboard)/reports/page.tsx:133`.
- **Langkah reproduksi:** Putuskan backend (atau paksa 500 pada `/api/outlets`) lalu buka `/reports` atau `/kds`. Tidak muncul toast/state error apa pun; filter/opsi sekadar kosong.
- **Expected vs Actual:** **Expected** — kegagalan memuat data menampilkan state error/toast. **Actual** — error ditelan; UI tampak "berhasil" dengan data kosong.
- **Root cause sementara:** Pola swallow error demi menghindari noise, tanpa state error pengganti.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Tidak ada `.catch(() => {})` pada fetch UI; setiap kegagalan fetch menampilkan toast/state error; uji dengan `rg "\.catch\(\(\) => \{\}\)" src` → 0 pada jalur UI.
- **Bukti:** `evidence/atlas/grep-silentcatch-brand.txt` bagian pertama.

---

### PA-008 — [P2] Laundry: lokasi rak barang "READY_FOR_PICKUP" selalu hardcoded "Rak A-01"

- **Modul/Area:** Laundry
- **Lokasi:** `src/app/(dashboard)/laundry/page.tsx:320` — `onClick={() => handleUpdateStatus(job.id, "READY_FOR_PICKUP", "Rak A-01")}`; field `rackLocation` (`:38`, `:104`, `:266-268`) ditampilkan ke pelanggan via pelacakan.
- **Langkah reproduksi:** Buka `/laundry`, klik "Siap Ambil (Simpan di Rak)" pada tiket mana pun.
- **Expected vs Actual:** **Expected** — lokasi rak dapat dipilih/diisi per tiket (atau ditentukan operator). **Actual** — semua tiket ditandai "Rak A-01" secara keliru → data lokasi rak tidak bermakna dan menyesatkan saat pengambilan.
- **Root cause sementara:** Nilai lokasi rak di-hardcode di handler, alih-alih input operator/daftar rak.
- **Agent owner:** nova (logika bisnis laundry) + forge (UI input)
- **Acceptance criteria (dapat diuji):** Operator dapat menentukan lokasi rak per tiket (mis. dropdown/teks), dan nilai tersimpan benar di `rackLocation`; tidak ada literal "Rak A-01" di kode UI.
- **Bukti:** baca `laundry/page.tsx:104,266-268,320`.

---

### PA-009 — [P2] Laundry: daftar tiket gagal memuat tanpa pesan (hanya cek `json.success`)

- **Modul/Area:** Laundry
- **Lokasi:** `src/app/(dashboard)/laundry/page.tsx:78-88` — `const json = await res.json(); if (res.ok && json.success) { setJobs(json.data); }` — jika `res.ok` false (403/500), list lama tetap tampil tanpa error; hanya `catch` (network) yang menampilkan toast.
- **Langkah reproduksi:** Paksa 500 pada `GET /api/laundry/jobs` → buka `/laundry`; tidak ada pesan error.
- **Expected vs Actual:** **Expected** — non-2xx menampilkan state/toast error. **Actual** — respons non-OK diabaikan; pengguna melihat data usang/kosong.
- **Root cause sementara:** Hanya `catch` yang menangani error; jalur `res.ok===false` tidak.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** `handleStatus`/`fetchJobs` menampilkan error saat `!res.ok`; uji dengan merespons 500 → muncul toast.
- **Bukti:** baca `laundry/page.tsx:78-88`.

---

### PA-010 — [P2] `/register` bukan pendaftaran akun — hanya form permintaan demo (klaim "Uji Coba" menyesatkan)

- **Modul/Area:** Auth / SaaS onboarding
- **Lokasi:** `src/app/(auth)/register/page.tsx:54` — POST ke `/api/demo-requests` (bukan `/api/auth/register`); tidak ada field kata sandi/verifikasi email; halaman memakai ajakan "Mulai Uji Coba Gratis 14 Hari".
- **Langkah reproduksi:** Buka `/register`, isi form → submit. Yang dibuat adalah **DemoRequest**, bukan akun/toko.
- **Expected vs Actual:** **Expected** — rute bernama `/register` dengan ajakan "daftar/uji coba" idealnya membuat akun atau setidaknya menyatakan bahwa ini permintaan demo. **Actual** — mengirim permintaan demo; pengguna tidak langsung mendapat akses; label bisa disalahpahami. Klasifikasi: **(a) belum dibangun** (self-service signup) — butuh keputusan Kapten.
- **Root cause sementara:** Onboarding sengaja lead-gen manual (approval SUPER_ADMIN di `/demo-requests`), tetapi penamaan/CTA belum disejajarkan.
- **Agent owner:** atlas (keputusan) + forge (penyelarasan CTA/label)
- **Acceptance criteria (dapat diuji):** CTA/label menyatakan secara eksplisit "Ajukan Demo" (bukan "Daftar"), **atau** implementasi signup nyata yang terhubung ke `auth/register`. Tidak ada janji "akun instan" yang tidak terpenuhi.
- **Bukti:** `register/page.tsx:54` (POST `/api/demo-requests`); pembanding `src/app/api/auth/register/route.ts` ada.

---

### PA-011 — [P3] `confirm-dialog.tsx` fallback `window.confirm` (jalur langgar aturan #6 bila provider absen)

- **Modul/Area:** Shared UI
- **Lokasi:** `src/components/shared/confirm-dialog.tsx:105` — `typeof window === "undefined" ? false : window.confirm(message);` (fallback ketika hook dipakai di luar `ConfirmProvider`). Provider terpasang global: `src/app/layout.tsx:5,254`.
- **Langkah reproduksi:** (statis) pakai `useConfirm()` di luar provider → jalur fallback memakai dialog native.
- **Expected vs Actual:** **Expected** — aturan #6 melarang dialog native di shell kiosk/PWA. **Actual** — fallback defensif masih memanggil `window.confirm`. Saat ini tidak terpicu karena provider global, tetapi tetap celah bila komponen dipakai di luar provider (mis. Storybook/test).
- **Root cause sementara:** Fallback defensif warisan sebelum provider wajib.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Fallback tidak memakai dialog native (mis. melempar error jelas/auto-mount provider); atau provider dijamin selalu ada + fallback dihapus.
- **Bukti:** `evidence/atlas/grep-antipatterns.txt` (`confirm-dialog.tsx:105`).

---

### PA-012 — [P3] 9 halaman dashboard tidak memakai komponen `PageHeader` (inkonsistensi header)

- **Modul/Area:** Lintas-modul (UI/UX)
- **Lokasi:** `customers`, `demo-requests`, `finance/tax`, `inventory/transfers`, `kds`, `outlets`, `referrals`, `suppliers`, `tables` (semua di `src/app/(dashboard)/…/page.tsx`).
- **Langkah reproduksi:** Bandingkan header `/products` (memakai `PageHeader`) vs `/customers` (header custom).
- **Expected vs Actual:** **Expected** — header seragam (judul/eyebrow/description/ikon). **Actual** — 9 halaman memakai markup header sendiri → tinggi, tipografi, dan aksi tidak seragam.
- **Root cause sementara:** Halaman ditulis pada waktu berbeda tanpa mengadopsi komponen shared.
- **Agent owner:** muse (design system) + forge
- **Acceptance criteria (dapat diuji):** Semua halaman dashboard memakai `PageHeader`; uji grep: `for f in find (dashboard) -name page.tsx; do rg -q PageHeader $f || echo $f; done` → kosong.
- **Bukti:** `evidence/atlas/grep-headers-emptystate.txt` bagian `## Dashboard pages tanpa PageHeader`.

---

### PA-013 — [P3] Penggunaan `any` eksplisit (`: any`/`as any`) tersebar di 11 halaman

- **Modul/Area:** Kualitas kode (lint) — keluarga B-03
- **Lokasi:** `settings/page.tsx:10`, `finance/tax/page.tsx:5`, `inventory/transfers/page.tsx:4`, `sales/[id]/page.tsx:2`, dan 1 di masing-masing `customers`, `kds`, `laundry`, `outlets`, `reports`, `suppliers`, `lacak/[token]` (mis. `useState<any[]>` untuk `outlets` di `kds`/`reports`).
- **Langkah reproduksi:** `rg -c "as any|: any|any\[\]" src/app --glob 'page.tsx'`.
- **Expected vs Actual:** **Expected** — tipe eksplisit untuk data API (kode lain sudah bertipe). **Actual** — `any` menyembunyikan bug (mis. `d.data` diabaikan bentuknya).
- **Root cause sementara:** Halaman lebih baru/tambalan memakai `any` alih-alih tipe bersama.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** 0 `any` eksplisit di halaman dashboard; `npx eslint .` menurunkan jumlah `no-explicit-any`.
- **Bukti:** `evidence/atlas/grep-rawfetch-any.txt` bagian kedua.

---

### PA-014 — [P2] Test guardrail bisnis gagal di baseline (B-01): `business-catalog.test.ts` harap FNB_WARUNG punya modul `tables`

- **Modul/Area:** Katalog bisnis / CI
- **Lokasi:** `kasir-pro/tests/business-catalog.test.ts:120` (harap FNB_WARUNG punya `tables`) vs `src/lib/business-catalog.ts:445` (`FNB_MODULES.filter((m) => m !== "tables")` → `tables` sengaja dikecualikan untuk FNB_WARUNG, commit `2d3eac7`).
- **Langkah reproduksi:** `npm run test:security` → 1 test gagal (291/292 lulus per `BASELINE.md`).
- **Expected vs Actual:** **Expected** — suite hijau sesuai perilaku produk terkini. **Actual** — test masih mengasumsikan perilaku lama → CI merah, menutupi regresi baru.
- **Root cause sementara:** Kebijakan produk berubah (warung tanpa meja) tanpa memperbarui test.
- **Agent owner:** sage (test) + nova (verifikasi kebijakan)
- **Acceptance criteria (dapat diuji):** Test menyelaraskan harapan dengan `business-catalog.ts` (FNB_WARUNG tanpa `tables`); `npm run test:security` → 292/292.
- **Bukti:** `BASELINE.md` temuan B-01; `business-catalog.ts:445`.

---

### PA-015 — [P3] Menu notifikasi hanya menampilkan teks "Notifikasi belum tersedia"

- **Modul/Area:** Notifikasi (komponen shell)
- **Lokasi:** `src/components/layout/notification-menu.tsx:208` — label fallback "Notifikasi belum tersedia" muncul juga sebagai **state error** (bukan hanya kosong), sehingga kegagalan muat `/api/activity-log` tampak seperti fitur belum ada.
- **Langkah reproduksi:** Paksa 500 pada `/api/activity-log`, buka panel notifikasi → teks "Notifikasi belum tersedia".
- **Expected vs Actual:** **Expected** — pemisahan jelas antara "belum ada notifikasi" (empty) dan "gagal memuat" (error). **Actual** — satu teks untuk dua kondisi.
- **Root cause sementara:** Tidak ada state error terpisah di komponen menu.
- **Agent owner:** muse + forge
- **Acceptance criteria (dapat diuji):** Ada state error terpisah (mis. "Gagal memuat notifikasi", ikon berbeda) dari state kosong.
- **Bukti:** `evidence/atlas/grep-stub.txt`; `notification-menu.tsx:208`.

---

### PA-016 — [P3] `/platform/owners`: CTA "Tambah Owner" ganda

- **Modul/Area:** Platform (SUPER_ADMIN)
- **Lokasi:** `src/app/(dashboard)/platform/owners/page.tsx` — tombol "Tambah Owner" muncul di `PageHeader` **dan** di header `Card`.
- **Langkah reproduksi:** Buka `/platform/owners` → dua tombol aksi identik terlihat dalam satu layar.
- **Expected vs Actual:** **Expected** — satu titik aksi utama per layar. **Actual** — duplikasi aksi membingungkan/tak konsisten dengan halaman platform lain.
- **Root cause sementara:** Penambahan aksi tanpa menghapus yang lama.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Hanya satu CTA "Tambah Owner" per layar.
- **Bukti:** baca `platform/owners/page.tsx` (PageHeader children + Card header).

---

### PA-017 — [P3] `settings/page.tsx` memuat komentar mati `{/* ═══ Delete User Dialog ═══ */}` tanpa dialog

- **Modul/Area:** Pengaturan (Pengguna)
- **Lokasi:** `src/app/(dashboard)/settings/page.tsx:916`.
- **Langkah reproduksi:** `rg -n "Delete User Dialog" settings/page.tsx` → komentar tanpa elemen dialog; penghapusan pengguna sebenarnya via toggle `isActive` (`DELETE`/`PATCH /api/users/[id]`).
- **Expected vs Actual:** **Expected** — tidak ada komentar yang menyesatkan. **Actual** — komentar mengindikasikan dialog hapus yang tidak ada.
- **Root cause sementara:** Sisa refactor.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Komentar dihapus atau dialog benar-benar diimplementasikan (dengan alasan produk jelas).
- **Bukti:** baca `settings/page.tsx:916`.

---

### PA-018 — [P3] `customers/page.tsx` menampilkan `err.message` mentah yang bisa "undefined"

- **Modul/Area:** Pelanggan
- **Lokasi:** `src/app/(dashboard)/customers/page.tsx:192` — `catch (err: any) { toast.error(err.message); }` (tanpa fallback pesan).
- **Langkah reproduksi:** Buat `fetch` melempar non-Error (mis. `throw "boom"`) → toast menampilkan "undefined".
- **Expected vs Actual:** **Expected** — pesan error ramah berbahasa Indonesia dengan fallback. **Actual** — bergantung pada `err.message`; bisa kosong/undefined.
- **Root cause sementara:** Penanganan error ad-hoc (bagian dari PA-006/PA-013).
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Semua `catch` menampilkan pesan fallback (`err instanceof Error ? err.message : "…"`).
- **Bukti:** baca `customers/page.tsx:192`.

---

### PA-019 — [P3] Harga paket di-hardcode di `/register` & metadata `/harga` → berisiko drift dari `TIER_PRICES`

- **Modul/Area:** Marketing / SaaS
- **Lokasi:** `src/app/(auth)/register/page.tsx` (literal "Rp 249rb", "Rp 599rb", "Rp 0") · `src/app/harga/page.tsx:18,25` (metadata deskripsi "Rp 99.000/bln", "Rp 249.000", "Rp 599.000") — sedangkan kartu harga memakai `TIER_PRICES` dari `src/lib/pricing.ts:14-18`.
- **Langkah reproduksi:** Ubah `TIER_PRICES` → kartu `/harga` berubah, tetapi teks metadata SEO & `/register` tetap memakai angka lama.
- **Expected vs Actual:** **Expected** — satu sumber kebenaran harga. **Actual** — angka harga diduplikasi sebagai string manual (termasuk format berbeda "Rp 249rb" vs "Rp 249.000").
- **Root cause sementara:** Copywriting hardcoded.
- **Agent owner:** titan (single-source config)
- **Acceptance criteria (dapat diuji):** Semua tampilan harga diturunkan dari `TIER_PRICES`/formatter; grep literal `249|599|99.000` di halaman marketing → 0 (kecuali di `pricing.ts`).
- **Bukti:** `evidence` pembacaan `pricing.ts:14-18`, `harga/page.tsx:18,25`, `register/page.tsx`.

---

### PA-020 — [P3] `business-catalog.ts` mendaftarkan endpoint tak-ada `/api/laundry` di allowlist vertikal

- **Modul/Area:** Business catalog / gating vertikal
- **Lokasi:** `src/lib/business-catalog.ts:135` — `apiPaths: ["/api/laundry", "/api/laundry/jobs"]`; route nyata hanya `laundry/jobs` (+ `laundry/track`). Verifikasi endpoint: hanya 1 referensi `/api/laundry` di seluruh kode (`business-catalog.ts`), route `src/app/api/laundry/route.ts` **tidak ada**.
- **Langkah reproduksi:** `ls src/app/api/laundry/` → hanya `jobs/`, `track/`. Permintaan ke `/api/laundry` lolos gerbang vertikal lalu 404.
- **Expected vs Actual:** **Expected** — allowlist hanya memuat rute yang ada. **Actual** — entri usang (harmless, tapi menandakan allowlist tidak terverifikasi).
- **Root cause sementara:** Rute di-rename (dari `/api/laundry` ke `/api/laundry/jobs`) tanpa memperbarui allowlist.
- **Agent owner:** titan
- **Acceptance criteria (dapat diuji):** Hapus entri `/api/laundry`; tambah test yang memverifikasi setiap `apiPaths` punya route nyata.
- **Bukti:** analisis endpoint-coverage (hanya 1 ref tak-ada); `business-catalog.ts:135`.

---

### PA-021 — [P3] Hapus produk hanya untuk ADMIN; MANAGER/INVENTORY tidak bisa (perlu konfirmasi kebijakan)

- **Modul/Area:** Produk
- **Lokasi:** `src/app/(dashboard)/products/page.tsx:152` — `const canDeleteProduct = user?.role === "ADMIN";` sedangkan `/products` diberi ke `ADMIN/MANAGER/INVENTORY` (`rbac.ts`).
- **Langkah reproduksi:** Login MANAGER/INVENTORY → tombol hapus produk tidak tersedia meskipun dapat menambah/mengubah.
- **Expected vs Actual:** **Expected (perlu keputusan)** — konsisten (bila hapus memang khusus ADMIN, dokumentasikan). **Actual** — perilaku tidak konsisten dengan akses menulis produk lainnya; tidak terdokumentasi di `ATURAN-BISNIS.md`.
- **Root cause sementara:** Pembatasan destruktif dipasang hanya di UI, tanpa catatan kebijakan.
- **Agent owner:** atlas (keputusan) + forge
- **Acceptance criteria (dapat diuji):** Kebijakan tertulis (siapa boleh hapus produk) dan UI/API konsisten dengannya.
- **Bukti:** `products/page.tsx:152`; `rbac.ts` grup `/products`.

---

### PA-022 — [P3] `sales/page.tsx` menyisakan cabang khusus CASHIER yang berpotensi tidak berlaku untuk ACCOUNTANT

- **Modul/Area:** Transaksi
- **Lokasi:** `src/app/(dashboard)/sales/page.tsx:178` (cabang `user?.role === "CASHIER"` untuk salinan/scope) — sementara `/sales` juga diakses ACCOUNTANT (`SALES_READ_ROLES` menyertakan ACCOUNTANT).
- **Langkah reproduksi:** Buka `/sales` sebagai ACCOUNTANT vs CASHIER → bandingkan header/keterangan.
- **Expected vs Actual:** **Expected** — keterangan akurat untuk setiap peran yang sah. **Actual** — keterangan CASHIER-spesifik dapat membingungkan bila tampil/disalin ke peran lain (perlu verifikasi perilaku). `Unconfirmed Hypothesis` untuk dampak; fakta cabang role = terverifikasi.
- **Root cause sementara:** Komentar/scope ditulis untuk satu peran.
- **Agent owner:** forge
- **Acceptance criteria (dapat diuji):** Keterangan `sales` akurat untuk setiap peran (uji snapshot per peran).
- **Bukti:** `evidence/atlas/grep-role-gates.txt` (`sales/page.tsx:178`); `api/sales/route.ts` `SALES_READ_ROLES`.

---

### PA-023 — [P3] Kebersihan lint baseline (B-02/B-03): 1 error + 264 warning

- **Modul/Area:** Kualitas kode / CI
- **Lokasi:** `src/components/shared/searchable-select.tsx:70` (`react-hooks/set-state-in-effect`, error) · 264 warning `no-explicit-any` + impor tak terpakai (`business-catalog.ts:11` `UtensilsCrossed`, `platform.ts:31` `options`, `tests/catering-booking.test.ts:15`).
- **Langkah reproduksi:** `npx eslint .` → 1 error, 264 warning (`BASELINE.md`).
- **Expected vs Actual:** **Expected** — lint bersih/terkendali. **Actual** — 1 error memblokir gate; warning menumpuk.
- **Root cause sementara:** Tunggakan lint.
- **Agent owner:** forge (B-02) + sage (bersihkan impor/test tak terpakai)
- **Acceptance criteria (dapat diuji):** `npx eslint .` → 0 error; jumlah warning turun signifikan.
- **Bukti:** `BASELINE.md` B-02/B-03.

---

## 5. Usulan Prioritas Backlog (P0→P3) & Pembagian Agent Owner

| ID | Sev | Ringkas | Agent owner | Ketergantungan |
|---|---|---|---|---|
| PA-001 | **P1** | ACCOUNTANT diblokir dari `/finance` | forge + nova | — |
| PA-002 | P2 | Filter outlet 403 senyap (KITCHEN/INVENTORY/ACCOUNTANT) | forge + nova | kontrak RBAC `/api/outlets` |
| PA-003 | P2 | Struk multi-tenant "KADAI" | forge | data `store.name` sesi |
| PA-004 | P2 | QR Self-Order dinonaktifkan | atlas → titan | **keputusan Kapten** |
| PA-005 | P2 | `window.confirm` catering | forge | — |
| PA-006 | P2 | 16 halaman pakai `fetch` mentah | forge | PA-007 |
| PA-007 | P2 | Error ditelan senyap | forge | — |
| PA-008 | P2 | Laundry "Rak A-01" hardcoded | nova + forge | — |
| PA-009 | P2 | Laundry list gagal senyap | forge | PA-006 |
| PA-010 | P2 | `/register` = permintaan demo | atlas → forge | **keputusan Kapten** |
| PA-014 | P2 | Test guardrail gagal (B-01) | sage + nova | jest/gagal CI |
| PA-011 | P3 | Fallback `window.confirm` | forge | — |
| PA-012 | P3 | 9 halaman tanpa `PageHeader` | muse + forge | — |
| PA-013 | P3 | `any` eksplisit di 11 halaman | forge | — |
| PA-015 | P3 | Label "Notifikasi belum tersedia" | muse + forge | — |
| PA-016 | P3 | CTA "Tambah Owner" ganda | forge | — |
| PA-017 | P3 | Komentar mati "Delete User Dialog" | forge | — |
| PA-018 | P3 | `err.message` bisa "undefined" | forge | PA-006 |
| PA-019 | P3 | Harga paket hardcoded | titan | — |
| PA-020 | P3 | Allowlist `/api/laundry` usang | titan | — |
| PA-021 | P3 | Hapus produk hanya ADMIN | atlas → forge | **keputusan Kapten** |
| PA-022 | P3 | Cabang CASHIER di `/sales` | forge | verifikasi perilaku |
| PA-023 | P3 | Lint baseline (B-02/B-03) | forge + sage | — |

**Urutan eksekusi disarankan:**
1. **Gelombang 1 (P1 + regresi):** PA-001 → PA-014 → PA-002 (semuanya menyentuh kebenaran otorisasi/CI).
2. **Gelombang 2 (P2 fungsional & branding):** PA-003, PA-005, PA-007, PA-006, PA-008, PA-009.
3. **Gelombang 3 (keputusan produk):** PA-004, PA-010, PA-021 (butuh Persetujuan Kapten).
4. **Gelombang 4 (P3 konsistensi & kebersihan):** PA-011..PA-023.

---

## 6. Butuh Keputusan Kapten (konflik aturan bisnis / scope)

1. **QR Self-Order (PA-004):** Diaktifkan penuh (implementasi `POST /api/order` dengan validasi stok/token) **atau** diturunkan menjadi "katalog menu saja" di UI & katalog modul? (Saat ini modul dipromosikan tetapi menulis order di-403.)
2. **Self-service signup (PA-010):** `/register` dijadikan pendaftaran akun nyata, atau diubah labelnya menjadi "Ajukan Demo" (alur saat ini = antrian approval manual di `/demo-requests`)?
3. **Kebijakan hapus produk (PA-021):** Siapa yang berhak menghapus produk (ADMIN saja vs ADMIN/MANAGER)? Perlu ditulis di `ATURAN-BISNIS.md`.
4. **Akses baca outlet (PA-002):** Bolehkah KITCHEN/INVENTORY/ACCOUNTANT membaca daftar outlet (read-only, scope toko) demi filter, atau filter outlet memang eksklusif ADMIN/MANAGER (berarti kontrol harus disembunyikan eksplisit)?
5. **White-label struk (PA-003):** Apakah struk wajib mencetak nama toko tenant (mengindikasikan identitas brand tenant) — perlu konfirmasi agar fallback `NEXT_PUBLIC_APP_NAME` dipakai secara sadar, bukan literal "KADAI".

---

## Lampiran — Daftar Bukti (evidence)

Semua bukti mentah tersimpan di `D:\Aplikasi\KADAI\DOCS\refinement\evidence\atlas\`:

| File | Isi |
|---|---|
| `api-routes.txt` | 76 rute API nyata (relatif terhadap `src/app/api`) |
| `pages.txt` | 50 halaman nyata |
| `grep-antipatterns.txt` | TODO/FIXME (0), `window.confirm`/`alert`, `href="#"`/empty handler/`console.log` (0) |
| `grep-headers-emptystate.txt` | 9 halaman tanpa `PageHeader`; 6 tanpa EmptyState |
| `grep-rawfetch-any.txt` | 16 halaman `fetch` mentah; hitungan `any` per halaman |
| `grep-silentcatch-brand.txt` | 7 swallow `.catch/catch{}`; literal `"KADAI"` |
| `grep-role-gates.txt` | semua gate peran sisi-klien (untuk cek drift RBAC) |
| `grep-confirm-alert.txt`, `grep-href-hash.txt`, `grep-todo.txt`, `grep-ts-ignore.txt`, `grep-stub.txt`, `grep-empty-handlers.txt` | sweep awal |

**Pernyataan verifikasi:** seluruh temuan di atas berbasis bukti path:baris atau output perintah nyata pada branch `refinement/product-refinement-20261123`. Tidak ada file source aplikasi yang diubah, tidak ada commit/push, tidak ada operasi DB/produksi.
