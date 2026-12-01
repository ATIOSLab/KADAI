# KADAI Design System Specification

**Status:** Standardisasi Aktif (Commercial SaaS Standard)  
**Brand Identity:** Slate (`#020617`), Ember (`#EA580C`), Glow (`#FB923C`), Amber (`#F59E0B`)

---

## 1. Color Palette & Semantic Tokens

| Token CSS | Light Mode | Dark Mode | Penggunaan |
|---|---|---|---|
| `--background` | `#F8FAFC` | `#090D16` | Latar kanvas utama workspace |
| `--card` / `--bg-card` | `#FFFFFF` | `#0F172A` | Permukaan card, modal, popover, tabel |
| `--muted` / `--bg-main` | `#F1F5F9` | `#1E293B` | Permukaan sekunder, header tabel, chip pasif |
| `--foreground` / `--text-primary` | `#0F172A` | `#F8FAFC` | Teks utama & heading |
| `--muted-foreground` / `--text-muted` | `#64748B` | `#94A3B8` | Teks sekunder, label kolom, caption |
| `--border` / `--border-default` | `#E2E8F0` | `#1E293B` | Garis tepi card, tabel, separator |
| `--input` | `#CBD5E1` | `#334155` | Border default field input & select |
| `--primary` / `--accent-primary` | `#EA580C` | `#F97316` | Aksi utama, tombol CTA, status fokus |
| `--ring` | `#EA580C` | `#FB923C` | Indikator focus keyboard (`focus-visible:ring-2`) |
| `--accent-success` | `#10B981` | `#34D399` | Status sukses, pemasukan, stok aman |
| `--accent-warning` | `#F59E0B` | `#FBBF24` | Peringatan, proses berjalan, mendekati expired |
| `--accent-danger` / `--destructive` | `#F43F5E` | `#FB7185` | Aksi destruktif, stok habis, void, error |

> **Aturan Keras:** Utilitas `.neo-card`, `.neo-input`, `.neo-table`, dan komponen UI dilarang menulis hex putih/gelap mentah (`#FFFFFF`, `#0F172A`, `border-black/10`) secara hardcoded jika tersedia semantic CSS variable (`var(--card)`, `var(--border)`, `var(--foreground)`), kecuali kelas warna status di `src/lib/status-colors.ts` yang diaudit terpisah.

---

## 2. Typography Scale & Numeric Rules

- **Primary Sans:** `Plus Jakarta Sans` (`--font-sans`)
- **Monospace / POS Invoice / SKU:** `Geist Mono` (`--font-mono`)
- **Scale Standar:**
  - Page Heading (`h1` di `PageHeader`): `text-2xl lg:text-[28px] font-bold tracking-tight leading-tight`
  - Section Title (`h2`): `text-lg font-bold tracking-tight`
  - Card Title (`h3`): `text-base font-bold`
  - Body / Table Cell: `text-sm font-normal` (`14px`) dengan meta `text-xs font-medium text-text-muted` (`12px`)
  - Table Header / Eyebrow Label: `text-[11px] font-bold uppercase tracking-wider text-text-muted`
- **Tabular Numbers (`tabular-nums`):** Wajib pada seluruh nominal Rupiah (`Rp`), kuantitas stok, nomor urut/invoice, dan KPI values agar kolom & pergerakan angka stabil saat dibandingkan vertikal.

---

## 3. Spacing, Layout Gutters & Elevation

- **Workspace Container:** `DashboardShell` menyediakan padding kanonik (`p-4 pb-24 md:p-6 md:pb-8`).
  - Halaman di dalam `(dashboard)` **dilarang** menambahkan `p-4` atau `p-6` pada wrapper luar agar terhindar dari *double padding* di mobile `360px`.
  - Lebar maksimum nyaman untuk konten non-tabel lebar: `max-w-[1440px] mx-auto` agar layar `1920px` tetap proporsional.
- **Border Radius:**
  - Card / Panel / Modal: `rounded-2xl` (`16px`) atau `rounded-xl` (`12px`)
  - Input / Select / Button: `rounded-xl` (`12px`) atau `rounded-lg` (`8px`)
  - Chip / Pill Status: `rounded-full` atau `rounded-md`
- **Elevation:**
  - Card Default: `1px solid var(--border)` + `0 1px 2px rgb(2 6 23 / 0.04)` (bersih, tidak berlebihan)
  - Popover / Dropdown / Modal: `z-50`, border crisp + `shadow-xl`

---

## 4. Interactive Controls, Touch Targets & Accessibility (WCAG 2.2 AA)

- **Minimum Height Kontrol Utama & Aksi:** `h-10` (`40px`) di desktop, `min-h-10` / `h-11` (`44px`) di kontrol primer mobile & POS.
- **Icon-Only Buttons di Tabel & Dialog Close:** Wajib minimal `min-h-9 min-w-9` (`36px`) atau `h-10 w-10` (`40px`) pada touch/POS, serta **wajib** memiliki `aria-label` dan `title` deskriptif.
- **Keyboard Focus:** Seluruh tombol, input, select, link, tab, dan switch wajib menampilkan `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1`.
- **Form Labels:** Setiap `<input>`, `<select>`, dan `<textarea>` wajib terhubung ke `<Label htmlFor>` atau memiliki `aria-label` eksplisit.
