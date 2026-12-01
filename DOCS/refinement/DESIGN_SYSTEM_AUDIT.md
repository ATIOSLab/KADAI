# KADAI — Audit Design System & Konsistensi UI/UX

- **Task ID:** KADAI-MUSE-01
- **Agent:** MUSE (UI/UX Designer, tim NEXUS)
- **Tanggal:** 24 Nov 2026
- **Repo:** `D:\Aplikasi\KADAI` (app `kasir-pro`) · Branch kerja `refinement/product-refinement-20261123`
- **Acuan inviolable:** `D:\Aplikasi\KADAI\BRAND_GUIDELINES.md` (identik dengan `kasir-pro\BRAND_GUIDELINES.md`, 6950 B) dan `src/app/globals.css` sebagai sumber token.
- **Sifat pekerjaan:** AUDIT (tidak mengubah kode aplikasi). Output hanya dokumen ini, `DESIGN_SYSTEM_SPEC.md`, dan artefak di `DOCS/refinement/evidence/muse/`.

---

## 1) Ringkasan + Angka

| Metrik | Nilai |
|---|---|
| File komponen UI (ui) | 12 |
| File komponen shared | 17 |
| File komponen layout | 6 |
| File chart dashboard | 7 |
| Halaman (`page.tsx`) total | 50 |
| Halaman menyentuh `<table>` mentah | 23 (dalam 50 halaman) |
| Total temuan | **30** |
| P1 (kritikal UX/kasir) | 3 |
| P2 (inkonsistensi jelas) | 16 |
| P3 (kerapian/dead-code) | 11 |
| Screenshot bukti | 15 (5 halaman × 3 viewport) + 1 `metrics.json` |
| Kelas warna Tailwind nge-`shade` (grep) | 1205 kemunculan |
| Nilai hex di `.tsx/.ts` | ~150 kemunculan, 13 nilai unik |
| Titik `bg-*-50 text-*-700` inline (badge status manual) | **78** |
| `formatCurrency/formatRupiah` | 195 vs `tabular-nums` hanya 68 → gap |
| Komponen `ui/table.tsx` | **0 pemakaian** (dead code) |

**Kesimpulan tingkat tinggi:** arsitektur token sudah benar dan brand-nya sudah kuat (Ember `#EA580C` benar-benar jadi `--color-accent-primary`), tetapi **lapisan halaman sudah "bocor" dari design system**: (a) ada **dua konvensi judul halaman** (10 halaman pakai `<h1>` inline `font-black`, sisanya `PageHeader` `font-bold`), (b) **78 badge status & 3 peta warna status** ditulis ulang inline alih-alih memakai `Badge`/`StatusBadge`, (c) **komponen `Table` tidak dipakai sama sekali** — 23 halaman menulis `<table>` mentah, (d) target sentuh di layar kasir (POS) **di bawah 40px**, dan (e) 4 utilitas warna/merek di `globals.css` memakai nilai **off-brand** (juga sebagian dead-code).

---

## 2) Peta Token Saat Ini + Penyimpangan vs Brand

### 2.1 Token resmi yang sudah ada (`src/app/globals.css`, `@theme`)

| Peran | Token CSS | Nilai | Sesuai brand? |
|---|---|---|---|
| Colok utama | `--color-accent-primary` | `#EA580C` | ✅ Ember |
| Colok sekunder | `--color-accent-secondary` | `#020617` | ✅ Slate |
| Aksen oranye terang | `--color-accent-orange` / `--color-kadai-glow` | `#FB923C` | ✅ Glow |
| Warning | `--color-accent-warning` / `--color-kadai-amber` | `#F59E0B` | ✅ Amber |
| Success | `--color-accent-success` | `#10B981` | ⚠️ di luar 4 pilar (semantik, wajar) |
| Danger | `--color-accent-danger` | `#EF4444` | ⚠️ di luar 4 pilar (semantik, wajar) |
| Slate merek | `--color-kadai-slate` | `#020617` | ✅ Slate |
| Surface utama | `--color-bg-main` | `#F8FAFC` | ✅ |
| Surface kartu | `--color-bg-card` | `#FFFFFF` | ✅ |
| Border hairline | `--color-border-default` | `#E2E8F0` | ✅ |
| Teks sekunder | `--color-text-secondary` | `#475569` | ✅ |
| Teks muted | `--color-text-muted` | `#64748B` | ✅ |
| Radius dasar | `--radius` | `0.625rem` (10px) | ✅ |
| Font heading | `--font-heading` | Bahnschrift→Saira→Segoe UI | ✅ |
| Font sans | `--font-sans` | Plus Jakarta Sans | ✅ |
| Font mono | `--font-mono` | Geist Mono/Consolas | ✅ |

### 2.2 Tabel penyimpangan token (nilai di luar brand / duplikat)

| # | Lokasi | Nilai aktual | Masalah | Seharusnya |
|---|---|---|---|---|
| T1 | `globals.css:139` `.glow-orange` | `rgba(244,81,11,..)` = `#F4510B` | Bukan Ember `#EA580C` | `#EA580C` / `color-mix` dari token |
| T2 | `globals.css:143` `.glow-blue` | `rgba(218,232,255,..)` | Biru — di luar palet (Slate/Ember/Glow/Amber) | hapus / ganti Glow |
| T3 | `globals.css:316` `.gradient-primary` | `#EA580C → #F97316` | `#F97316` (orange-500) off-brand | `#EA580C → #FB923C` (Ember→Glow) |
| T4 | `globals.css:320` `.gradient-secondary` | `#0F172A → #1E293B` | slate-900, bukan Slate merek `#020617` | `#020617 → #1E293B` |
| T5 | `globals.css:324` `.gradient-success` | `#10B981 → #059669` | hijau tak ter-token | pakai `--color-accent-success` |
| T6 | `globals.css:245` `.neo-input` border | `#CBD5E1` (slate-300) | Border input ≠ border hairline kartu `#E2E8F0` | samakan `--color-border-default` |
| T7 | `globals.css:276` `.neo-table` border | `#E2E8F0` | OK nilainya, tapi hardcoded (bukan var) | `var(--color-border-default)` |
| T8 | `src/components/shared/floating-whatsapp.tsx` + 5 file lain | `#25D366` (12×) | Hijau WhatsApp hardcoded, tak ter-token; varian hover `#20BD5A` beda nilai | token `--color-brand-whatsapp` |
| T9 | 6 file (mis. `sidebar.tsx`) | `#0F172A` (slate-900) | Border/hover memakai slate-900, bukan Slate merek `#020617` | `#020617` |

> Catatan: utilitas ber-off-brand **T1–T5 & T7 sebagian besar DEAD CODE** (lihat §3 Warna) — tapi tetap wajib dirapikan karena akan terpakai kembali oleh agent berikutnya.

---

## 3) Temuan Lengkap per Area

Format: **ID** · Severity · Lokasi · Masalah · Expected · Rekomendasi.

### A. WARNA & TOKEN

**DS-001 — P2 — Utilitas merek memakai nilai off-brand di `globals.css`**
- Lokasi: `globals.css:139` (`.glow-orange` `#F4510B`), `:143` (`.glow-blue`), `:316` (`.gradient-primary` `#F97316`), `:320` (`.gradient-secondary` `#0F172A`), `:324` (`.gradient-success`).
- Masalah: 5 utilitas kelas merek memakai warna di luar palet resmi 4 pilar. Meski saat ini 0 pemakaian (dead), siapa pun yang memakainya akan melahirkan warna palsu.
- Expected: seluruh glow/gradient diturunkan dari `--color-kadai-ember/glow/amber/slate`.
- Rekomendasi: ganti nilai di `globals.css`; hapus `.glow-blue` (tak dipakai). Agent: **muse** (CSS global, sekali saja).

**DS-002 — P2 — 78 badge status ditulis inline alih-alih `Badge`/`StatusBadge`**
- Lokasi contoh: seluruh halaman dashboard (`sales`, `shifts`, `customers`, `catering`, dst.). Pola terdeteksi 78×: `bg-emerald-50 text-emerald-700` / `bg-amber-50 text-amber-700` / `bg-rose-50 …`.
- Bukti: `grep -rEn "bg-(emerald|amber|rose|sky|slate)-(50|100).*text-.*-(600|700|800)"` → **78** hasil.
- Masalah: peta status→warna terduplikasi puluhan kali; ubah 1 makna status = 78 suntingan. Warna beda-beda shade antar halaman.
- Expected: satu sumber `StatusBadge` + `StatusTone` (sudah ada di `shared/status-badge.tsx`), dipakai seragam; `StatusBadge` kini hanya dipakai 4 file (semua di `platform/*`).
- Rekomendasi: migrasikan badge status ke `StatusBadge`; tambah tone yang belum ada. Agent: **nova**.

**DS-003 — P2 — Tiga definisi peta warna status yang saling menduplikasi**
- Lokasi: `ui/badge.tsx:12-20` (varian semantic), `shared/status-badge.tsx:6-13` (`toneClass`), `shared/stat-card.tsx:32-38` (`badgeClasses`).
- Masalah: 3 komponen mendefinisikan status→kelas sendiri; badge di konten & badge di KPI bisa tampil beda.
- Expected: satu modul peta (mis. `status-badge.tsx`) diimpor oleh `Badge`/`StatCard`/`StatusBadge`.
- Rekomendasi: `StatCard.badgeClasses` & varian semantic `Badge` menunjuk ke `StatusTone`. Agent: **nova**.

**DS-004 — P2 — Warna off-brand (biru/sky/purple/violet/indigo) di 8 file**
- Lokasi: `demo-requests/page.tsx:168,172,268` (`blue-*`), `laundry/page.tsx:297` (tombol utama `bg-blue-600`!), `shift-dialog.tsx:282,283,292,293,360` (`blue`/`purple`), `kds/page.tsx:169` (`sky-500`), `business-catalog.ts:484-507` (`purple`/`violet`), `catering.ts:29-31` (`sky`/`indigo`/`violet`), `status-badge.tsx:10` (`sky`).
- Masalah: warna di luar palet. Paling parah: **tombol aksi utama Laundry berwarna biru** (harus Ember), dan kartu metrik Demo-Request memakai biru.
- Expected: hanya Slate/Ember/Glow/Amber + semantik success/warning/danger; vertikal bisnis pakai satu warna aksen dari token.
- Rekomendasi: ganti biru→Ember/Glow, sky/purple/indigo→token semantik. Agent: **nova**.

**DS-005 — P3 — Hex hardcoded alih-alih token (13 nilai unik, ~150 kemunculan)**
- Lokasi: `#EA580C` 42×, `#FB923C` 27×, `#F59E0B` 17×, `#64748B` 14×, `#E2E8F0` 12×, `#020617` 11×, dst. (mis. `kds/page.tsx:312,356,366,376,617` memakai `bg-[#EA580C]` alih-alih `bg-accent-primary`).
- Masalah: nilai brand diulang sebagai literal; ganti brand = puluhan suntingan; rawan salah ketik (mis. `#20BD5A` vs `#25D366`).
- Expected: pakai token/kelas (`bg-accent-primary`, `text-text-muted`, `border-border-default`).
- Rekomendasi: sapu bertahap per folder. Agent: **nova**.

### B. TIPOGRAFI

**DS-006 — P1 — Dua konvensi `<h1>` halaman yang berbeda (dampak seluruh aplikasi)**
- Lokasi inline `font-black`: `customers/page.tsx:215`, `demo-requests/page.tsx:109`, `finance/tax/page.tsx:81`, `inventory/transfers/page.tsx:293`, `kds/page.tsx:315`, `outlets/page.tsx:209`, `referrals/page.tsx:158`, `suppliers/page.tsx:149`, `tables/page.tsx:167`, `shifts/page.tsx` (10 halaman).
- Pembanding acuan `shared/page-header.tsx:40-45`: `text-2xl font-bold tracking-tight lg:text-3xl text-slate-950`.
- Masalah: 10 halaman memakai `text-2xl font-black ... text-slate-900/950` **tanpa** `lg:text-3xl`; 24+ halaman lain memakai `PageHeader` (`font-bold`, naik ke `text-3xl` di desktop). Akibat: bobot judul beda (black vs bold), warna beda (slate-900 vs 950), ukuran desktop beda (24 vs 30px) — judul terasa "beda aplikasi".
- Expected: satu komponen `PageHeader` untuk semua judul halaman dashboard.
- Rekomendasi: ganti 10 `<h1>` inline → `<PageHeader>`. Agent: **muse** (tentukan header) + **nova** (terapkan).

**DS-007 — P2 — Angka finansial tidak konsisten memakai `tabular-nums`**
- Lokasi: `formatCurrency/formatRupiah` **195×** vs `tabular-nums` hanya **68×**. Contoh KPI non-tabular: `demo-requests/page.tsx:138,148,160,172`; `finance/page.tsx:673,687,701,716`.
- Masalah: angka rupiah tidak rata kolom, "goyang" saat berubah; pada struk/laporan sulit dibandingkan.
- Expected: semua angka uang/jumlah memakai `tabular-nums` (atau `CurrencyDisplay`). `shared/currency-display.tsx` sudah punya `tabular-nums` tapi jarang dipakai.
- Rekomendasi: wajibkan `CurrencyDisplay` untuk semua tampilan uang. Agent: **nova**.

**DS-008 — P2 — Warna heading sama tapi 3 kelas berbeda**
- Lokasi: `text-slate-900` (`customers:215`, `suppliers:149`), `text-slate-950` (`demo-requests:109`, `referrals:158`), `text-foreground/text-text-primary` (komponen UI).
- Masalah: 3 cara menyatakan "teks judul". Padahal `text-slate-950` == token `#020617`.
- Expected: `text-foreground` (token) saja.
- Rekomendasi: jadikan `text-foreground` acuan; hapus literal slate-900/950. Agent: **nova**.

**DS-009 — P3 — `font-family` heading inline berulang + redundan**
- Lokasi: `page-header.tsx:42`, `empty-state.tsx:35` (`style={{ fontFamily: "var(--font-heading)" }}`).
- Masalah: `globals.css` `@layer base` sudah menetapkan `h1..h6 { font-family: var(--font-heading) }`; inline style berulang dan menutup peluang override tema.
- Expected: andalkan base layer.
- Rekomendasi: hapus inline style. Agent: **nova**.

**DS-010 — P3 — Ukuran teks arbitrer `text-[10px]/text-[11px]` untuk eyebrow/label**
- Lokasi: `page-header.tsx:36`, `product-search.tsx:309`, `kds/page.tsx:169`, dan lainnya.
- Masalah: label mikro tidak ter-token; ukuran bervariasi 10/11px.
- Expected: satu token ukuran label (mis. `--text-2xs`) atau kelas bersama.
- Rekomendasi: konsolidasi ke satu utilitas label. Agent: **nova**.

### C. KOMPONEN BERULANG

**DS-011 — P2 — Komponen `Table` (shadcn) TIDAK dipakai; 23 halaman menulis `<table>` mentah**
- Lokasi: `shared/... ` bukan — `ui/table.tsx:9` (`<table>)` **0 import**. Bukti: `grep -rl "from \"@/components/ui/table\"" src` → **0**; `grep -rn "<table" src` → **23** (mis. `sales/page.tsx:251`, `products/page.tsx:301`, `customers/page.tsx:260`, `catering/page.tsx:323` `min-w-[980px]`, `finance/page.tsx:862` `min-w-[980px]`, `inventory/page.tsx:300` `min-w-[580px]`, `shifts/page.tsx:286` `text-xs`).
- Masalah: primitif tabel resmi jadi dead-code; tiap halaman menulis pad/padding/densitas/`min-w` sendiri → tabel beda-beda (xs vs sm, min-w beda), perilaku scroll tak seragam.
- Expected: satu primitif `Table` (dengan `TableHeader/Body/Row/Cell`) dipakai semua halaman; `.neo-table` jadi pembungkus standar.
- Rekomendasi: standarkan tabel pada `ui/table.tsx` + `.neo-table`; tetapkan 1 densitas kasir & 1 densitas laporan. Agent: **nova**.

**DS-012 — P2 — Dua implementasi kartu KPI (duplikat fungsi)**
- Lokasi: `shared/stat-card.tsx` (acuan) vs `dashboard/summary-cards.tsx:20-72` (kustom, 6 konfigurasi warna hardcoded `#EA580C`/`#FB923C`/`text-orange-500`/`bg-slate-900/10`/`bg-rose-500/10`).
- Masalah: dua komponen untuk peran sama; dashboard memakai versi kustom → gaya kartu beda dari halaman lain.
- Expected: `summary-cards` memakai `StatCard`.
- Rekomendasi: refactor `summary-cards.tsx` memakai `StatCard`. Agent: **nova**.

**DS-013 — P2 — Tiga implementasi "select" berbeda**
- Lokasi: `ui/select.tsx` (14 pemakaian) · `shared/searchable-select.tsx` (12 pemakaian) · native `<select>` (**16 tempat**, mis. `settings/page.tsx:391,410,507,522`, `catering/page.tsx:733,845`, `finance/tax/page.tsx:108`, `register/page.tsx:290,301`).
- Masalah: 3 kontrol pemilih berbeda gaya & perilaku (aksesibilitas native select tak konsisten dgn komponen Radix).
- Expected: semua pemilih memakai `Select` atau `SearchableSelect` (bila butuh cari).
- Rekomendasi: ganti 16 native `<select>` → komponen standar. Agent: **nova**.

**DS-014 — P3 — Tombol primér yang di-`override` inline (`h-8`, warna manual)**
- Lokasi: 112 kemunculan kelas primér di luar `ui/button.tsx`; contoh `dashboard/page.tsx:217` (`className="h-8 text-xs ... bg-accent-primary"`), `product-search.tsx:212,223,238`, `checkout-dialog.tsx:528,538`, `laundry/page.tsx:297` (biru).
- Masalah: variasi tombol primér tak konsisten (ukuran & warna di-override ad-hoc).
- Expected: gunakan varian `Button` (`default/success/danger/outline/ghost`) + `size` yang ada; tambah varian bila memang perlu.
- Rekomendasi: hapus override `h-8`/warna manual; pakai `size="sm"` + varian. Agent: **nova**.

**DS-015 — P3 — Varian `Button` `danger` & `destructive` identik**
- Lokasi: `ui/button.tsx:17-20`.
- Masalah: dua nama untuk tampilan sama → kebingungan pemilihan.
- Expected: satu nama (mis. `destructive`) atau komposisi `variant`+`tone`.
- Rekomendasi: alias `danger`→`destructive`; dokumentasikan. Agent: **nova**.

**DS-016 — P3 — Chip kategori POS memakai `neo-badge` langsung, bukan `Badge`**
- Lokasi: `product-search.tsx:236,253` (`className="neo-badge whitespace-nowrap transition-all"`).
- Masalah: chip tak memakai `Badge`; gaya menyimpang dari badge lain.
- Expected: chip memakai `Badge`/tombol standar.
- Rekomendasi: ganti ke `Badge` dengan state terpilih. Agent: **nova**.

**DS-017 — P3 — Prop `EmptyState.actionHref` dideklarasikan tapi tidak dipakai**
- Lokasi: `shared/empty-state.tsx:11` (ada di interface, tidak di-destructure/`render`).
- Masalah: prop mati; pemanggil yang mengisinya tidak mendapat tombol.
- Expected: implementasi (render `Link`) atau hapus prop.
- Rekomendasi: implementasi `actionHref` → render `Link`, atau hapus. Agent: **nova**.

### D. LAYOUT, SPACING & RESPONSIF

**DS-018 — P1 — Target sentuh POS di bawah 40px (kritikal layar kasir)**
- Lokasi: `app/(pos)/pos/page.tsx:70,94,105` (`h-8` = 32px, tombol Printer/Kas/Shift/Tutup). Bukti: `metrics.json` `pos-mobile` → tombol header h=32–38.
- Masalah: tombol utama kasir 32px tinggi & ikon-only (~38px) — di bawah pedoman 40–44px; salah pencet saat sibuk.
- Expected: ≥40px (idealnya 44px) tinggi, area ikon ≥40px.
- Rekomendasi: gunakan `Button size="sm"` (h-9) atau `h-10`/`size-10`; `aria-label` untuk ikon-only. Agent: **muse** (tetapkan) + **nova** (terapkan).

**DS-019 — P1 — Chip filter kategori POS tinggi ~23px**
- Lokasi: `product-search.tsx:236,253` (`.neo-badge` = padding `0.2rem 0.55rem`).
- Bukti: `metrics.json` `pos-mobile` → elemen "Semua" h=23px.
- Masalah: chip filter tersentuh jari rawan salah; kritis alur kasir.
- Expected: chip ≥40px atau beri padding sentuh `min-h-10`.
- Rekomendasi: `min-h-10 px-3` pada chip. Agent: **nova**.

**DS-020 — P2 — Tabel di mobile memotong konten & tanpa affordance scroll**
- Lokasi: `sales/page.tsx:250-256` (empty-state `colSpan={8}` & kolom ke-8 terpotong). Bukti: `evidence/muse/sales-mobile.png` + `metrics.json` (tabel lebar 641px di viewport 390px).
- Masalah: pada mobile, header kolom terakhir & empty-state terpotong; pengguna tak tahu tabel bisa di-scroll.
- Expected: indikator scroll (gradient tepi) atau kartu stacked untuk mobile.
- Rekomendasi: tambah affordance scroll + `min-w` sadar-mobile. Agent: **muse** (desain) + **nova**.

**DS-021 — P3 — Item `sidebar` & tab bawah di bawah 40px**
- Lokasi: `layout/sidebar.tsx:91` (`h-9` = 36px, desktop-only) · `layout/bottom-tab.tsx:74` (tab non-POS tanpa `min-h`).
- Masalah: area sentuh < 40px (sidebar dampak rendah karena desktop; tab bawah dampak sedang).
- Expected: ≥40px pada elemen yang tampil di layar sentuh.
- Rekomendasi: `min-h-10` untuk tab bawah; sidebar desktop boleh tetap. Agent: **nova**.

**DS-022 — P3 — Tombol quick-action dashboard 32px**
- Lokasi: `dashboard/page.tsx:217` (`h-8`). Bukti: `metrics.json` `dashboard-mobile` (tombol "Produk Baru" h=32).
- Masalah: area sentuh di bawah standar.
- Expected: pakai `Button size="sm"` (h-9).
- Rekomendasi: buang `h-8`. Agent: **nova**.

**DS-023 — P3 — Radius tidak konsisten antar primitif**
- Lokasi: kartu `.neo-card` = `0.75rem` (12px) · pembungkus tabel & ikon header `rounded-xl` = `--radius-xl` (0.875rem/14px) · `Button`/`Badge` `rounded-lg` = `--radius-lg` (10px).
- Masalah: 3 radius untuk elemen sejajar; sudut kartu vs tabel vs tombol tidak serasi.
- Expected: skala radius tetap (mis. kartu 12, kontrol 10, chip 9999).
- Rekomendasi: tetapkan pemetaan radius di SPEC. Agent: **muse**.

**DS-024 — P3 — Dua sistem shadow (utilitas `neo-shadow*` vs `shadow-*` Tailwind)**
- Lokasi: `globals.css` `.neo-shadow/.neo-shadow-sm/.neo-shadow-lg` vs pemakaian `shadow-xs/2xs/sm/md` di komponen (`page-header.tsx:30`, `datetime`).
- Masalah: campur shadow kustom & Tailwind.
- Expected: satu sistem (pilih token Tailwind atau utilitas neo).
- Rekomendasi: standardkan pada utilitas `neo-shadow*` (brand) atau sebaliknya. Agent: **muse**.

### E. A11Y & SEMANTIK

**DS-025 — P2 — Halaman dashboard tak menetapkan `metadata.title` sendiri**
- Lokasi: `app/(dashboard)/dashboard/page.tsx` (tak ada `metadata`/`generateMetadata`); `app/(dashboard)/layout.tsx:4-9` hanya set `robots`. Bukti Playwright: `/dashboard`, `/products`, `/sales`, `/pos` semua berjudul **"KADAI - Satu Sistem untuk Gerai, Dapur, dan Pembukuan | Sistem Operasi Bisnis Indonesia"** (judul marketing `layout.tsx:81`).
- Masalah: tab/judul dokumen tidak menunjukkan halaman aktif (buruk untuk a11y & multi-tab kasir).
- Expected: tiap halaman set `title` (mis. "Penjualan · KADAI").
- Rekomendasi: tambah `export const metadata` per halaman dashboard. Agent: **nova**.

**DS-026 — P2 — Halaman POS tidak punya `<h1>` semantik**
- Lokasi: `app/(pos)/pos/page.tsx` — satu-satunya `<h1>` berisi wordmark "KADAI" `text-sm` (bukan judul halaman). Bukti: `metrics.json` `pos-*` → `h1info.text="KADAI"`, `size=14px`.
- Masalah: tidak ada landmark judul halaman untuk screen reader; hierarki heading rusak.
- Expected: `<h1>` = "Terminal Kasir" (visually-hidden bila perlu); wordmark bukan `<h1>`.
- Rekomendasi: jadikan wordmark `<span>` dan tambah `<h1>` halaman. Agent: **nova**.

**DS-027 — P3 — Tombol ikon-only tanpa `aria-label` eksplisit**
- Lokasi: `pos/page.tsx:70,94,105` (ikon Printer/Kas) hanya punya `title`; `dashboard` ikon aksi.
- Masalah: `title` bukan accessible name yang andal untuk semua AT.
- Expected: `aria-label` eksplisit.
- Rekomendasi: tambah `aria-label`. Agent: **nova**.

### F. DEAD-CODE & KEBERSIHAN DESIGN SYSTEM

**DS-028 — P3 — Utilitas CSS dead-code ber-off-brand**
- Lokasi: `globals.css` — `glow-orange`, `glow-blue`, `gradient-primary`, `gradient-secondary`, `gradient-success`, `luxury-glass-card`, `neo-button`, `neo-shadow-lg`, `bg-dot-pattern`, `bg-grid-pattern` (semua **0 pemakaian**, bukti grep).
- Masalah: kode mati menyimpan nilai off-brand → bom waktu bila dipakai ulang.
- Expected: hapus atau benahi nilainya.
- Rekomendasi: hapus dead-code & perlakukan warna di dalamnya lewat DS-001. Agent: **muse**.

**DS-029 — P3 — `text-[10px]`/hex untuk label kecil tidak ter-token** (gabung ke DS-010) — *dipertahankan sebagai item kebersihan bila tak ditangani DS-010.*

**DS-030 — P3 — Inkonsistensi `Badge` varian `ember` hardcoded `#EA580C`**
- Lokasi: `ui/badge.tsx` (varian `ember` memakai `#EA580C` literal, bukan `bg-accent-primary`).
- Masalah: duplikasi nilai token di dalam primitif.
- Expected: `bg-accent-primary`.
- Rekomendasi: ganti literal→token. Agent: **nova**.

---

## 4) Daftar File yang Harus Diubah + Urutan Kerja Aman

> Aturan anti-tabrakan: **`globals.css` hanya disentuh MUSE** (sekali, di awal). Worker **nova** menangani file `.tsx` per-area secara berurutan — tidak ada file yang disentuh dua agent.

**Fase 0 — MUSE (token & CSS, sekali):** `src/app/globals.css` (DS-001, DS-028, DS-023/024 keputusan).

**Fase 1 — Primitif (nova):**
1. `ui/badge.tsx` (DS-003, DS-030)
2. `shared/status-badge.tsx` (DS-003, sumber tunggal peta status)
3. `shared/stat-card.tsx` (DS-003, DS-012)
4. `shared/empty-state.tsx` (DS-009, DS-017)
5. `shared/page-header.tsx` (DS-009)
6. `ui/button.tsx` (DS-015)

**Fase 2 — Komponen bersama (nova):**
7. `dashboard/summary-cards.tsx` (DS-012)
8. `pos/product-search.tsx` (DS-016, DS-019)
9. `pos/shift-dialog.tsx` (DS-004)

**Fase 3 — Halaman (nova, satu per satu):**
- 10 halaman ber-`<h1>` inline → `PageHeader` (DS-006): `customers`, `demo-requests`, `finance/tax`, `inventory/transfers`, `kds`, `outlets`, `referrals`, `suppliers`, `tables`, `shifts`.
- Warna off-brand (DS-004): `demo-requests`, `laundry`, `kds`.
- Angka `tabular-nums` (DS-007): `demo-requests`, `finance`, dan audit lanjutan per halaman.
- Tabel → primitif (DS-011): 23 halaman (batch).
- Native `<select>` → komponen (DS-013): `settings`, `catering`, `finance/tax`, `register`.
- Metadata title (DS-025): semua `page.tsx` dashboard.

**Fase 4 — POS kiosk (muse desain → nova):** `app/(pos)/pos/page.tsx` (DS-018, DS-026, DS-027), `layout/bottom-tab.tsx` (DS-021), `dashboard/page.tsx` (DS-022).

**Fase 5 — Verifikasi (nova):** `npx tsc --noEmit`, `npx eslint .`, `npx next build`, plus ulang `metrics.json` (overflow=0, tap-target ≥40px).

---

## 5) Butir yang Butuh Keputusan Kapten (Desain)

1. **Warna vertikal bisnis** (`business-catalog.ts:484-507`): bolehkah tiap vertikal (resto/laundry/dll.) punya aksen warna sendiri, atau wajib semua turun dari Ember/Glow? (Rekomendasi MUSE: satu aksen merek + ikon pembeda.)
2. **Semantik success/danger** (`#10B981`/`#EF4444`) di luar 4 pilar: sah dipertahankan sebagai warna *fungsional*, atau harus diturunkan dari palet?
3. **Densitas tabel kasir vs laporan**: tetapkan 1 densitas untuk POS (padat, target sentuh ≥40px) dan 1 untuk laporan (nyaman). Konfirmasi angka padding final.
4. **Skala radius final** (kartu 12 / kontrol 10 / chip 9999?) — DS-023.
5. **Strategi tabel mobile**: indikator scroll vs kartu stacked — pilih satu (DS-020).
6. **Token WhatsApp** `--color-brand-whatsapp = #25D366` resmi? (DS-002 T8.)

---

## 6) Bukti

- Screenshot (15): `DOCS/refinement/evidence/muse/{landing,dashboard,products,sales,pos}-{mobile,tablet,desktop}.png`
- Metrik DOM: `DOCS/refinement/evidence/muse/metrics.json` (overflow, tap-target <40px, font/ukuran h1, jumlah tabel, judul dokumen)
- Skrip reporoduksi: `DOCS/refinement/evidence/muse/capture.mjs`
- Perintah kunci: `grep -rEn "<table\|from \"@/components/ui/table\"" src` → 23 : 0 · `grep -rEn "bg-(emerald|amber|rose)-(50|100)" src` → 78 · `grep -rnoE "#[0-9a-f]{6}" src` → 13 nilai unik.
