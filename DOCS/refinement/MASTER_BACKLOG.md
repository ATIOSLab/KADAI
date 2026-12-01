# KADAI — MASTER BACKLOG (Konsolidasi Refinement)

- **Task ID:** KADAI-ATLAS-02 · **Agent:** ATLAS (Technical PM, tim NEXUS)
- **Tanggal:** 24 Nov 2026 (WIB)
- **Repo:** `D:\Aplikasi\KADAI` — app `kasir-pro/` · Branch kerja `refinement/product-refinement-20261123`
- **Sifat:** dokumen perencanaan murni. **Tidak ada kode aplikasi yang diubah**, tidak ada migrasi/deploy dijalankan.
- **Konsolidasi dari sumber:**
  - `PRODUCT_AUDIT.md` (ATLAS-01) — 23 temuan `PA-001..PA-023`
  - `DESIGN_SYSTEM_AUDIT.md` + `DESIGN_SYSTEM_SPEC.md` (MUSE-01) — 30 temuan `DS-001..DS-030`
  - `LOGIC_AUDIT.md` (FORGE-03) — 8 temuan `LG-001..LG-008`
  - `BASELINE.md` — backlog awal `B-01..B-04`
  - `PROGRESS.md` — konteks batch, koreksi NEXUS, dan 2 temuan tambahan NEXUS

> **Aturan dedupe yang dipakai:** satu masalah = satu ID `R-xxx`; bila satu masalah muncul di >1 dokumen,
> digabung dan ID asal disebut di kolom Sumber. 5 penggabungan dilakukan (lihat §4). Temuan yang di-`CANCEL`
> oleh NEXUS (lihat §3) **tidak** dimasukkan.

---

## 1. Tabel Backlog Terprioritas

Legend: **Sev** = P0..P3 · **Est** = S/M/L · **Src** = dokumen@ID temuan asli + `file:line` · **Owner** = usul
· **Dep** = dependensi ID lain · **Batch** = usul batch eksekusi.

### WAVE 1 — Blocker & risiko uang/keamanan (13 item)

| ID | Sev | Judul | Sumber (doc@ID · file:line) | Dampak bisnis | Owner | Est | Dep | Batch |
|---|---|---|---|---|---|---|---|---|
| R-001 | P1 | ACCOUNTANT diblokir dari `/finance` (gate klien melenceng dari RBAC pusat) | PRODUCT_AUDIT@PA-001 · `finance/page.tsx:269-270` vs `lib/finance.ts:160-165`, `lib/rbac.ts:29,110`, `api/finance/route.ts:163,370` | Peran keuangan utama tidak bisa membuka buku kas/laporan → modul keuangan tidak berguna untuk ACCOUNTANT | forge (+nova verifikasi) | S | — | W1-B1 |
| R-002 | P2 | Filter outlet 403 senyap untuk KITCHEN/INVENTORY/ACCOUNTANT (kontrak `/api/outlets` terlalu ketat) | PRODUCT_AUDIT@PA-002 · `api/outlets/route.ts:19` vs `kds/page.tsx:81`, `reports/page.tsx:127-133`, `finance/tax/page.tsx:46-51`, `inventory/restock/page.tsx:102`, `inventory/adjustments/page.tsx:125` | Toko multi-outlet: peran operasional kehilangan filter per-outlet tanpa pesan error | forge (+nova kontrak RBAC) | M | PA-007 | W1-B1 |
| R-003 | P2 | Struk/thermal multi-tenant selalu cetak "KADAI" (nama toko tenant diabaikan) | PRODUCT_AUDIT@PA-003 · `sales/[id]/page.tsx:255`, `components/pos/checkout-dialog.tsx:279,394,442`, `components/shared/thermal-receipt.tsx:42`, `lib/escpos/encoder.ts:158`, `shifts/page.tsx:161` | Akurasi dokumen pelanggan + white-label bocor; tenant non-KADAI menerima struk bermerek KADAI | forge | M | Kapten (white-label, §5) | W1-B5 |
| R-004 | P2 | QR Self-Order tampil di UI tetapi `POST /api/order` selalu 403 (fitur dijanjikan, non-fungsional) | PRODUCT_AUDIT@PA-004 · `api/order/route.ts:135,146-151` · `order/[token]/page.tsx:75-78` · `lib/business-catalog.ts:101-108` | Fitur dipromosikan di katalog/Meja tapi tamu tak bisa memesan → janji produk tidak terpenuhi | atlas (keputusan) → titan (impl) | S/L | Kapten (§5) | W1-B5 |
| R-005 | P2 | Dua definisi "laba kotor" beredar; beda saat pajak **inklusif** | LOGIC_AUDIT@LG-001 · `api/sales/route.ts` (disimpan) vs `lib/reporting.ts:487`, `api/finance/tax-summary/route.ts:110`, `lib/hpp.ts:53` | Salah-angka laba (mis. selisih 10.000 pada contoh) begitu tenant memakai PB1 inklusif tarif>0 | forge | L | Kapten (KD-1, §5) | W1-B3 |
| R-006 | P2 | Laporan tidak aditif pada mode inklusif: KPI vs grafik pakai definisi laba berbeda | LOGIC_AUDIT@LG-003 · `lib/reporting.ts:432` vs `:487` | Angka tren grafik tidak menjumlah ke KPI → laporan keuangan tak bisa dipercaya | forge | M | R-005 | W1-B3 |
| R-007 | P2 | `finance/tax-summary`: omzet bruto ikut memuat PB1 pada mode inklusif | LOGIC_AUDIT@LG-005 · `api/finance/tax-summary/route.ts:104-120` | Peredaran bruto (dasar PP 55/2022) kelebihan pajak → risiko salah lapor pajak | forge | M | Kapten (KD-2, §5) | W1-B3 |
| R-008 | P2 | Refund tagihan tidak membalik efek SETTLE (aktivasi langganan + komisi mitra) | LOGIC_AUDIT@LG-006 · `api/billing/invoices/[id]/route.ts:53-76` (refund hanya ubah status) | Uang: langganan tetap aktif & komisi mitra tetap tercatat padahal tagihan di-refund | forge | M | Kapten (KD-3, §5) | W1-B4 |
| R-009 | P3 | Idempotency key unik **global** tapi lookup per-tenant → tabrakan lintas-tenant 400 menyesatkan | LOGIC_AUDIT@LG-004 · index `sales_idempotencyKey_key` vs `api/sales/route.ts:301,961` | Klien dengan kunci non-acak bisa terblokir permanen; pesan error menyesatkan | forge | M | persetujuan migrasi (NEXUS) | W1-B4 |
| R-010 | P3 | 10 route tanpa `resolveTenantScope`: 7 perlu tinjau lanjutan (isolasi tenant) | LOGIC_AUDIT@LG-008 · `api/order/route.ts`, `api/laundry/track/route.ts`, `api/auth/*` | Risiko keamanan bila scope publik memakai parameter bebas, bukan token/meja→storeId | sage | M | — | W1-B4 |
| R-011 | P2 | Uji `tables` masih mengharapkan `FNB_WARUNG` (uji usang, implementasi sudah benar) | PRODUCT_AUDIT@PA-014 **=** BASELINE@B-01 · `tests/business-catalog.test.ts:120` vs `lib/business-catalog.ts:445` | CI merah menutupi regresi baru; gate rilis tidak bisa hijau | sage (+nova) | S | — | W1-B2 |
| R-012 | P2 | Lint **warning** `react-hooks/set-state-in-effect` (`searchable-select.tsx:70`); error gate sebenarnya `react-hooks/purity` @ `catering/page.tsx:196` | BASELINE@B-02 · **=** PRODUCT_AUDIT@PA-023 · `components/shared/searchable-select.tsx:70`, `(dashboard)/catering/page.tsx:196` | Gate lint terkunci oleh error `purity`; dropdown POS berpotensi render berantai | nova | S | — | W1-B2 |
| R-013 | P1 | Jalankan & hijaukan E2E HTTP suite lokal (`scripts/e2e/regression-*.py`) | BASELINE@B-04 · `scripts/e2e/` (`jalankan-semua.sh`, `ci-lokal.sh`) | Tanpa bukti end-to-end, klaim "siap rilis" tidak bisa divalidasi sebelum produksi | titan (+argus eksekusi) | L | build produksi + secret uji | W1-B2 |

### WAVE 2 — Konsistensi UI/UX, kontrak heading/table, penanganan error (28 item)

| ID | Sev | Judul | Sumber (doc@ID · file:line) | Dampak bisnis | Owner | Est | Dep | Batch |
|---|---|---|---|---|---|---|---|---|
| R-014 | **P1** | **✅ SELESAI & TERVERIFIKASI (W2 putaran 2, 27 Nov 2026)** — Dua konvensi `<h1>` judul halaman (10 halaman inline `font-black` vs `PageHeader`) | PRODUCT_AUDIT@PA-012 **+** DESIGN_SYSTEM_AUDIT@DS-006 · 10 page.tsx (customers, demo-requests, finance/tax, inventory/transfers, kds, outlets, referrals, suppliers, tables, shifts) vs `shared/page-header.tsx:40-45` | Judul terasa "beda aplikasi"; menembus kontrak heading; dasar konsistensi seluruh halaman | nova (+muse tetapkan) | M | — | W2-B1 |
| R-015 | **P1** | **✅ SELESAI & TERVERIFIKASI (W2 putaran 1, 27 Nov 2026)** — Target sentuh POS di bawah 40px (tombol header kasir `h-8`=32px) | DESIGN_SYSTEM_AUDIT@DS-018 · `app/(pos)/pos/page.tsx:70,94,105` · `evidence/muse/metrics.json` | Salah-pencet saat kasir sibuk → kesalahan operasional di titik paling kritis | nova (+muse tetapkan) | M | — | W2-B3 |
| R-016 | **P1** | **✅ SELESAI & TERVERIFIKASI (W2 putaran 1, 27 Nov 2026)** — Chip filter kategori POS tinggi ~23px | DESIGN_SYSTEM_AUDIT@DS-019 · `components/pos/product-search.tsx:236,253` · `metrics.json` | Chip filter sulit disentuh jari → lambat salah pilih kategori di POS | nova | S | R-049 | W2-B3 |
| R-017 | P2 | **⚠️ SEBAGIAN & TERVERIFIKASI (W2 putaran 5, 27 Nov 2026 — verdict `DOCS/refinement/W2G_VERIFICATION.md`)** — 16 berkas yang dikerjakan: 42 → 9 baris (0 baris badge; 9 sisa = permukaan non-badge: `<thead>`, tile ikon, panel, ikon error). Repo-wide **masih 39 baris inline di luar modul kanonik** (±20 badge/pil nyata) → residu **R-076**. **NEXUS 27 Nov 2026:** 78 badge status ditulis inline alih-alih `Badge`/`StatusBadge` | DESIGN_SYSTEM_AUDIT@DS-002 · grep `bg-(emerald|amber|rose|sky|slate)-(50|100)…` = 78 · `shared/status-badge.tsx` | Ubah 1 makna status = 78 suntingan; badge beda shade antar halaman | nova | L | R-018 | W2-B1 |
| R-018 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 3, 27 Nov 2026 — verdict `DOCS/refinement/W2E_VERIFICATION.md`)** — Tiga definisi peta warna status yang saling menduplikasi | DESIGN_SYSTEM_AUDIT@DS-003 · `ui/badge.tsx:12-20`, `shared/status-badge.tsx:6-13`, `shared/stat-card.tsx:32-38` | Badge di konten & KPI bisa tampil beda untuk status yang sama | nova | M | — | W2-B1 |
| R-019 | P2 | Warna off-brand (biru/sky/purple/violet/indigo) di 8 file — termasuk tombol utama Laundry biru | DESIGN_SYSTEM_AUDIT@DS-004 · `demo-requests/page.tsx:168,172,268`, `laundry/page.tsx:297`, `shift-dialog.tsx:282-360`, `kds/page.tsx:169`, `business-catalog.ts:484-507`, `catering.ts:29-31` **+ NEXUS 27 Nov 2026 (verifikasi W2-E):** token `--color-accent-purple` (`globals.css:30`, `#8B5CF6`) **dipakai** di `pos/checkout-dialog.tsx:47` & `lib/activity-log-presenter.ts:65`; butir lama `status-badge.tsx:10` kini kanonik lewat `src/lib/status-colors.ts` (R-018) | Identitas merek bocor; tombol aksi utama Laundry tidak memakai warna Ember | nova | M | R-018 | W2-B2 |
| R-020 | P2 | Angka finansial tidak konsisten memakai `tabular-nums` (195 vs 68) | DESIGN_SYSTEM_AUDIT@DS-007 · `demo-requests/page.tsx:138-172`, `finance/page.tsx:673-716` · `shared/currency-display.tsx` | Angka rupiah "goyang" & sulit dibandingkan kolom di laporan/struk | nova | M | — | W2-B2 |
| R-021 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 2, 27 Nov 2026)** — Warna heading sama tapi 3 kelas berbeda (`text-slate-900`/`950`/`foreground`) | DESIGN_SYSTEM_AUDIT@DS-008 · `customers:215`, `suppliers:149`, `demo-requests:109`, `referrals:158` | 3 cara menyatakan "teks judul" → drift token | nova | S | R-014 | W2-B2 |
| R-022 | P2 | Komponen `Table` (ui/table.tsx) tidak dipakai; 23 halaman `<table>` mentah | DESIGN_SYSTEM_AUDIT@DS-011 · `ui/table.tsx:9` (0 import) · `sales/page.tsx:251`, `products/page.tsx:301`, `customers/page.tsx:260`, `catering/page.tsx:323`, `finance/page.tsx:862`, `inventory/page.tsx:300`, `shifts/page.tsx:286` | Tabel beda densitas/`min-w`/scroll antar halaman; primitif resmi jadi dead-code | nova | L | R-018 | W2-B1 |
| R-023 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 4, 27 Nov 2026 — verdict `DOCS/refinement/W2F_VERIFICATION.md`)** — Dua implementasi kartu KPI (duplikat fungsi); cangkang kartu dashboard kini `Card` kanonik (`neo-card`, radius **12px** terukur, sebelumnya 18px) — &ldquo;dashboard memakai gaya kartu berbeda&rdquo; **selesai**. **Sisa:** komponen KPI lokal masih hidup → **R-075** | DESIGN_SYSTEM_AUDIT@DS-012 · `shared/stat-card.tsx` vs `dashboard/summary-cards.tsx:20-72` | Dashboard memakai gaya kartu berbeda dari halaman lain | nova | M | R-018 | W2-B2 |
| R-024 | P2 | Tiga implementasi "select" berbeda (ui/select 14×, searchable 12×, native 16×) | DESIGN_SYSTEM_AUDIT@DS-013 · `settings/page.tsx:391,410,507,522`, `catering/page.tsx:733,845`, `finance/tax/page.tsx:108`, `register/page.tsx:290,301` | Kontrol pemilih tak konsisten gaya & aksesibilitas | nova | M | R-012 | W2-B2 |
| R-025 | P2 | Tabel di mobile memotong konten & tanpa affordance scroll | DESIGN_SYSTEM_AUDIT@DS-020 · `sales/page.tsx:250-256` · `evidence/muse/sales-mobile.png`, `metrics.json` (tabel 641px di viewport 390px) | Pengguna mobile tak tahu tabel bisa di-scroll; kolom/empty-state terpotong | nova (+muse desain) | M | R-022 | W2-B4 |
| R-026 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 4, 27 Nov 2026 — verdict `DOCS/refinement/W2F_VERIFICATION.md`)** — Halaman dashboard tak menetapkan `metadata.title` sendiri; kini `src/app/(dashboard)/dashboard/layout.tsx` (server wrapper) → judul `Dashboard Eksekutif \| KADAI` terbukti di SSR & CDP. **Sisa:** halaman dashboard lain → **R-074** | DESIGN_SYSTEM_AUDIT@DS-025 · `dashboard/page.tsx`, `dashboard/layout.tsx:4-9` · bukti Playwright | Tab/judul dokumen tidak menunjukkan halaman aktif → buruk untuk a11y & multi-tab kasir | nova | L | — | W2-B4 |
| R-027 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 1, 27 Nov 2026)** — Halaman POS tidak punya `<h1>` semantik (wordmark "KADAI" jadi `<h1>`) | DESIGN_SYSTEM_AUDIT@DS-026 · `app/(pos)/pos/page.tsx` · `metrics.json` (h1 size 14px) | Hierarki heading rusak → screen reader tak menemukan landmark judul | nova | S | R-015 | W2-B4 |
| R-028 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 3, 27 Nov 2026 — verdict `DOCS/refinement/W2E_VERIFICATION.md`)** — Utilitas merek (glow/gradient) memakai nilai off-brand di `globals.css` | DESIGN_SYSTEM_AUDIT@DS-001 · `globals.css:139` (`.glow-orange` `#F4510B`), `:143`, `:316`, `:320`, `:324` | Siapa pun yang memakai ulang utilitas itu melahirkan warna di luar palet merek | muse | S | — | W2-B1 |
| R-029 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 1, 27 Nov 2026)** — `catering/page.tsx` memakai `window.confirm` langsung (aturan #6) | PRODUCT_AUDIT@PA-005 · `catering/page.tsx:958` vs `useConfirm()` di halaman lain · `layout.tsx:5,254` | Di shell kiosk/PWA tombol "Batalkan" bisa tak bereaksi tanpa pesan | forge | S | — | W2-B5 |
| R-030 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 4, 27 Nov 2026 — verdict `DOCS/refinement/W2F_VERIFICATION.md`)** — 16 halaman pakai `fetch` mentah, melewati `apiFetch`; kini **0** `fetch(` mentah di 16 berkas (16/16 memakai `apiFetch`), diff +404/−576, jalur gagal memakai amplop kanonik. **Sisa di luar lingkup (4 halaman lain)** → **R-072** | PRODUCT_AUDIT@PA-006 · daftar 16 page.tsx (login, register, customers, demo-requests, finance/tax, inventory/transfers, kds, laundry, outlets, referrals, suppliers, tables, units, lacak, demo, order) | Penanganan 401/403/500 & pesan user berbeda antar-halaman | forge | L | R-031 | W2-B5 |
| R-031 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 1, 27 Nov 2026)** — Kegagalan request ditelan senyap (`.catch(() => {})`) → tanpa umpan balik | PRODUCT_AUDIT@PA-007 · `checkout-dialog.tsx:106,115,129`, `app/page.tsx:47`, `kds/page.tsx:86`, `finance/tax/page.tsx:51`, `reports/page.tsx:133` | UI tampak "berhasil" dengan data kosong saat backend gagal | forge | M | — | W2-B5 |
| R-032 | P2 | Laundry: lokasi rak "READY_FOR_PICKUP" selalu hardcoded "Rak A-01" | PRODUCT_AUDIT@PA-008 · `laundry/page.tsx:320` (field `:38,104,266-268`) | Data lokasi rak tidak bermakna → pelanggan diarahkan ke rak salah saat ambil barang | nova (+forge) | M | — | W2-B5 |
| R-033 | P2 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 4, 27 Nov 2026 — verdict `DOCS/refinement/W2F_VERIFICATION.md`)** — Laundry: daftar tiket gagal memuat tanpa pesan (hanya cek `json.success`); kini `apiFetch` + `throw new ApiError` saat `success === false` + toast. Probe ulang NEXUS: `HTTP 200 + {success:false}` → pesan tampil | PRODUCT_AUDIT@PA-009 · `laundry/page.tsx:78-88` | Lihat data usang/kosong tanpa tahu ada kegagalan | forge | S | R-030 | W2-B5 |
| R-034 | P2 | `/register` bukan pendaftaran akun — hanya form permintaan demo (klaim "Uji Coba" menyesatkan) | PRODUCT_AUDIT@PA-010 · `register/page.tsx:54` (POST `/api/demo-requests`) | Calon pelanggan mengira mendaftar akun; alur onboarding tidak transparan | atlas → forge | S | Kapten (§5) | W2-B6 |
| R-035 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 1, 27 Nov 2026)** — `confirm-dialog.tsx` fallback `window.confirm` (celah aturan #6 bila provider absen) | PRODUCT_AUDIT@PA-011 · `shared/confirm-dialog.tsx:105` · `layout.tsx:5,254` | Celah bila komponen dipakai di luar provider (Storybook/test) | forge | S | R-029 | W2-B5 |
| R-036 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 2, 27 Nov 2026)** — Menu notifikasi hanya tampil "Notifikasi belum tersedia" (satu teks untuk empty & error) | PRODUCT_AUDIT@PA-015 · `layout/notification-menu.tsx:208` | Kegagalan muat tampak seperti fitur belum ada → menyulitkan diagnosis | muse (+forge) | S | — | W2-B6 |
| R-037 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 2, 27 Nov 2026)** — `/platform/owners`: CTA "Tambah Owner" ganda | PRODUCT_AUDIT@PA-016 · `platform/owners/page.tsx` (PageHeader + Card header) | Dua aksi identik membingungkan, tidak konsisten dgn halaman platform lain | forge | S | — | W2-B6 |
| R-038 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 4, 27 Nov 2026 — verdict `DOCS/refinement/W2F_VERIFICATION.md`)** — `customers/page.tsx` menampilkan `err.message` mentah yang bisa &ldquo;undefined&rdquo;; 4 blok catch kini `err instanceof ApiError ? err.message : &ldquo;Gagal …&rdquo;` (dibuktikan `git diff`) | PRODUCT_AUDIT@PA-018 · `customers/page.tsx:192` | Toast error kosong/"undefined" → membingungkan pengguna | forge | S | R-030 | W2-B5 |
| R-039 | P3 | Hapus produk hanya ADMIN; MANAGER/INVENTORY tidak bisa (perlu kebijakan) | PRODUCT_AUDIT@PA-021 · `products/page.tsx:152` vs grup `/products` di `lib/rbac.ts` | Perilaku tidak konsisten & tidak terdokumentasi → perlu keputusan kebijakan | atlas → forge | S | Kapten (§5) | W2-B6 |
| R-040 | P3 | `sales/page.tsx` menyisakan cabang khusus CASHIER (mungkin tak berlaku untuk ACCOUNTANT) | PRODUCT_AUDIT@PA-022 · `sales/page.tsx:178` vs `SALES_READ_ROLES` | Keterangan CASHIER-spesifik bisa membingungkan peran lain (**Unconfirmed Hypothesis**) | forge | S | verifikasi perilaku | W2-B6 |
| R-041 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 2, 27 Nov 2026)** — Envelope error `POST /api/sales` tidak konsisten dengan standar API | LOGIC_AUDIT@LG-007 · `api/sales/route.ts:1015-1018,1064` vs `lib/api-response.ts` (`jsonError`) | Klien/konsumen API harus menangani 2 bentuk amplop error | nova | M | — | W2-B5 |

### WAVE 3 — Hiasan/P3, token, kebersihan & lint (21 item)

| ID | Sev | Judul | Sumber (doc@ID · file:line) | Dampak bisnis | Owner | Est | Dep | Batch |
|---|---|---|---|---|---|---|---|---|
| R-042 | P3 | 264 lint warning (dominasi `no-explicit-any`) + `any` eksplisit di 11 halaman | BASELINE@B-03 **+** PRODUCT_AUDIT@PA-013 **+** PRODUCT_AUDIT@PA-023 · `lib/escpos/driver.ts`, `demo-seeder.ts`, `supervisor-pin-dialog.tsx` (any); `settings:10`, `finance/tax:5`, `inventory/transfers:4`, `sales/[id]:2`, dst. | Tunggakan lint menyembunyikan bug tipe & menurunkan sinyal CI | nova (+sage) | L | R-012 | W3-B3 |
| R-043 | P3 | Hex hardcoded alih-alih token (13 nilai unik, ~150 kemunculan) | DESIGN_SYSTEM_AUDIT@DS-005 · `kds/page.tsx:312,356,366,376,617` (`bg-[#EA580C]`) dst. | Ubah brand = puluhan suntingan; rawan salah ketik nilai | nova | M | R-028 | W3-B1 |
| R-044 | P3 | `font-family` heading inline berulang + redundan | DESIGN_SYSTEM_AUDIT@DS-009 · `page-header.tsx:42`, `empty-state.tsx:35` | Inline style menutup peluang override tema | nova | S | R-014 | W3-B1 |
| R-045 | P3 | Ukuran teks arbitrer `text-[10px]/[11px]` untuk eyebrow/label | DESIGN_SYSTEM_AUDIT@DS-010 **+** DESIGN_SYSTEM_AUDIT@DS-029 · `page-header.tsx:36`, `product-search.tsx:309`, `kds/page.tsx:169` | Label mikro tidak ter-token (gabung DS-029 sebagai item kebersihan) | nova | S | — | W3-B1 |
| R-046 | P3 | Tombol primér di-`override` inline (`h-8`, warna manual) — 112 kemunculan | DESIGN_SYSTEM_AUDIT@DS-014 · `dashboard/page.tsx:217`, `product-search.tsx:212,223,238`, `checkout-dialog.tsx:528,538`, `laundry/page.tsx:297` | Variasi tombol tak konsisten (ukuran & warna ad-hoc) | nova | M | — | W3-B2 |
| R-047 | P3 | Varian `Button` `danger` & `destructive` identik | DESIGN_SYSTEM_AUDIT@DS-015 · `ui/button.tsx:17-20` | Dua nama untuk tampilan sama → kebingungan pemilihan | nova | S | — | W3-B2 |
| R-048 | P3 | Chip kategori POS memakai `neo-badge` langsung, bukan `Badge` | DESIGN_SYSTEM_AUDIT@DS-016 · `product-search.tsx:236,253` | Gaya chip menyimpang dari badge lain | nova | S | R-016 | W3-B2 |
| R-049 | P3 | Prop `EmptyState.actionHref` dideklarasikan tapi tak dipakai | DESIGN_SYSTEM_AUDIT@DS-017 · `shared/empty-state.tsx:11` | Pemanggil yang mengisi prop tidak mendapat tombol (prop mati) | nova | S | — | W3-B2 |
| R-050 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 5, 27 Nov 2026 — `W2G_VERIFICATION.md`)** — item sidebar terukur **15 item, min=maks 40 px** (logo 28→40, Keluar 32→40); tab bawah sudah ≥43 px (`min-h-10` no-op). Sisa navbar (32/36 px) → R-077. — Item `sidebar` & tab bawah di bawah 40px | DESIGN_SYSTEM_AUDIT@DS-021 · `layout/sidebar.tsx:91`, `layout/bottom-tab.tsx:74` | Target sentuh <40px pada tab bawah (dampak sedang) | nova | S | — | W3-B2 |
| R-051 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 5)** — 3 tombol quick-action terukur 40 px; /dashboard desktop sisa 2 kontrol <40 px, keduanya di navbar (R-077). — Tombol quick-action dashboard 32px | DESIGN_SYSTEM_AUDIT@DS-022 · `dashboard/page.tsx:217` · `metrics.json` | Area sentuh di bawah standar | nova | S | — | W3-B2 |
| R-052 | P3 | Radius tidak konsisten antar primitif (12/14/10 px) | DESIGN_SYSTEM_AUDIT@DS-023 · `.neo-card` 0.75rem vs `rounded-xl` vs `rounded-lg` | Tiga radius untuk elemen sejajar → sudut tak serasi | muse | S | — | W3-B1 |
| R-053 | P3 | Dua sistem shadow (`neo-shadow*` vs `shadow-*` Tailwind) | DESIGN_SYSTEM_AUDIT@DS-024 · `globals.css` vs `page-header.tsx:30`, `datetime` | Campur shadow kustom & Tailwind | muse | S | R-052 | W3-B1 |
| R-054 | P3 | **✅ SELESAI & TERVERIFIKASI (W2 putaran 5)** — AX tree /pos: 0 tombol bernama kosong; toggle kisi/daftar bernama + `aria-pressed`; 4 `aria-label` baru di `pos/page.tsx` + tombol X banner dashboard. — Tombol ikon-only tanpa `aria-label` eksplisit | DESIGN_SYSTEM_AUDIT@DS-027 · `pos/page.tsx:70,94,105`, ikon aksi dashboard | `title` bukan accessible name andal untuk semua AT | nova | S | R-015 | W3-B2 |
| R-055 | P3 | Utilitas CSS dead-code ber-off-brand (10 utilitas, 0 pemakaian) | DESIGN_SYSTEM_AUDIT@DS-028 · `globals.css` (`glow-orange`, `glow-blue`, `gradient-*`, `luxury-glass-card`, `neo-button`, `neo-shadow-lg`, `bg-dot-pattern`, `bg-grid-pattern`) | Kode mati menyimpan nilai off-brand → bom waktu bila dipakai ulang. **NEXUS 27 Nov 2026:** `.glow-blue` kini bernilai oranye (Glow) setelah R-028 → nama kelas menyesatkan, ikut dirapikan di sini. | muse | S | R-028 | W3-B1 |
| R-056 | P3 | Varian `Badge` `ember` hardcoded `#EA580C` (bukan token) | DESIGN_SYSTEM_AUDIT@DS-030 · **NEXUS 27 Nov 2026:** peta kini di `src/lib/status-colors.ts` (varian `ember` → `text-[#EA580C]`); naikkan ke token `--color-kadai-ember` | Duplikasi nilai token di dalam primitif | nova | S | R-018 | W3-B1 |
| R-057 | P3 | `settings/page.tsx` memuat komentar mati "Delete User Dialog" tanpa dialog | PRODUCT_AUDIT@PA-017 · `settings/page.tsx:916` | Komentar menyesatkan (mengindikasikan dialog yang tidak ada) | forge | S | — | W3-B3 |
| R-058 | P3 | Harga paket di-hardcode di `/register` & metadata `/harga` → berisiko drift dari `TIER_PRICES` | PRODUCT_AUDIT@PA-019 · `register/page.tsx`, `harga/page.tsx:18,25` vs `lib/pricing.ts:14-18` | Ubah harga = angka di metadata SEO & CTA tidak ikut berubah (salah info) | titan | M | — | W3-B4 |
| R-059 | P3 | `business-catalog.ts` mendaftarkan endpoint tak-ada `/api/laundry` di allowlist vertikal | PRODUCT_AUDIT@PA-020 · `lib/business-catalog.ts:135` · (route nyata hanya `laundry/jobs`, `laundry/track`) | Entri allowlist usang → menandakan allowlist tak terverifikasi | titan | S | — | W3-B3 |
| R-060 | P3 | Helper mati `calculateGrossProfit` tak menyertakan `roundingAmount` | LOGIC_AUDIT@LG-002 · `lib/pricing-rates.ts:126` (hanya dipakai `tests/pricing-rates.test.ts`) | Uji menyiratkan identitas laba tak lengkap (selisih 40 pada pembulatan) | forge | S | R-005 | W3-B3 |
| R-061 | P3 | Placeholder pencarian POS terpotong di 390px | PROGRESS.md (temuan NEXUS) · `components/pos/product-search.tsx:198` | Teks bantuan pencarian tak terbaca di layar kasir mobile | nova | S | — | W3-B4 |
| R-062 | P3 | Dev-mode CSP tanpa `unsafe-eval` memicu error konsol React (dev saja) | PROGRESS.md (temuan NEXUS) · `next.config.ts:24` (CSP `sandbox`) — **perlu verifikasi** | Noise konsol saat dev; tidak terlihat di produksi | aegis | S | verifikasi | W3-B4 |

---

## 2. Gelombang Eksekusi & Alasan Urutan

| Wave | Fokus | Jumlah | Alasan urutan |
|---|---|---|---|
| **Wave 1** | Blocker & risiko uang/keamanan | 13 | Mendahulukan (a) gate CI hijau (R-011/R-012/R-013) agar setiap perubahan berikut punya jaring pengaman, (b) otorisasi yang memblokir peran sah (R-001/R-002), (c) kebenaran angka uang/pajak & billing (R-005..R-009) yang berdampak langsung ke laporan & pendapatan, dan (d) tinjauan isolasi tenant (R-010). Semua item lain menumpang di atas fondasi ini. |
| **Wave 2** | Konsistensi UI/UX + kontrak heading/table + penanganan error | 28 | Setelah fondasi benar: menyeragamkan **kontrak** (heading tunggal R-014, tabel primitif R-022, peta status R-018) sebelum menyentuh 78 badge & 23 tabel; lalu POS kasir (R-015/R-016) yang paling kritis secara operasional, diikuti error/fetch handling (R-030/R-031/R-033) yang menutupi kegagalan nyata. Kontrak dulu → baru permukaan. |
| **Wave 3** | Hiasan/P3, token, kebersihan & lint | 21 | Item berisiko rendah & tidak mengubah perilaku bisnis. Token/warna (R-043/R-052/R-055/R-056) dan lint (R-042) dikerjakan terakhir agar tidak menabrak file yang disentuh Wave 1–2, dan agar sapu lint menangkap sisa dari perubahan sebelumnya. |

> **Aturan anti-tabrakan file (dari DESIGN_SYSTEM_SPEC §7):** `globals.css` hanya disentuh **muse**
> (sekali, di awal Wave 2/3 untuk R-028/R-052/R-053/R-055); file `.tsx` per-area hanya disentuh **nova/forge**
> secara berurutan. Satu file = satu agent.

---

## 3. Perlu Verifikasi Dulu (temuan tanpa bukti perintah+output penuh)

> Bagian ini menandai temuan yang **sebagian atau seluruhnya hanya inferensi/teori** agar NEXUS tidak
> salah melaporkannya sebagai bug terbukti.

| ID | Temuan | Status bukti | Yang harus diverifikasi |
|---|---|---|---|
| R-040 | `sales/page.tsx:178` cabang CASHIER relevan untuk ACCOUNTANT | **Unconfirmed Hypothesis** (fakta cabang = terverifikasi dari kode; dampak tidak) | Bandingkan tampilan `/sales` sebagai ACCOUNTANT vs CASHIER |
| R-010 | Scope `order` & `laundry/track` (dan `auth/*` publik) | **Unconfirmed Hypothesis**; 3 route sudah dikonfirmasi aman (`profile`, `platform/owners`) | Uji akses lintas-tenant per route publik; pastikan scope dari token/meja |
| R-008 | Dampak finansial refund tidak membalik SETTLE | Asimetri kode **terkonfirmasi**; dampak finansial **Unconfirmed Hypothesis** | Baca `referral-engine.ts`, jalankan SETTLE→REFUND, periksa langganan & komisi |
| R-004 | QR Self-Order "sengaja dibatasi" | Perilaku (POST 403, `selfOrderEnabled:false`) **terverifikasi**; klasifikasi produk = keputusan, bukan bug | Keputusan Kapten (§5) |
| R-034 | `/register` = permintaan demo | Perilaku **terverifikasi** (`register/page.tsx:54`); "menyesatkan" = penilaian UX | Keputusan Kapten (§5) |
| R-039 | Hapus produk hanya ADMIN | Fakta kode **terverifikasi** (`products/page.tsx:152`); apakah kebijakan = keputusan | Keputusan Kapten (§5) |
| R-003 | White-label struk | Hardcode `"KADAI"` **terverifikasi**; apakah wajib nama tenant = keputusan | Keputusan Kapten (§5) |
| R-062 | Dev-mode CSP memicu error konsol React | **Inferensi dari PROGRESS**; saya hanya menemukan CSP `sandbox` di `next.config.ts:24` | Reproduksi error konsol di mode dev; telusuri sumber header CSP |
| R-061 | Placeholder POS terpotong di 390px | String placeholder **terverifikasi** ada (`product-search.tsx:198`); pemotongan visual = klaim NEXUS | Rekam 390px, ukur overflow placeholder |
| R-009 | Blokir permanen idempotency lintas-tenant | Perilaku 400 **terbukti** (`evidence/forge/12-idem-xtenant.json`); "memblokir permanen" = skenario | Uji klien kunci non-acak lintas-tenant |
| — | Ringkasan severity `PRODUCT_AUDIT.md` (P2=9/P3=13) | **Tidak konsisten** dengan label per-temuan (P2=10/P3=12) | Pakai label per-temuan (lihat §6 bukti hitung) |
| — | Ringkasan severity `DESIGN_SYSTEM_AUDIT.md` (P1=3/P2=16/P3=11) | **Tidak konsisten** dengan label per-temuan (P1=3/P2=12/P3=15) | Pakai label per-temuan (lihat §6 bukti hitung) |
| — | Jumlah `<table>` mentah | MUSE=23, tinjauan NEXUS=21 (`src/app`), hitung saya=24 (`src`, termasuk definisi) | Tetapkan scope hitung resmi (mis. hanya `src/app`) |

### 3.1 Temuan yang DIBATALKAN (jangan dimasukkan)
- **"POS kosong / tidak bisa jualan"** (dari screenshot MUSE) — **DIBATALKAN** oleh NEXUS: itu artefak cookie
  yang tidak cocok tenant. Probe Playwright + sesi MANAGER Resto → `/pos` 200, `/api/products` 200.
  Bukti: `evidence/nexus/pos-probe-mobile.png`. **Tidak dibuat ID backlog.** (PROGRESS.md, Review NEXUS atas MUSE-01.)

---

## 4. Penggabungan Temuan (dedupe) — 5 grup

| Grup | ID asal digabung | Menjadi | Alasan |
|---|---|---|---|
| G1 | `PA-014` + `B-01` | **R-011** | Masalah identik: uji `tables`/`FNB_WARUNG` usang (`business-catalog.test.ts:120` vs `business-catalog.ts:445`) |
| G2 | `PA-012` + `DS-006` | **R-014** | Masalah identik: halaman tanpa `PageHeader` / dua konvensi `<h1>` (PA-012: 9 halaman; DS-006: 10 — DS tambah `shifts`) |
| G3 | `B-02` + `PA-023` (klausa error) | **R-012** | Masalah identik: lint error `searchable-select.tsx:70` |
| G4 | `PA-013` + `B-03` + `PA-023` (klausa warning) | **R-042** | Masalah identik: 264 lint warning (dominasi `no-explicit-any`); `PA-023` dipecah sesuai severity (error→R-012, warning→R-042) |
| G5 | `DS-010` + `DS-029` | **R-045** | `DS-029` menyatakan sendiri "gabung ke DS-010" |

**Tidak digabung (dicatat sebagai overlap, bukan duplikat):** `PA-002`/`PA-007` berbagi 3 lokasi `.catch(() => {})`
outlet (kds/finance-tax/reports) — R-002 (kontrak RBAC) & R-031 (pola swallow) tetap dua ID karena akar masalah berbeda.

---

## 5. Butir yang Butuh Keputusan Kapten (OPEN QUESTION — blocker beberapa ID)

| # | Pertanyaan | Sumber | Menyentuh ID | Penanggung jawab |
|---|---|---|---|---|
| KD-P1 | QR Self-Order: aktifkan penuh (`POST /api/order` + validasi stok) **atau** turunkan jadi "katalog menu saja"? | PRODUCT_AUDIT §6-1 | R-004 | Kapten |
| KD-P2 | `/register`: jadikan signup nyata **atau** ubah label "Ajukan Demo"? | PRODUCT_AUDIT §6-2 | R-034 | Kapten |
| KD-P3 | Kebijakan hapus produk: ADMIN saja vs ADMIN/MANAGER? (tulis di `ATURAN-BISNIS.md`) | PRODUCT_AUDIT §6-3 | R-039 | Kapten |
| KD-P4 | Baca outlet: boleh KITCHEN/INVENTORY/ACCOUNTANT (read-only scope toko) atau filter eksklusif ADMIN/MANAGER? | PRODUCT_AUDIT §6-4 | R-002 | Kapten |
| KD-P5 | White-label struk: wajib cetak nama toko tenant? | PRODUCT_AUDIT §6-5 | R-003 | Kapten |
| KD-1 | Definisi **kanonik laba kotor** & perlakuan PB1 inklusif | LOGIC_AUDIT §5 KD-1 | R-005, R-006 | Kapten |
| KD-2 | **Peredaran bruto**: apakah `subtotal` inklusif memuat PB1? Service charge masuk? | LOGIC_AUDIT §5 KD-2 | R-007 | Kapten |
| KD-3 | Kebijakan **refund tagihan**: wajib membalik aktivasi langganan & komisi mitra? | LOGIC_AUDIT §5 KD-3 | R-008 | Kapten |
| KD-4 | Pertahankan/satukan/hapus helper `calculateGrossProfit`? | LOGIC_AUDIT §5 KD-4 | R-060 | Kapten |
| KD-D1 | Warna per-vertikal bisnis: satu aksen merek atau boleh warna sendiri? | DESIGN_SYSTEM_AUDIT §5-1 | R-019 | Kapten |
| KD-D2 | Semantik success/danger di luar 4 pilar: dipertahankan? | DESIGN_SYSTEM_AUDIT §5-2 | R-019, R-028 | Kapten |
| KD-D3 | Densitas tabel kasir vs laporan (angka padding final) | DESIGN_SYSTEM_AUDIT §5-3 | R-022 | Kapten |
| KD-D4 | Skala radius final (kartu 12 / kontrol 10 / chip 9999?) | DESIGN_SYSTEM_AUDIT §5-4 | R-052 | Kapten |
| KD-D5 | Strategi tabel mobile: indikator scroll vs kartu stacked? | DESIGN_SYSTEM_AUDIT §5-5 | R-025 | Kapten |
| KD-D6 | Token WhatsApp `--color-brand-whatsapp = #25D366` resmi? | DESIGN_SYSTEM_AUDIT §5-6 | R-043 | Kapten |

---

## 6. Ringkasan Angka

### 6.1 Total per severity (62 ID)
| Severity | Jumlah |
|---|---|
| P0 | **0** |
| P1 | **5** |
| P2 | **27** |
| P3 | **30** |
| **Total** | **62** |

### 6.2 Total per wave
| Wave | Jumlah | P1 | P2 | P3 |
|---|---|---|---|---|
| Wave 1 | 13 | 2 | 9 | 2 |
| Wave 2 | 28 | 3 | 18 | 7 |
| Wave 3 | 21 | 0 | 0 | 21 |
| **Total** | **62** | **5** | **27** | **30** |

### 6.3 Total per owner (owner utama/usul)
| Owner | Jumlah | Catatan |
|---|---|---|
| forge | 18 | backend/logika & penanganan error |
| nova | 30 | frontend & design system terapan |
| atlas | 3 | item butuh keputusan/kebijakan |
| muse | 5 | `globals.css`, token, spesifikasi radius/shadow |
| titan | 3 | konfigurasi/harga/allowlist & E2E |
| sage | 2 | uji & tinjauan scope |
| aegis | 1 | konfigurasi keamanan (CSP dev) |
| argus | 0 (co-owner R-013) | verifier/QA di tingkat gelombang |
| **Total** | **62** | |

> R-013 (E2E HTTP suite) owner utama = **titan** (sesuai `BASELINE.md` B-04; butuh build produksi + secret),
> **argus** sebagai co-owner eksekusi/verifikasi. ARGUS & AEGIS utamanya berperan sebagai **verifier gate
> per gelombang**, bukan pemilik banyak baris.

### 6.4 Angka sumber (raw, sebelum dedupe)
| Sumber | Jumlah temuan |
|---|---|
| PRODUCT_AUDIT.md (PA-001..023) | 23 |
| DESIGN_SYSTEM_AUDIT.md (DS-001..030) | 30 |
| LOGIC_AUDIT.md (LG-001..008) | 8 |
| BASELINE.md (B-01..04) | 4 |
| PROGRESS.md (temuan tambahan NEXUS, R-061/R-062) | 2 |
| **Total raw** | **67** (65 audit+baseline + 2 NEXUS) |
| Setelah dedupe (§4: 10 sumber → 5 baris, net −5) | 60 (dari 65 sumber audit+baseline) |
| **Total ID unik** | **60 + 2 (NEXUS) = 62** |

---

## 7. Bukti & Perintah Verifikasi

- **Path file ditulis:** `D:\Aplikasi\KADAI\DOCS\refinement\MASTER_BACKLOG.md`
- **Jumlah baris tabel backlog:** **62 baris** (13 Wave 1 + 28 Wave 2 + 21 Wave 3) — dihitung via `grep -c '^| R-'`
- **Temuan per severity (hasil hitung riil):** P0=0, P1=5, P2=27, P3=30 (lihat §6.1)

**Perintah yang dijalankan untuk menghitung & memverifikasi:**
1. `grep -nE "^### PA-[0-9]+ — \[" PRODUCT_AUDIT.md` → 23 temuan; `| grep -oE "P[0-9]" | sort | uniq -c` → 1×P1, 10×P2, 12×P3
2. `grep -nE "^\*\*DS-[0-9]+ — P[0-9]" DESIGN_SYSTEM_AUDIT.md` → 30; `| grep -oE "P[0-9]$" | sort | uniq -c` → 3×P1, 12×P2, 15×P3
3. `grep -nE "^- \*\*Severity\*\*: P[0-9]" LOGIC_AUDIT.md` → 8 (4×P2, 4×P3)
4. `grep -nE "B-0[0-9]|291|292|264 warning|1 error" baseline/baseline.log` → `1 error, 264 warnings`, `292 tests / 291 pass`
5. Verifikasi `file:line` di repo `kasir-pro/`: `sed -n` pada `finance/page.tsx:269-270`, `api/outlets/route.ts:19`, `sales/[id]/page.tsx:255`, `api/order/route.ts:135,146-151`, `catering/page.tsx:958`, `searchable-select.tsx:70`, `tests/business-catalog.test.ts:120`, `lib/business-catalog.ts:445`, `lib/reporting.ts:487`, `lib/hpp.ts:53`, `api/sales/route.ts:961`, `api/billing/invoices/[id]/route.ts:52-77`, `product-search.tsx:236,198`, `page-header.tsx:40-45`, `globals.css:139`, `api/finance/tax-summary/route.ts:104` — semua klaim lokasi **cocok** (selisih ≤1 baris pada 5 file).
6. Hitung UI: `grep -rl 'from "@/components/ui/table"' src | wc -l` = **0**; `grep -rn "<table" src | wc -l` = **24**; `grep -rn "<h1" "src/app/(dashboard)" | wc -l` = **10**; `grep -rl "PageHeader" src/app | wc -l` = **23**; `grep -n "Content-Security-Policy" next.config.ts` → `:24`.

**Batasan yang dipatuhi:** tidak mengubah kode aplikasi, tidak menjalankan migrasi/deploy, hanya membaca dokumen sumber + repo, hanya menulis `MASTER_BACKLOG.md`.

---

```
AGENT: ATLAS
TASK ID: KADAI-ATLAS-02
STATUS: COMPLETED
OBJECTIVE: Konsolidasi 23 temuan PRODUCT_AUDIT + 30 temuan DESIGN_SYSTEM_AUDIT + 8 temuan LOGIC_AUDIT + 4 backlog baseline menjadi satu MASTER_BACKLOG.md terprioritas ber-wave untuk eksekusi batch.
ACTIONS COMPLETED: Baca 6 dokumen sumber + repo (verifikasi file:line); hitung severity & jumlah temuan via grep; dedupe 5 grup; susun 62 ID R-xxx ke 3 wave + batch; susun §3 perlu-verifikasi, §5 keputusan Kapten, §6 ringkasan angka; tulis MASTER_BACKLOG.md.
FILES CHANGED: D:\Aplikasi\KADAI\DOCS\refinement\MASTER_BACKLOG.md (baru; tidak ada file lain disentuh).
TESTS EXECUTED: grep severity pada 3 audit + baseline.log; sed -n verifikasi 16 lokasi kode; grep hitung UI (table/h1/PageHeader/CSP).
TEST RESULTS: PA 23 (1P1/10P2/12P3), DS 30 (3P1/12P2/15P3), LG 8 (4P2/4P3), B 4 — semua label per-temuan cocok; 16 file:line tervalidasi.
EVIDENCE: 62 baris tabel (13+28+21); severity P0=0/P1=5/P2=27/P3=30; owner forge=18, nova=30, atlas=3, muse=5, titan=3, sage=2, aegis=1, argus=0(co).
RISKS: 2 temuan NEXUS di PROGRESS (R-061, R-062) belum saya reproduksi penuh → ditandai perlu verifikasi; ringkasan severity di PRODUCT_AUDIT & DESIGN_SYSTEM_AUDIT tidak konsisten dengan label per-temuan (memakai label per-temuan).
BLOCKERS: Tidak ada. Item R-004/R-034/R-039/R-003/R-005/R-006/R-007/R-008 terblokir keputusan Kapten (§5), bukan blocker teknis.
NEXT ACTION: NEXUS review MASTER_BACKLOG.md → Gate delegasi Wave 1 (batch W1-B1..B5) ke owner terkait.
```

## 7. Amandemen pasca-eksekusi (NEXUS, 24 Nov 2026)

Catatan: amandemen ini **tidak menambah baris** pada tabel §Wave (tetap 62 baris, R-001..R-062) supaya
angka hasil verifikasi ATLAS tetap utuh; butir baru dicatat di sini dengan ID lanjutan.

- **R-063 (P3, BARU, sudah selesai) — `react-hooks/purity`: `Date.now()` dipanggil saat render** di
  `src/app/(dashboard)/catering/page.tsx:196`. Inilah satu-satunya *error* yang mengunci gate `npm run lint`
  (`eslint.config.mjs:12` menyetel `react-hooks/set-state-in-effect` sebagai `"warn"`, jadi B-02/PA-023
  bukan penyebab gate merah). Ditemukan dan **sudah diperbaiki** di W1-B2 oleh nova (state `now` +
  refresh di jalur `load()`), di luar cakupan R-012 semula. Owner: nova · Sumber: temuan NEXUS W1-B2.
- **Koreksi R-012 + BASELINE@B-02:** item `searchable-select.tsx:70` adalah **warning**, bukan error;
  baris R-012 di Wave 1 sudah dianotasi ulang dan lokasi error sebenarnya dicantumkan.
- **Koreksi angka turunan:** total backlog efektif = **63 butir** (62 baris tabel + R-063 di amandemen);
  severity efektif P0=0 · P1=5 · P2=27 · P3=31.
- **Status eksekusi Wave 1:** R-011 **selesai + terverifikasi** (`npm run test:security` 292/292 dijalankan
  ulang oleh NEXUS), R-012 **selesai + terverifikasi statis** (`npx eslint . -f json` = 0 error / 263
  warning, `tsc --noEmit` exit 0), R-063 **selesai**; R-001/R-009/R-010/R-013 belum dilempar (slot delegasi
  concurrency 2 terpakai W1-B2).
- **R-064 (P2, BARU dari R-010/SEC-010-01) — DELETE gambar produk lintas-tenant tanpa cek kepemilikan.**
  `src/app/api/uploads/products/route.ts:61-90` hanya menggerbangi peran (`INVENTORY_ROLES`) dan mempercayai
  URL klien; `src/lib/product-image.ts:65-78` hanya `rm -f` (saringan path traversal saja). Bukti NEXUS:
  token INVENTORY/MANAGER → **200 `{"success":true}`** untuk URL apa pun, ACCOUNTANT → 403. Laten hari ini
  (`count(image) from products` = 0) tetapi 3 berkas yatim nyata ada di `public/uploads/products/`.
  Owner: forge · Status: **SELESAI & TERVERIFIKASI (W1-D + W1-E)** — endpoint `DELETE /api/uploads/products` tertutup & terbukti (403 lintas-tenant, 200 milik sendiri); jalur produk ditutup di W1-E (lihat R-068). Catatan W1-E: unggahan baru berprefiks storeId sehingga berkas legacy tanpa prefiks kini fail-closed (DB hari ini 0 produk ber-image → dampak nol).
- **R-065 (P3, BARU dari R-010/SEC-010-02) — `GET /api/auth/session` fail-open saat `storeId` NULL.**
  `src/app/api/auth/session/route.ts:14` → `findFirst({ where: storeId ? {id} : undefined })` mengembalikan
  store tenant sembarang. Bukti NEXUS: token `superadmin@kadai.asia` → `storeId cmr9a8cjc0000pm3vwemmrvk2`,
  `storeName KADAI`. Database: **hanya SUPER_ADMIN** punya `storeId` NULL (bukan kebocoran lintas-tenant,
  tapi konteks salah untuk peran platform) · Owner: forge · Status: **SELESAI & TERVERIFIKASI (W1-D)** — token SA → `storeId: null`, `storeName: null`, `store: null`; token tenant → store miliknya.
- **R-066 (P3, BARU dari R-010/SEC-010-03) — `admin/seed-demo` bisa dipicu tenant ADMIN (efek global).**
  `src/app/api/admin/seed-demo/route.ts:33-36` · Owner: forge · Status: **SELESAI & TERVERIFIKASI (W1-E)** — gate `ADMIN_ONLY_ROLES` → `PLATFORM_ROLES`; probe NEXUS: anon 401, ADMIN/MANAGER tenant 403 (seeder tidak jalan, snapshot DB identik), SUPER_ADMIN lolos gerbang lalu 500 karena env `KADAI_DEMO_PASSWORD`/`KADAI_DEMO_PIN_SECRET` tidak di-set di dev (bukan kegagalan otorisasi).
- **R-067 (P3, BARU dari R-010/SEC-010-04) — `order` tanpa meja → `storeId` NULL → 43 produk tanpa scope.**
  `src/app/api/order/route.ts:34-37,49-54` (probe P03 → 200) · Owner: forge · Status: **SELESAI & TERVERIFIKASI (W1-F)** — `GET /api/order` kini fail-closed **400** + pesan "belum terhubung ke cabang" bila meja/cabang tanpa `storeId`; kueri produk tidak lagi dieksekusi. Angka terukur NEXUS: produk aktif `storeId` NULL = **40** (bukan 43); pra-fix semuanya tersaji tanpa scope, kini **0**. Kontrol positif: meja diikat sementara ke outlet → 200 dengan 5 produk scope outlet, lalu dikembalikan → 400.
- **R-068 (P2, BARU dari verifikasi independen NEXUS atas W1-D) — `SEC-010-05`: fix SEC-010-01 ditembus lewat jalur produk.**
  Penghapusan gambar produk juga terjadi di `src/app/api/products/[id]/route.ts:193-195` (PUT: `deleteProductImageByUrl(existingProduct.image)`) dan jalur DELETE produk, memakai nilai `image` dari DB yang **tidak pernah divalidasi kepemilikannya** (`src/lib/validators/product.ts:13` = string bebas; `src/app/api/products/route.ts:244` menyimpan apa adanya). PoC NEXUS: tenant apotek `PUT /api/products/cmwt6tj0a002jo45akir1x2m2` body `{"image":"<URL berkas store grosir>"}` → **200**, lalu `PUT {"image":null}` → **200** dan berkas store grosir **TERHAPUS dari disk**. Jadi tenant mana pun (INVENTORY/MANAGER/ADMIN) masih bisa menghapus gambar tenant lain bila tahu URL-nya (URL memuat UUID acak → tidak bisa ditebak, tapi bisa bocor lewat halaman/ekspor). Bukti: `kasir-pro/evidence/nexus-verify/probe-sec010-output.txt`; laporan: `DOCS/refinement/W1D_VERIFICATION.md`.
  Owner: forge · Status: **SELESAI & TERVERIFIKASI (W1-E)** — kepemilikan `image` diverifikasi di sumber tulis (POST/PUT) **dan** di kedua titik hapus; bentuk URL dibatasi skema (`/uploads/products/<nama aman>.(png|jpg|webp)`). Probe independen NEXUS 20/20 PASS (`evidence/nexus-verify/w1e/`), termasuk uji lapis kedua: state pra-fix dipaksa di DB → berkas korban tetap utuh saat PUT `{image:null}`. Gate rilis fitur gambar produk: **LEPAS** (R-067 tetap terbuka, tidak berkaitan dengan gambar).
- **Catatan uji (dari verifikasi NEXUS W1-D, diperbarui W1-E):** uji regresi W1-D berbasis **regex sumber** sehingga meloloskan R-068 — uji perilaku wajib ditambahkan. W1-E sudah menambah 3 uji perilaku (helper kepemilikan + validator) yang GAGAL bila guard dibatalkan (demo-revert worker: 2 dari 3 gagal); sisa uji lama masih regex → rapuh terhadap refactor. Suite `scripts/e2e/*.py` (3 dari 5) tidak pernah keluar non-nol; runner titan menutupinya dengan vonis berbasis isi log (grep `GAGAL`) + cek `*.retry.log` → exit 1 (mitigasi sah, tetap disarankan menambah `sys.exit(1)`).
- **Koreksi klaim & metode aegis:** (a) daftar route tanpa `resolveTenantScope` = **35**, bukan 10; (b) laporan
  awal menyebut "0 berkas gambar" — salah, ada **3** (yatim); (c) middleware CSRF (403 tanpa `Origin`) adalah
  penghalang browser, bukan kontrol otorisasi — klien non-browser cukup menambahkan header `Origin`.
- **R-001 selesai + terverifikasi (W1-C):** gate klien `/finance` kini `canAccessPath` (sumber yang sama dengan
  middleware); bukti NEXUS: ACCOUNTANT 200 / CASHIER 307 / anon 401, `rbac.ts` tak berubah.
- **Perintah uji kanonik repo:** `npm run test` tidak terdefinisi di `package.json`; pakai `npm run test:security`
  (+ `test:referral`, `test:bot`). E2E HTTP = `npm run test:e2e` → `bash scripts/e2e/jalankan-semua.sh` (butuh
  `KADAI_BASE` + token; jalan terhadap dev server, tidak perlu build sendiri). Bukti log: `kasir-pro/evidence/r011/`.
- **Probe state-changing wajib menyertakan `Origin`/`Referer`** (mis. `Origin: http://localhost:3000`), jika tidak
  middleware CSRF membalas 403 `CSRF validation failed` dan hasil membingungkan (`Origin` mudah dipalsukan klien
  non-browser, jadi bukan kontrol otorisasi).
- **W1-F SELESAI + TERVERIFIKASI (NEXUS, 26 Nov 2026)** — laporan penuh: `DOCS/refinement/W1F_VERIFICATION.md`. Ringkas:
  - **R-005 / R-006 / R-007 / R-060 (KD-1/KD-2/KD-4)** — satu helper kanonik `calculateGrossProfit = calculateNetRevenue(totalAmount − taxAmount) − HPP` di `src/lib/pricing-rates.ts`, dipakai bersama oleh penyimpanan penjualan, KPI, seri grafik, `dashboard.ts`, dan `tax-summary`. Angka terukur NEXUS (tenant Resto, Nov 2026): bruto 5.859.000 (rumus lama) → **5.859.600** (kanonik, selisih 600 = Σ pembulatan); laba kotor **1.074.600** identik di KPI, grafik, dan Σ per-transaksi (Δ=0); 0 baris DB menyimpang dari rumus kanonik; probe modul: eksklusif 12.640/10.640, inklusif PB1 10% 100.000/70.000.
  - **R-002 (KD-P4)** — `GET /api/outlets` = `TENANT_READ_ROLES` (semua peran tenant, tanpa SUPER_ADMIN), tulis tetap ADMIN/MANAGER, `resolveTenantScope` dipertahankan. Probe hidup: CASHIER/KITCHEN/INVENTORY/ACCOUNTANT **200**, SUPER_ADMIN **403**, anon **401**, POST non-ADMIN/MANAGER **403**.
  - **R-067 (KD-P6)** — lihat status di atas (fail-closed 400).
  - **R-004 (KD-P1)** — QR self-order tetap **katalog menu saja**: `POST /api/order` **403**; kontrak KD-P1 ditegakkan di handler + UI + uji perilaku.
  - **Gate:** `npx tsc --noEmit` exit 0; `npm run test:security` **316 pass / 0 fail / exit 0**; probe HTTP independen NEXUS **22 PASS / 0 FAIL**.
  - **Perbaikan proses oleh NEXUS:** 3 berkas uji baru W1-F (`finance-profit-canon`, `outlets-read-access`, `order-scope`) **di-wire ke script `test:security`** (sebelumnya tidak dieksekusi gate → perlindungan regresi nol). Klaim task SCOPE "2 fail pre-existing di `pos-integrity.test.ts`" terbukti **artefak balapan** (task MONEY sedang menyunting berkas itu); tree final = 0 fail, tidak ada pekerjaan uji tersisa.
  - **Koreksi angka:** produk aktif `storeId` NULL = **40**, bukan 43.
  - **Risiko sisa:** tidak ada transaksi PB1 inklusif tarif>0 di DB dev (jalur inklusif terbukti di level modul, bukan E2E HTTP); render hidup `/order/[token]` belum diuji browser.
- **W1-G SELESAI + TERVERIFIKASI (NEXUS, 27 Nov 2026)** — laporan penuh: `DOCS/refinement/W1G_VERIFICATION.md`. Ringkas:
  - **R-008 / KD-3 (refund)** — `src/lib/billing-refund.ts` + `billing-refund-plan.ts` (logika murni): refund membalik seluruh efek SETTLE secara **idempoten** lewat klaim atomik `updateMany({id, status:"SETTLED"})`; `settleInvoice` kini menulis snapshot pra-SETTLE di activity log. Angka terukur ulang NEXUS (store w1gstore…0001 / INV-202611-0001): tier STARTER→**FREE**, langganan ACTIVE→**CANCELLED** (dijejak), lead 19800/99000→**0/0**, komisi asli di invoice **tetap 19800**, entri lawan **−19800** `period=KOMPENSASI-INV-202611-0001`. Kontrol HTTP NEXUS: refund ke-2 **200 `alreadyRefunded:true`** tanpa pembalikan kedua (jumlah payout identik sebelum/sesudah), refund invoice PENDING **409 `INVOICE_NOT_SETTLED`** fail-aman, anon **401**, owner tenant **403**, tenant demo **0 invoice/0 langganan**.
  - **R-009 (idempotensi penjualan)** — indeks unik global `sales_idempotencyKey_key` diganti komposit `(storeId, idempotencyKey)` via migrasi resmi `20261126130000_sales_idempotency_per_tenant`. Bukti NEXUS: indeks lama **hilang**/baru **ada**; satu kunci yang sama hidup di **2 toko berbeda**; **kontrol negatif** (toko sama+kunci sama, `ROLLBACK`) → `duplicate key … sales_storeId_idempotencyKey_key`; dua **kontrol positif** (toko beda/kunci beda) diterima. `storeId` NULL didokumentasikan (tiap NULL berbeda → aman, jalur checkout selalu mengisi storeId).
  - **Gate:** `npx tsc --noEmit` **exit 0**; `npm run test:security` **336 pass / 0 fail / 0 skipped / exit 0** (316 → +13 `refund-reversal` +7 `idempotency-scope`).
  - **Perbaikan proses oleh NEXUS:** (a) kedua uji baru **di-wire** ke `test:security` (worker tidak berizin menyentuh `package.json`); (b) penghalang `tsc` yang dilaporkan kedua worker **nyata** dan berasal dari artefak probe milik NEXUS sendiri (`evidence/nexus-verify/w1f/canon-probe.mts`, TS5097) → diperbaiki di akar lewat `tsconfig.json` `exclude: [..., "evidence"]` (percobaan `allowImportingTsExtensions` dibatalkan karena memunculkan 9× TS2578); (c) `idempotency-scope` **skip diam-diam tanpa `DATABASE_URL`** — gate menyediakan env sehingga 0 skipped, tapi jalankan manual tanpa env = proteksi semu.

- **W2 PUTARAN 1 SELESAI + TERVERIFIKASI (NEXUS, 27 Nov 2026)** — laporan penuh: `DOCS/refinement/W2AB_VERIFICATION.md`. Unit `deleg_96319ab6` (2 task leaf: `KADAI-W2-POS-A11Y`/nova, `KADAI-W2-DIALOG-ERR`/forge). Ringkas:
  - **R-015 / R-016 / R-027 (POS)** — kontrol POS kini `min-h-10` (40px) di header kasir + chip filter; heading POS tepat **satu** `<h1>` "Terminal Kasir POS" (`pos/page.tsx:61-63`), wordmark "KADAI" turun menjadi elemen non-heading. **Pengukuran ulang NEXUS** (Chrome sistem via CDP, `evidence/nexus-verify/w2/measure-pos.mjs`): desktop 1280×800 = 17 kontrol, **min 40,00 px, 0 di bawah 40**; mobile 390×844 = 19 kontrol, **min 32 px, 1 sisa** (`Tutup` di `components/pos/cart.tsx` — di luar berkas pemilik → ID turunan **R-069**).
  - **R-029 / R-035 (dialog)** — **bukti perilaku LIVE oleh NEXUS** (`evidence/nexus-verify/w2/interact-r029.mjs`): klik "Batalkan Pesanan" → dialog **aplikasi** ("Batalkan pesanan INV-20261127-0001? …") dengan tombol Tidak / Ya, batalkan; penghitung `window.confirm/alert/prompt` + event `dialog` = **0/0/0/0** sepanjang alur; dismiss "Tidak" tidak mengubah DB (`cateringStatus` tetap **BOOKED**, `updatedAt` 03:13:21Z vs klik 04:16Z). Fallback provider absen = `console.error` + `return false` (aksi destruktif tidak jalan). `window.confirm` di `src/**` = 0.
  - **R-031 (kegagalan request)** — **1 dari 5 titik terbukti LIVE oleh NEXUS**: `/api/outlets` diinjeksi **500** via CDP `Fetch.fulfillRequest` → `/kds` menampilkan **"Filter cabang tidak tersedia"** (bukan dropdown kosong). 4 titik lain (`reports:210`, `finance/tax:122`, `checkout-dialog`, `app/page.tsx`) bersandar pada sumber + uji perilaku `dialog-and-error-feedback.test.ts` — **tidak diklaim lebih**; keterbatasan hidrasi dev (CSP `unsafe-eval`) yang dilaporkan worker **nyata**.
  - **Gate:** `npx tsc --noEmit` **exit 0**; `npm run test:security` **355 pass / 0 fail / 0 skipped / exit 0** (336 → +8 `pos-touch-targets` +11 `dialog-and-error-feedback`).
  - **Perbaikan proses oleh NEXUS:** kedua uji baru **di-wire** ke `test:security`; sisa probe worker (`_tmp_repro.ts`) sudah bersih dari pohon; diff dua berkas POS **minimal** (hanya ukuran target sentuh + elemen heading, tanpa perubahan warna/spacing/radius).
- **R-069 (P1) — ✅ SELESAI & TERVERIFIKASI (W2 putaran 5, 27 Nov 2026 — `W2G_VERIFICATION.md`): terukur ulang NEXUS 40,00 × 58,88 px @390×844, panel turun ke top=844 setelah klik Tutup, 0/17 kontrol <40 px di /pos (keranjang kosong).** _(Temuan awal, verifikasi NEXUS W2 putaran 1: target sentuh `Tutup` di panel keranjang POS masih 32 px.)_
  `src/components/pos/cart.tsx` (tombol tutup panel keranjang, terukur 32 px pada 390×844; satu-satunya kontrol POS < 40 px yang tersisa). Efek: pada tablet/HP kasir, menutup keranjang butuh ketelitian tinggi di tengah transaksi. Owner: nova · S · berkas ini sudah 0 perubahan gelombang ini sehingga aman jadi task tunggal.
- **R-070 (P2) — ✅ SELESAI & TERVERIFIKASI (W2 putaran 5, 27 Nov 2026 — `W2G_VERIFICATION.md`): `catering.ts` 0 literal warna, 6 status via `statusColorClasses()`, `STATUS_COLORS` tetap 13 kunci (dipin golden test), `STATUS_COLORS_EXT` +21 varian — definisi kelas bersama, bukan peta status baru; 6 nilai byte-identik dengan peta lama.** _(Temuan awal, verifikasi NEXUS W2-E: peta status→kelas ke-4 masih hidup di `catering.ts`.)_
  `CATERING_STATUS_STYLES` (`catering.ts:29-31+`, 6 status: `BOOKED`/`CONFIRMED`/`IN_PRODUCTION`/`DELIVERED`/`COMPLETED`/`CANCELLED`) tetap menyimpan kelas mentah (`bg-indigo-50`, `bg-sky-50`, `bg-rose-600`, `line-through`) di luar `src/lib/status-colors.ts`. Efek: janji R-018 ("satu sumber kebenaran status") **belum utuh** — ubah 1 makna status catering masih butuh suntingan kedua; kelas ber-off-brand di file ini juga bagian dari R-019. Owner: nova · S · prasyarat R-018 (selesai). Batas: peta ini memetakan `cateringStatus` (string bisnis), bukan `StatusBadge` — perlu tambahan varian di modul kanonik, bukan sekadar impor.
- **R-071 (P3, BARU dari verifikasi NEXUS W2-E, 27 Nov 2026) — `.neo-table td { color: #0F172A }` nilai off-palet.**
  `globals.css:284` masih memakai literal `#0F172A` (slate tua) alih-alih token `--color-kadai-slate` (`#020617`) atau token teks; `.neo-table` sendiri sudah dipensiunkan pemakaiannya (lihat R-022/R-055). Efek: tabel Neo lama berpotensi tampil beda shade dari tabel baru. Owner: muse · S · gabungkan dengan R-055 saat menyapu `globals.css`.
- **R-072 (P2, BARU dari verifikasi NEXUS W2 putaran 4, 27 Nov 2026) — sisa `fetch` mentah di 4 halaman di luar lingkup R-030.**
  `products/page.tsx:532,552,566`, `reports/page.tsx:131`, `inventory/adjustments/page.tsx:125`, `inventory/restock/page.tsx:102` (6 pemanggilan `fetch(`). Efek: jalur gagal 4 halaman itu belum memakai amplop kanonik `apiFetch` yang baru diseragamkan R-030 — perilaku error antar-halaman bisa kembali berbeda. Owner: forge · S · prasyarat R-030 (selesai). Bukti: `grep -rn '[^.a-zA-Z]fetch(' --include=page.tsx src/app/` = 6.
- **R-073 (P3, BARU dari verifikasi NEXUS W2 putaran 4, 27 Nov 2026) — `apiFetch` belum memperlakukan amplop `{success:false}` (HTTP 200) sebagai kegagalan.**
  `src/lib/api.ts:67` hanya memeriksa `!res.ok`, sehingga tiap halaman menulis penjaganya sendiri (kini tersisa hanya `laundry/page.tsx` sebagai contoh sah dari R-033). Efek: aturan "balasan menandai gagal" tersebar dan bisa terlupa di halaman baru. Owner: forge · S · bergantung R-030/R-033 (selesai).
- **R-074 (P3, BARU dari verifikasi NEXUS W2 putaran 4, 27 Nov 2026) — hanya `/dashboard` yang menetapkan `metadata.title`.**
  Bukti SSR NEXUS: `/products` masih memakai judul root `KADAI - Satu Sistem untuk Gerai...`. Efek: masalah asli R-026 (tab kasir ganda tak terbaca) masih berlaku di halaman dashboard lain. Owner: nova · S · lanjutan R-026 (selesai).
- **R-075 (P3, BARU dari verifikasi NEXUS W2 putaran 4, 27 Nov 2026) — dua komponen kartu KPI masih hidup (R-023 baru sebagian).**
  `KpiCard` lokal (`components/dashboard/summary-cards.tsx`) vs `shared/stat-card.tsx` (dipakai 7 halaman). Penyatuan penuh mengubah tipografi terukur (angka 20px -> 24px, tinggi kartu berubah) sehingga **butuh keputusan desain** sebelum dikerjakan, bukan penggabungan mekanis. Owner: muse -> nova · M · lanjutan R-023.
- **R-076 (P2, BARU dari verifikasi NEXUS W2 putaran 5, 27 Nov 2026) — sisa kelas palet mentah inline di luar modul kanonik (R-017 belum tuntas).**
  Census NEXUS (regex DS-002, working tree): 57 baris repo-wide = 18 definisi sah di `src/lib/status-colors.ts` + **39 pemakaian inline di 23 berkas**. ±20 di antaranya badge/pil nyata: `components/dashboard/summary-cards.tsx` (6), `(dashboard)/dashboard/page.tsx` (1), `pos/checkout-dialog.tsx`, `pos/cash-movement-dialog.tsx`, `pos/product-import-dialog.tsx`, `pos/printer-settings-dialog.tsx` (3), `shared/thermal-receipt.tsx`, `shared/stat-card.tsx`, `lacak/page.tsx` (3), `kds/page.tsx` (2), `demo/page.tsx` (2), `referral-content.tsx` (2), `login/page.tsx`, `landing/brand-identity-section.tsx`, `landing/trust-social-proof-bar.tsx`. Sisanya permukaan non-badge (`<thead>` tabel ×4, panel info, kontainer ikon). Efek: janji R-018 ("satu sumber kebenaran status") belum utuh di sisa berkas ini. Owner: nova · M · **prasyarat keputusan desain MUSE untuk zona gelap KDS** (`kds/page.tsx` memakai palet gelap sendiri). Bukti: `evidence/nexus-verify/w2g/raw-palette-remaining.json`.
- **R-077 (P3, BARU dari verifikasi NEXUS W2 putaran 5, 27 Nov 2026) — sisa kontrol <40 px terukur (di luar berkas putaran 5).**
  Ukuran NEXUS via CDP: (a) `components/layout/navbar.tsx`/`notification-menu.tsx` — "Ciutkan navigasi" **32×32**, "Buka notifikasi" **36×36** (muncul di SEMUA halaman desktop); (b) `components/pos/cart-item.tsx` @390×844 — select FIFO **32**, tombol qty ± **28×28**, input qty **28**, tombol hapus **X 20×20** (hanya tampak saat keranjang berisi); (c) `(dashboard)/customers/page.tsx` @1280×800 — 5 chip filter tier **32 px** + 10 tombol aksi baris **28 px** (`h-7`), total **17/36** kontrol <40 px di halaman itu. Efek: target sentuh di bawah standar pada elemen yang paling sering dipakai kasir saat transaksi berjalan. Owner: nova · S.
- **Catatan lingkungan (W2):** overlay dev Next.js menampilkan pil merah "1 Issue" di sudut kiri bawah pada tangkapan layar pengukuran — artefak **dev-only**, bukan cacat produk. Tenant fixture uji `ZZ W2 Dialog-Err Catering` (`owner.catering.w2@kadai.asia`, booking `INV-20261127-0001`, `cateringStatus=BOOKED`) sengaja ditinggalkan sebagai fixture uji dialog; tenant demo Resto/Apotek/Grosir tetap tidak disentuh (0 invoice/0 langganan).
  - **Risiko sisa:** (1) pemulihan `stores.tier` bergantung snapshot → invoice SETTLE pra-perubahan tidak memulihkan tier (dev: 0 kasus); (2) `ReferralLead.status` sengaja tetap `SUBSCRIBED` (hanya angka uang dikoreksi); (3) fallback `rollback-period` bisa salah koreksi bila langganan diperpanjang tagihan lain; (4) **drift DB dev** (3 migrasi teraplikasi tanpa folder + tabel `*_bak_purge20261122`) membuat `prisma migrate dev` tetap gagal → utang teknis tersendiri; (5) cabang 409 idempotensi kini praktis tak terjangkau (defensif).
  - **Tidak ada temuan baru (R-xxx).** Dengan W1-G, Wave 1 tersisa hanya **R-010** (tinjauan 35 route tanpa `resolveTenantScope` — lihat `TENANT_SCOPE_REVIEW.md`) dan **R-012** (lint) sebelum Wave 2.



