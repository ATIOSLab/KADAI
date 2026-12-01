import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { useConfirm } from "../src/components/shared/confirm-dialog";

const root = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

const catering = read("src/app/(dashboard)/catering/page.tsx");
const confirmDialog = read("src/components/shared/confirm-dialog.tsx");
const checkout = read("src/components/pos/checkout-dialog.tsx");
const landing = read("src/app/page.tsx");
const kds = read("src/app/(dashboard)/kds/page.tsx");
const tax = read("src/app/(dashboard)/finance/tax/page.tsx");
const reports = read("src/app/(dashboard)/reports/page.tsx");
const rootLayout = read("src/app/layout.tsx");

/**
 * Buang komentar supaya penanda seperti "bukan window.confirm" di dokumentasi
 * tidak dianggap sebagai pemanggilan dialog native. `//` hanya dianggap komentar
 * bila didahului awal baris/spasi, jadi URL `https://...` tetap utuh.
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

const NATIVE_DIALOG = /window\.(confirm|alert|prompt)\s*\(/;

// ---------------------------------------------------------------------------
// (1) R-029 - catering memakai dialog aplikasi, bukan window.confirm
// ---------------------------------------------------------------------------
test("R-029: halaman catering memakai useConfirm(), bukan window.confirm", () => {
  assert.match(catering, /import \{ useConfirm \} from "@\/components\/shared\/confirm-dialog"/);
  assert.match(catering, /const confirm = useConfirm\(\)/);
  assert.match(catering, /const setuju = await confirm\(/);
  assert.match(catering, /if \(!setuju\) return;/);
  assert.doesNotMatch(
    stripComments(catering),
    NATIVE_DIALOG,
    "catering/page.tsx masih memanggil dialog native browser"
  );
});

// ---------------------------------------------------------------------------
// (2) R-035 - confirm-dialog: fallback native dihapus, fail-safe mengembalikan false
// ---------------------------------------------------------------------------
test("R-035: confirm-dialog tidak lagi punya fallback window.confirm", () => {
  assert.doesNotMatch(
    stripComments(confirmDialog),
    NATIVE_DIALOG,
    "confirm-dialog.tsx masih memanggil dialog native browser"
  );
  // Bentuk fallback lama harus hilang sepenuhnya.
  assert.doesNotMatch(confirmDialog, /typeof window === "undefined" \? false : window\.confirm/);
});

test("R-035: tanpa provider useConfirm fail-safe -> false + error jelas", async () => {
  // Render komponen yang memakai hook TANPA <ConfirmProvider>; context default
  // bernilai null sehingga jalur fail-safe benar-benar dieksekusi.
  let captured: ReturnType<typeof useConfirm> | null = null;
  function Probe() {
    captured = useConfirm();
    return null;
  }
  renderToStaticMarkup(React.createElement(Probe));
  assert.ok(captured, "useConfirm harus mengembalikan fungsi");

  const errors: string[] = [];
  const originalError = console.error;
  const originalWindow = (globalThis as { window?: unknown }).window;
  let nativeCalled = false;
  console.error = (...args: unknown[]) => {
    errors.push(args.map((a) => String(a)).join(" "));
  };
  // Kalau kode diam-diam memanggil window.confirm, stub ini menandainya.
  (globalThis as { window?: unknown }).window = {
    confirm: () => {
      nativeCalled = true;
      return true;
    },
  };

  try {
    const confirmFn = captured as ReturnType<typeof useConfirm>;
    const result = await confirmFn("Hapus data ini?");
    assert.equal(result, false, "aksi destruktif TIDAK boleh dijalankan tanpa konfirmasi");
    assert.equal(nativeCalled, false, "tidak boleh memanggil window.confirm sama sekali");
    assert.ok(
      errors.some((line) => /ConfirmProvider/.test(line)),
      `harus mencatat error yang jelas; tercatat: ${JSON.stringify(errors)}`
    );
  } finally {
    console.error = originalError;
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test("R-035: ConfirmProvider tetap terpasang di root layout", () => {
  // Fail-safe hanya jaring pengaman; jalur normal tetap wajib punya provider.
  assert.match(rootLayout, /<ConfirmProvider>\{children\}<\/ConfirmProvider>/);
});

// ---------------------------------------------------------------------------
// (3) R-031 - kegagalan request tidak lagi ditelan senyap, tiap titik beri umpan balik
// ---------------------------------------------------------------------------
test("R-031 checkout: tidak ada catch(() => {}) dan kegagalan memberi umpan balik", () => {
  assert.doesNotMatch(checkout, /\.catch\(\(\) => \{\}\)/);
  // Daftar meja gagal -> state error + pesan inline, bukan daftar kosong tanpa keterangan.
  assert.match(checkout, /setTablesError\(/);
  assert.match(checkout, /Gagal memuat daftar meja/);
  // Pencarian pelanggan gagal -> state error + pesan inline.
  assert.match(checkout, /setCustomerSearchError\(/);
  assert.match(checkout, /Gagal mencari pelanggan/);
  // Kebijakan diskon opsional: tetap dicatat (console.warn) + justifikasi eksplisit.
  assert.match(checkout, /gagal memuat kebijakan diskon/);
  assert.match(checkout, /server tetap memverifikasi saat bayar/);
});

test("R-031 landing: kegagalan katalog paket dicatat, fallback statis tidak menyesatkan", () => {
  assert.doesNotMatch(landing, /catch\s*\{\s*\}/);
  assert.match(landing, /console\.error\(/);
  assert.match(landing, /\[landing\] gagal memuat daftar paket/);
});

test("R-031 kds: daftar cabang gagal tidak hilang senyap", () => {
  assert.doesNotMatch(kds, /\.catch\(\(\) => \{\}\)/);
  assert.match(kds, /setOutletsError\(true\)/);
  assert.match(kds, /Filter cabang tidak tersedia/);
});

test("R-031 pajak: daftar cabang gagal memberi umpan balik", () => {
  assert.doesNotMatch(tax, /\.catch\(\(\) => \{\}\)/);
  assert.match(tax, /setOutletsError\(true\)/);
  assert.match(tax, /Daftar cabang gagal dimuat/);
});

test("R-031 laporan: daftar cabang gagal memberi umpan balik", () => {
  assert.doesNotMatch(reports, /\.catch\(\(\) => \{\}\)/);
  assert.match(reports, /setOutletsError\(true\)/);
  assert.match(reports, /Daftar cabang gagal dimuat/);
});

test("R-031: balasan HTTP gagal (500 JSON) dianggap gagal, bukan 'data kosong'", () => {
  // Tanpa penjaga ini, `res.json()` pada balasan 500 berisi {error} akan lolos
  // ke .then() dan hanya menghasilkan daftar kosong tanpa keterangan (UI bohong).
  for (const [name, source] of [
    ["kds/page.tsx", kds],
    ["finance/tax/page.tsx", tax],
    ["reports/page.tsx", reports],
  ] as Array<[string, string]>) {
    // Berkas yang masih memakai fetch() mentah WAJIB memakai penjaga eksplisit;
    // delegasi ke apiFetch hanya sah bila tidak ada fetch() mentah yang tersisa.
    assert.ok(
      /if \(!r(?:es)?\.ok\) throw new Error/.test(source) || !/fetch\(/.test(source),
      `${name} masih memakai fetch() mentah tanpa penjaga eksplisit`
    );
    assert.match(
      source,
      // Penjaga boleh eksplisit (`if (!r.ok) throw new Error`) pada fetch mentah,
      // atau didelegasikan ke helper `apiFetch` yang MELEMPAR ApiError pada HTTP
      // non-OK (dijamin src/lib/api.ts:67, diuji tests/api-fetch.test.ts). Asersi
      // tambahan di bawah melarang `fetch(` mentah tanpa penjaga eksplisit.
      // CATATAN: pola memakai `apiFetch\b`, BUKAN `apiFetch\(` — pemanggilan
      // bergenerik (`apiFetch<T>(url)`) menyisipkan `<` sebelum `(` sehingga
      // pola berbasis tanda kurung tidak cocok.
      /if \(!r(?:es)?\.ok\) throw new Error|apiFetch\b/,
      `${name} harus memperlakukan HTTP non-OK sebagai kegagalan`
    );
  }
  for (const guard of [/if \(!r(?:es)?\.ok\) throw new Error/]) {
    assert.match(checkout, guard, "checkout-dialog harus memperlakukan HTTP non-OK sebagai kegagalan");
  }
});

// ---------------------------------------------------------------------------
// Repo rule #6 - tidak ada dialog native browser di berkas area ini
// ---------------------------------------------------------------------------
test("aturan #6: tidak ada window.confirm/alert/prompt di berkas area tugas", () => {
  const files: Array<[string, string]> = [
    ["catering/page.tsx", catering],
    ["confirm-dialog.tsx", confirmDialog],
    ["checkout-dialog.tsx", checkout],
    ["app/page.tsx", landing],
    ["kds/page.tsx", kds],
    ["finance/tax/page.tsx", tax],
    ["reports/page.tsx", reports],
  ];
  for (const [name, source] of files) {
    assert.doesNotMatch(
      stripComments(source),
      NATIVE_DIALOG,
      `${name} masih memanggil dialog native browser (aturan repo #6)`
    );
  }
});