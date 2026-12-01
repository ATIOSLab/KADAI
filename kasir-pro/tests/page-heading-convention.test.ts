import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * KADAI-W2-H1-CONVENTION — R-014 (P1) + R-021 (P2).
 *
 * Satu kontrak heading: setiap halaman dashboard merender judul halamannya
 * lewat SATU komponen kanonik `@/components/shared/page-header` (`PageHeader`),
 * bukan `<h1>` inline bergaya sendiri (temuan DESIGN_SYSTEM_AUDIT@DS-006 /
 * PRODUCT_AUDIT@PA-012). Warna judul yang tadinya menyimpang
 * (`text-slate-900`/`text-slate-950` inline) kini ikut token `PageHeader`
 * (R-021 / DS-008).
 *
 * Uji ini memindai sumber; akan GAGAL bila `<h1>` inline `font-black`
 * dikembalikan ke salah satu dari 10 halaman, bila judul halaman tidak lagi
 * dirender `PageHeader`, atau bila teks judul yang dilihat pengguna berubah.
 *
 * Catatan penting — pengecualian `shifts`:
 * `shifts/page.tsx` sudah merender judul halamannya lewat `PageHeader`.
 * Satu-satunya literal `<h1>` di berkas itu berada di dalam STRING template
 * HTML Z-Report yang ditulis ke `window.open(...)` (dokumen cetak terpisah,
 * bukan DOM dashboard) — jadi bukan judul halaman dan tidak dihitung.
 */

const PAGES: Array<{ file: string; title: string; inlineH1: number }> = [
  {
    file: "src/app/(dashboard)/customers/page.tsx",
    title: "Direktori Pelanggan & Loyalitas",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/demo-requests/page.tsx",
    title: "Permohonan Demo & Prospek Klien",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/finance/tax/page.tsx",
    title: "Rekap Pajak Transaksi & Estimasi PPh",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/inventory/transfers/page.tsx",
    title: "Transfer Stok Antar Cabang",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/kds/page.tsx",
    title: "Kitchen Display System (KDS)",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/outlets/page.tsx",
    title: "Manajemen Multi-Cabang & Outlet",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/referrals/page.tsx",
    title: "Mitra Referral & Afiliasi Marketing",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/suppliers/page.tsx",
    title: "Manajemen Pemasok & Vendor",
    inlineH1: 0,
  },
  {
    file: "src/app/(dashboard)/tables/page.tsx",
    title: "Meja & QR Code Order",
    inlineH1: 0,
  },
  {
    // 1 literal `<h1>` = judul dokumen cetak Z-Report (window.open), bukan DOM.
    file: "src/app/(dashboard)/shifts/page.tsx",
    title: "Shift & Rekonsiliasi Kas",
    inlineH1: 1,
  },
];

const baca = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

const countMatches = (src: string, re: RegExp) => (src.match(re) ?? []).length;

// --- (1) setiap halaman merender judul lewat PageHeader ---------------------

test("R-014 setiap halaman judul dashboard memakai PageHeader kanonik", () => {
  for (const { file } of PAGES) {
    const src = baca(file);
    assert.match(
      src,
      /import\s*\{[^}]*\bPageHeader\b[^}]*\}\s*from\s*"@\/components\/shared\/page-header"/,
      `${file} tidak mengimpor PageHeader`
    );
    assert.ok(
      countMatches(src, /<PageHeader\b/g) >= 1,
      `${file} tidak merender <PageHeader>`
    );
  }
});

// --- (2) tidak ada `<h1>` inline yang tersisa -------------------------------

test("R-014 tidak ada <h1> inline yang tersisa di 10 halaman", () => {
  for (const { file, inlineH1 } of PAGES) {
    const src = baca(file);
    const found = countMatches(src, /<h1\b/g);
    assert.equal(
      found,
      inlineH1,
      `${file}: ada ${found} literal <h1>, diharapkan ${inlineH1}` +
        (inlineH1 === 0 ? " (judul harus dari PageHeader)" : " (hanya cetak Z-Report)")
    );
    // Konvensi lama: <h1 ... font-black ...> — jangan pernah kembali.
    assert.ok(
      !/<h1[^>]*font-black/.test(src),
      `${file}: masih ada <h1> inline bergaya font-black`
    );
  }
});

test("R-014 wordmark KADAI tidak dipakai sebagai <h1>", () => {
  for (const { file } of PAGES) {
    const src = baca(file);
    assert.ok(
      !/<h1[^>]*>\s*KADAI\s*<\/h1>/i.test(src),
      `${file}: wordmark KADAI menjadi <h1>`
    );
  }
});

test("R-014 satu-satunya <h1> di shifts berasal dari cetak Z-Report", () => {
  const src = baca("src/app/(dashboard)/shifts/page.tsx");
  assert.match(src, /<h1>Z-REPORT/, "literal <h1> shifts bukan judul cetak Z-Report");
  assert.match(
    src,
    /title="Shift & Rekonsiliasi Kas"/,
    "judul halaman shifts tidak lagi dirender PageHeader"
  );
});

// --- (3) teks judul (yang dilihat pengguna) TIDAK berubah -------------------

test("R-014 teks judul halaman tidak berubah", () => {
  for (const { file, title } of PAGES) {
    const src = baca(file);
    assert.ok(
      src.includes(`title="${title}"`),
      `${file}: judul PageHeader tidak lagi persis "${title}"`
    );
  }
});

// --- R-021: warna judul yang menyimpang diseragamkan ------------------------

test("R-021 customers/suppliers/demo-requests/referrals tak lagi pakai kelas warna judul menyimpang", () => {
  const sebelumnya = [
    "src/app/(dashboard)/customers/page.tsx",
    "src/app/(dashboard)/suppliers/page.tsx",
    "src/app/(dashboard)/demo-requests/page.tsx",
    "src/app/(dashboard)/referrals/page.tsx",
  ];
  for (const file of sebelumnya) {
    const src = baca(file);
    // Judul kini dari PageHeader → tak ada lagi <h1> yang membawa text-slate-900/950.
    assert.ok(
      !/<h1[^>]*(text-slate-900|text-slate-950)/.test(src),
      `${file}: kelas warna judul menyimpang (text-slate-900/950) masih ada`
    );
  }
});

// --- komponen kanonik itu sendiri: tepat satu <h1> + token kanonik ----------

test("R-014 PageHeader adalah satu sumber judul (tepat 1 <h1>)", () => {
  const src = baca("src/components/shared/page-header.tsx");
  assert.equal(
    countMatches(src, /<h1\b/g),
    1,
    "PageHeader harus punya TEPAT SATU <h1>"
  );
  assert.match(
    src,
    /text-2xl font-bold tracking-tight lg:text-3xl text-slate-950 dark:text-white/,
    "kelas kanonik <h1> PageHeader berubah"
  );
  assert.match(src, /fontFamily: "var\(--font-heading\)"/, "font-heading kanonik hilang");
  assert.match(src, /data-page-header/, "hook data-page-header hilang");
});
