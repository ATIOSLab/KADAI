import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// KADAI-W5-TOUCH-TARGETS — target sentuh >= 40px + accessible name eksplisit
// untuk tombol ikon-only di POS, sidebar/bottom-tab, dan dashboard.
// Uji ini memindai sumber (gate deterministik). GAGAL bila regresi diperkenalkan
// kembali (mis. h-9 / h-8 di item navigasi atau aria-label dihapus).
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const sidebar = read("../src/components/layout/sidebar.tsx");
const bottomTab = read("../src/components/layout/bottom-tab.tsx");
const dashPage = read("../src/app/(dashboard)/dashboard/page.tsx");
const posPage = read("../src/app/(pos)/pos/page.tsx");
const productSearch = read("../src/components/pos/product-search.tsx");
const cart = read("../src/components/pos/cart.tsx");

// --- R-050: item navigasi sidebar & bottom-tab >= 40px ----------------------

test("R-050 item navigasi sidebar memakai min-h-10 (>= 40px)", () => {
  assert.match(
    sidebar,
    /flex min-h-10 items-center gap-2 rounded-md px-2 text-sm font-medium/,
    "item sidebar harus min-h-10"
  );
  assert.ok(!/\bh-9\b/.test(sidebar), "h-9 (36px) masih dipakai pada item sidebar");
});

test("R-050 kontrol sidebar lain (logo & tombol keluar) >= 40px", () => {
  assert.match(sidebar, /flex min-h-10 min-w-0 flex-1 items-center gap-2\.5/);
  assert.match(
    sidebar,
    /inline-flex size-10 items-center justify-center rounded-md text-muted-foreground/
  );
});

test("R-050 item bottom-tab memakai min-h-10 (>= 40px)", () => {
  const tabs = bottomTab.match(/min-h-10/g) ?? [];
  assert.ok(tabs.length >= 2, `butuh >= 2 item bottom-tab min-h-10, ditemukan ${tabs.length}`);
});

// --- R-051: tombol quick-action dashboard >= 40px ---------------------------

test("R-051 tombol quick-action dashboard memakai min-h-10 (>= 40px)", () => {
  assert.ok(!/\bh-8\b/.test(dashPage), "h-8 (32px) masih dipakai di dashboard/page.tsx");
  const outline = dashPage.match(/className="min-h-10 text-xs font-semibold"/g) ?? [];
  assert.equal(outline.length, 2, `butuh 2 quick-action outline min-h-10, ditemukan ${outline.length}`);
  assert.match(
    dashPage,
    /className="min-h-10 text-xs font-bold bg-accent-primary hover:brightness-110"/
  );
});

test("R-051 tombol tutup banner 'Modul tidak tersedia' >= 40px + ada label", () => {
  assert.match(dashPage, /aria-label="Tutup notifikasi"/);
  assert.match(
    dashPage,
    /inline-flex min-h-10 min-w-10 items-center justify-center rounded-md px-1\.5 py-0\.5/
  );
});

// --- R-054: accessible name eksplisit tombol ikon-only ----------------------

test("R-054 tombol ikon-only POS punya aria-label eksplisit", () => {
  for (const label of [
    "Kembali ke Dashboard",
    "Pengaturan Printer Kasir ESC/POS",
    "Catat Modal Kasir & Kas Belanja",
    "Laporan Kas & Tutup Shift",
  ]) {
    assert.ok(posPage.includes(`aria-label="${label}"`), `aria-label "${label}" tidak ada di pos/page.tsx`);
  }
});

test("R-054 toggle tampilan produk punya aria-label + state aria-pressed", () => {
  assert.match(productSearch, /aria-label="Tampilan kisi"/);
  assert.match(productSearch, /aria-label="Tampilan daftar"/);
  assert.match(productSearch, /aria-pressed=\{viewMode === "grid"\}/);
  assert.match(productSearch, /aria-pressed=\{viewMode === "list"\}/);
});

// --- R-069: tombol Tutup panel keranjang POS >= 40px (regression guard) ------

test("R-069 tombol Tutup panel keranjang >= 40x40px", () => {
  assert.match(cart, /className="md:hidden text-xs min-h-10 min-w-10 px-3"/);
  assert.ok(!/\bh-8\b/.test(cart), "h-8 masih dipakai di panel keranjang");
  assert.ok(!/\bh-7\b/.test(cart), "h-7 masih dipakai di panel keranjang");
});
