import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * R-030 — semua halaman wajib memakai helper `apiFetch` (amplop error kanonik
 * R-041) alih-alih `fetch(` mentah. Pemeriksaan ini statis: membaca berkas
 * halaman lalu memastikan tidak ada lagi `fetch(` mentah dan helper terimpor.
 */

const ROOT = process.cwd();

const PAGES: string[] = [
  "src/app/(auth)/login/page.tsx",
  "src/app/(auth)/register/page.tsx",
  "src/app/(dashboard)/customers/page.tsx",
  "src/app/(dashboard)/demo-requests/page.tsx",
  "src/app/(dashboard)/finance/tax/page.tsx",
  "src/app/(dashboard)/inventory/transfers/page.tsx",
  "src/app/(dashboard)/kds/page.tsx",
  "src/app/(dashboard)/laundry/page.tsx",
  "src/app/(dashboard)/outlets/page.tsx",
  "src/app/(dashboard)/referrals/page.tsx",
  "src/app/(dashboard)/suppliers/page.tsx",
  "src/app/(dashboard)/tables/page.tsx",
  "src/app/(dashboard)/units/page.tsx",
  "src/app/(public)/lacak/[token]/page.tsx",
  "src/app/demo/page.tsx",
  "src/app/order/[token]/page.tsx",
];

/** `fetch(` yang berdiri sendiri (bukan `apiFetch(` / `prefetch(`). */
const RAW_FETCH = /(^|[^A-Za-z0-9_])fetch\s*\(/;

function readPage(rel: string): string {
  return readFileSync(path.join(ROOT, rel), "utf8");
}

test("16 halaman tidak lagi memakai fetch( mentah", () => {
  for (const rel of PAGES) {
    const src = readPage(rel);
    // `res.json()` / `res.ok` juga tidak boleh tersisa dari pola lama.
    const match = src.match(new RegExp(RAW_FETCH.source, "g"));
    assert.equal(
      match,
      null,
      `${rel} masih memanggil fetch( mentah ${match?.length ?? 0}x`
    );
    assert.doesNotMatch(src, /res\.json\s*\(|res\.ok\b/, `${rel} masih memakai pola Response mentah`);
  }
});

test("16 halaman mengimpor helper apiFetch", () => {
  for (const rel of PAGES) {
    const src = readPage(rel);
    assert.match(
      src,
      /import\s*\{\s*apiFetch\b[^}]*\}\s*from\s*"@\/lib\/api"/,
      `${rel} belum mengimpor apiFetch dari @/lib/api`
    );
    assert.match(src, /\bapiFetch\s*</, `${rel} belum memanggil apiFetch<...>()`);
  }
});

// R-038 — customers/page.tsx dulu menampilkan `err.message` mentah ke pengguna.
test("customers/page.tsx tidak lagi menampilkan err.message mentah (R-038)", () => {
  const src = readPage("src/app/(dashboard)/customers/page.tsx");
  assert.doesNotMatch(src, /catch\s*\(\s*err\s*:\s*any\s*\)/, "masih ada `catch (err: any)`");
  assert.doesNotMatch(src, /toast\.error\(\s*err\.message\s*\)/, "masih ada toast.error(err.message)");
  // Pesan ke pengguna harus lewat guard ApiError dengan pesan Indonesia.
  assert.match(
    src,
    /err instanceof ApiError \? err\.message : "Gagal menyimpan pelanggan"/
  );
});

// R-033 — laundry/page.tsx dulu diam saat daftar tiket gagal memuat.
test("laundry/page.tsx memunculkan pesan saat daftar tiket gagal (R-033)", () => {
  const src = readPage("src/app/(dashboard)/laundry/page.tsx");
  assert.match(
    src,
    /err instanceof ApiError \? err\.message : "Gagal memuat antrean laundry"/
  );
  // Gagal pada HTTP 200 (success:false) juga harus dipromosikan jadi error.
  assert.match(src, /json\.success === false/);
  assert.match(src, /throw new ApiError\("Gagal memuat antrean laundry", 200\)/);
});

// Semua jalur gagal memakai amplop kanonik: pesan dari ApiError, bukan string teknis.
test("jalur gagal 16 halaman memakai amplop ApiError, bukan pesan teknis mentah", () => {
  for (const rel of PAGES) {
    const src = readPage(rel);
    if (/catch\s*\(\s*err\s*\)/.test(src)) {
      assert.match(
        src,
        /err instanceof ApiError/,
        `${rel} menangkap err tapi tidak memakai instanceof ApiError`
      );
    }
    assert.doesNotMatch(src, /Unexpected token|Failed to execute 'json'/, `${rel} membeberkan pesan teknis fetch`);
  }
});
