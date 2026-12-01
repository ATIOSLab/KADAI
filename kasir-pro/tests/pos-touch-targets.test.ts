import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// KADAI-W2-POS-A11Y — target sentuh POS >= 40px + semantik heading.
// Uji ini memindai sumber; akan GAGAL bila `h-8` / chip < 40px dikembalikan
// atau wordmark "KADAI" dijadikan <h1> lagi. NEXUS memasangnya ke gate.
const posPage = readFileSync(
  new URL("../src/app/(pos)/pos/page.tsx", import.meta.url),
  "utf8"
);
const productSearch = readFileSync(
  new URL("../src/components/pos/product-search.tsx", import.meta.url),
  "utf8"
);

// --- R-015: tombol header kasir POS >= 40px ---------------------------------

test("R-015 tombol header POS tidak lagi memakai h-8 (32px)", () => {
  assert.ok(!/\bh-8\b/.test(posPage), "h-8 masih dipakai — target sentuh < 40px");
  const h10 = posPage.match(/\bh-10\b/g) ?? [];
  // 1 tombol ikon "kembali" + 3 tombol header (Printer / Kas & Modal / Tutup Shift)
  assert.ok(h10.length >= 4, `hanya ${h10.length} kontrol memakai h-10 (butuh >= 4)`);
});

test("R-015 Printer / Kas & Modal / Tutup Shift memakai h-10 (40px)", () => {
  for (const label of ["Printer", "Kas & Modal", "Tutup Shift"]) {
    assert.ok(posPage.includes(label), `label "${label}" tidak ditemukan`);
  }
  assert.match(
    posPage,
    /text-xs font-bold h-10 px-2\.5 flex items-center gap-1\.5 transition-all/
  );
  assert.match(
    posPage,
    /text-xs font-bold h-10 px-2\.5 flex items-center gap-1\.5 border-slate-300 text-slate-700/
  );
  assert.match(
    posPage,
    /text-xs font-bold h-10 px-2\.5 flex items-center gap-1\.5 border-slate-300"/
  );
});

test("R-015 tombol ikon kembali memakai h-10 w-10 (40x40)", () => {
  assert.match(posPage, /size="icon" asChild className="h-10 w-10 rounded-lg"/);
});

// --- R-016: chip filter kategori POS >= 40px --------------------------------

test("R-016 chip filter kategori memakai min-h-10 (>= 40px)", () => {
  const chips = productSearch.match(/neo-badge[^"]*min-h-10/g) ?? [];
  assert.ok(
    chips.length >= 2,
    `hanya ${chips.length} chip >= 40px (butuh >= 2: "Semua" + kategori)`
  );
  // Chip lama (~23px) tidak boleh lolos tanpa min-h-10.
  assert.ok(
    !/neo-badge whitespace-nowrap transition-all"/.test(productSearch),
    "chip tanpa min-h-10 ditemukan — tinggi bisa turun < 40px"
  );
});

test("R-016 chip tetap satu baris + horizontal scroll + affordance terpilih", () => {
  assert.match(productSearch, /whitespace-nowrap/);
  assert.match(productSearch, /overflow-x-auto/);
  assert.match(productSearch, /bg-accent-primary text-white border-border-default/);
});

test("R-016 toggle tampilan (grid/list) >= 40px", () => {
  const toggles =
    productSearch.match(/p-2 rounded-md transition-colors min-h-10 min-w-10/g) ?? [];
  assert.equal(toggles.length, 2, `butuh 2 toggle >= 40px, ditemukan ${toggles.length}`);
});

// --- R-027: semantik heading POS -------------------------------------------

test("R-027 POS punya tepat satu <h1> dan bukan wordmark KADAI", () => {
  const h1s = posPage.match(/<h1\b/g) ?? [];
  assert.equal(h1s.length, 1, `POS harus punya tepat satu <h1>, ditemukan ${h1s.length}`);
  assert.ok(
    !/<h1[^>]*>\s*KADAI\s*<\/h1>/.test(posPage),
    "wordmark KADAI tidak boleh dijadikan <h1>"
  );
  assert.match(
    posPage,
    /<h1[^>]*>\s*Terminal Kasir POS\s*<\/h1>/,
    "<h1> harus judul halaman 'Terminal Kasir POS'"
  );
});

test("R-027 wordmark merek tetap tampil sebagai elemen non-heading", () => {
  assert.match(
    posPage,
    /<span[^>]*>\s*KADAI\s*<\/span>/,
    "wordmark KADAI harus elemen non-heading (span)"
  );
  // Lockup merek tetap utuh: Symbol "K" tetap dirender bersama wordmark.
  assert.match(posPage, /<KadaiLogoMark/);
});

// --- R-069: kontrol panel keranjang POS >= 40px (mobile) --------------------

const cartPanel = readFileSync(
  new URL("../src/components/pos/cart.tsx", import.meta.url),
  "utf8"
);

test("R-069 tidak ada kontrol panel keranjang yang mengunci tinggi < 40px", () => {
  // h-8 (32px) dan h-7 (28px) memaksa tinggi di bawah ambang sentuh 40px.
  assert.ok(
    !/\bh-8\b/.test(cartPanel),
    "h-8 masih dipakai di panel keranjang — target sentuh < 40px"
  );
  assert.ok(
    !/\bh-7\b/.test(cartPanel),
    "h-7 masih dipakai di panel keranjang — target sentuh < 40px"
  );
});

test("R-069 tombol Tutup & Kosongkan memakai min-h-10 (40px)", () => {
  assert.match(
    cartPanel,
    /className="md:hidden text-xs min-h-10 min-w-10 px-3"/,
    "tombol Tutup panel keranjang harus >= 40x40 px"
  );
  assert.match(
    cartPanel,
    /className="text-destructive text-xs min-h-10 px-3"/,
    "tombol Kosongkan harus >= 40px"
  );
});

test("R-069 input Diskon Nota memakai min-h-10 (40px)", () => {
  assert.match(
    cartPanel,
    /className="w-28 min-h-10 text-right font-mono text-xs tabular-nums"/,
    "input Diskon Nota harus >= 40px agar bisa ditekan di mobile"
  );
});
