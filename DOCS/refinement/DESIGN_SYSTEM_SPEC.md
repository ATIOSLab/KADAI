# KADAI — Design System SPEC (executable untuk nova)

- **Task ID:** KADAI-MUSE-01 · **Sumber:** `DESIGN_SYSTEM_AUDIT.md` · **Status:** siap eksekusi
- Aturan: JANGAN menambah komponen baru dengan fungsi yang sudah ada. Pakai token/komponen acuan di bawah. Satu file hanya diubah satu agent.

## 1. TOKEN (satu sumber: `globals.css`)

Dipakai apa adanya (jangan tulis literal):

| Peran | Kelas Tailwind (dipakai di JSX) | Nilai |
|---|---|---|
| Aksi utama | `bg-accent-primary` / `text-accent-primary` | `#EA580C` |
| Aksi sekunder/gelap | `bg-accent-secondary` | `#020617` |
| Aksen terang | `text-accent-orange` / `--color-kadai-glow` | `#FB923C` |
| Warning | `text-accent-warning` | `#F59E0B` |
| Success | `text-accent-success` / `bg-accent-success` | `#10B981` |
| Danger | `text-accent-danger` / `bg-accent-danger` | `#EF4444` |
| Surface halaman | `bg-bg-main` | `#F8FAFC` |
| Surface kartu | `bg-bg-card` / `bg-card` | `#FFFFFF` |
| Border hairline | `border-border` / `border-border-default` | `#E2E8F0` |
| Teks judul | `text-foreground` | `#020617` |
| Teks isi | `text-text-secondary` | `#475569` |
| Teks mikro | `text-text-muted` | `#64748B` |
| Font heading | `--font-heading` (otomatis untuk `h1..h6`) | Bahnschrift→Saira |
| Font isi | `--font-sans` | Plus Jakarta Sans |
| Font angka/struk | `--font-mono` | Geist Mono |

**DILARANG di JSX halaman:** hex literal (`#EA580C`, `#FB923C`, `#0F172A`, dst.) dan kelas palet di luar token untuk makna merek (`text-blue-600`, `bg-blue-600`, `bg-sky-*`, `bg-purple-*`, `bg-violet-*`, `bg-indigo-*`, `bg-slate-900` sebagai warna merek).
**Benar:** `bg-accent-primary`, `text-foreground`, `border-border-default`, `text-text-muted`.
Khusus WhatsApp: gunakan kelas/token `--color-brand-whatsapp = #25D366` (hover `#1EBE5A`); nilai `#20BD5A` dihapus.

## 2. TIPOGRAFI

- **Judul halaman:** WAJIB `PageHeader` (`shared/page-header.tsx`). Jangan menulis `<h1>` inline di halaman dashboard. Satu h1 per halaman.
- Skala heading: h1 `text-2xl lg:text-3xl font-bold tracking-tight text-foreground`; h2 `text-lg font-bold`; eyebrow `text-[11px] font-bold uppercase tracking-[0.2em] text-text-muted`.
- Jangan set `fontFamily` inline — `@layer base` sudah mengaturnya.
- **Angka finansial/jumlah:** WAJIB `tabular-nums`. Untuk rupiah gunakan `CurrencyDisplay` (`shared/currency-display.tsx`). Contoh benar: `className="tabular-nums font-bold"`.

## 3. KOMPONEN ACUAN (jangan duplikasi)

| Kebutuhan | Komponen acuan | Catatan |
|---|---|---|
| Tombol | `ui/button.tsx` | varian: `default`/`secondary`/`success`/`danger`(=destructive)/`outline`/`ghost`/`link`; size `xs/sm/default/lg/icon/icon-sm/icon-lg`. Tanpa override `h-8`. |
| Badge netral | `ui/badge.tsx` | varian semantic memakai peta status tunggal |
| Badge status entitas | `shared/status-badge.tsx` (`StatusBadge`+`StatusTone`) | **sumber tunggal** peta status→warna |
| Kartu | `ui/card.tsx` (`.neo-card`) | |
| Kartu KPI | `shared/stat-card.tsx` | `summary-cards.tsx` WAJIB memakainya |
| Tabel | `ui/table.tsx` + pembungkus `.neo-table` | ganti 23 `<table>` mentah |
| Baris jumlah besar | `shared/currency-display.tsx` | tabular-nums |
| Kosong | `shared/empty-state.tsx` | implementasi/ hapus `actionHref` |
| Pilih | `ui/select.tsx` / `shared/searchable-select.tsx` | ganti semua `<select>` native |
| Konfirmasi | `ConfirmProvider` (`shared/confirm-dialog.tsx`) | **dilarang** `window.confirm/alert` |
| Halaman header | `shared/page-header.tsx` | |
| Skeleton | `shared/loading-skeleton.tsx` / `ui/skeleton.tsx` | |

Peta status tunggal (di `status-badge.tsx`), dipakai `Badge`+`StatCard`+`StatusBadge`:
`success: bg-emerald-50 text-emerald-700 border-emerald-200` · `warning: {amber}` · `danger: {rose}` · `info:` (ganti `sky`→ token netral/Ember) · `neutral: {slate}`.

## 4. SPACING, UKURAN & RADIUS

- Padding halaman: `p-4 pb-20 md:p-6 md:pb-8` (dari `dashboard-shell`).
- Jarak antar-blok: `gap-4` / `mb-6`; jarak dalam kartu `p-4`/`p-5`.
- Grid responsif baku: `grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4` untuk KPI; `grid-cols-1 md:grid-cols-2` untuk form.
- **Target sentuh minimum: 40px** (ideal 44px) untuk semua kontrol yang tampil di layar sentuh: `h-9`/`h-10`, `size-10`. Chip: `min-h-10 px-3`.
- Radius: kartu `rounded-xl`/`.neo-card` (12px), kontrol (button/input/select) `rounded-lg` (10px), chip/pill `rounded-full`. Jangan campur 10/12/14 pada elemen sejenis.
- Shadow: satu sistem — utilitas merek `.neo-shadow-sm` (kartu) / `.neo-shadow` (elevasi tinggi). Jangan campur dengan `shadow-md`.
- Tabel: satu densitas kasir (`text-sm`, `p-3`, target ≥40px) + satu laporan (`text-sm`,`p-3`); `text-xs` hanya untuk sub-label, bukan isi utama.

## 5. A11Y & SEMANTIK

- Tiap halaman dashboard: `export const metadata = { title: "<Nama> · KADAI" }`.
- POS: `<h1>` = "Terminal Kasir" (boleh `sr-only`); wordmark "kadaı" = `<span>`, bukan `<h1>`.
- Tombol ikon-only: WAJIB `aria-label` (mis. `aria-label="Cetak struk"`).
- Tabel scroll di mobile: beri affordance (gradien tepi) atau fallback kartu; jangan biarkan kolom/empty-state terpotong.

## 6. RESPONSIF (acuan baku)

- Breakpoint uji: mobile 390×844 · tablet 834×1112 · desktop 1440×900.
- Tidak boleh ada scroll horizontal halaman (overflow = 0). Tabel lebar → bungkus `overflow-x-auto` + `.neo-table`.
- POS kasir: satu kolom (produk) + keranjang di panel bawah/drawer pada mobile; kontrol ≥40px.

## 7. URUTAN EKSEKUSI (nova)

1. Primitif: badge → status-badge → stat-card → empty-state → page-header → button.
2. Summary-cards + komponen POS (product-search, shift-dialog).
3. Halaman: ganti `<h1>` inline→PageHeader (10 file) → warna off-brand → tabular-nums → tabel→primitif → select native → metadata.
4. Verifikasi: `npx tsc --noEmit` · `npx eslint .` · `npx next build` · ulang capture `metrics.json` (tap-target ≥40px, overflow 0).

## 8. ACCEPTANCE (uji)

- `grep -rn "from \"@/components/ui/table\"" src` → >0 (primitif tabel dipakai).
- `grep -rEn "bg-(blue|sky|purple|violet|indigo)-" src` → 0.
- `grep -rn "<h1" "src/app/(dashboard)"` → 0.
- `metrics.json`: tidak ada elemen interaktif < 40px di mobile; `overflow = 0` di semua halaman.
- `npx tsc --noEmit` = 0 error (tak ada regresi baru).
