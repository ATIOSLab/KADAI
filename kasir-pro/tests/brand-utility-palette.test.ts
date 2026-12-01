import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * KADAI-W2-BRANDPALETTE — R-028 / DESIGN_SYSTEM_AUDIT@DS-001.
 *
 * Lima utilitas merek di `src/app/globals.css` (.glow-orange, .glow-blue,
 * .gradient-primary, .gradient-secondary, .gradient-success) sebelumnya
 * memakai nilai warna OFF-BRAND. Palet merek kanonik
 * (BRAND_GUIDELINES.md §2 "Palet Warna Resmi" — juga dideklarasikan sebagai
 * token `@theme` di globals.css):
 *   Slate  #020617  (--color-kadai-slate)
 *   Ember  #EA580C  (--color-kadai-ember)
 *   Glow   #FB923C  (--color-kadai-glow)
 *   Amber  #F59E0B  (--color-kadai-amber)
 * Warna semantik success dipertahankan (Keputusan KD-D2) tetapi WAJIB lewat
 * token (--color-accent-success = #10B981).
 *
 * Uji ini memindai sumber: GAGAL bila (a) hex off-brand dikembalikan ke salah
 * satu utilitas, (b) salah satu token merek kanonik diganti, atau (c) nama
 * kelas utilitas berubah (saat ini 0 pemakai di src/, jadi nama = API publik
 * yang tak boleh rusak).
 */

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

/** Ambil isi blok `.<cls> { ... }` (tanpa memperhatikan nested aturan). */
function ruleBody(src: string, cls: string): string {
  const re = new RegExp("\\." + cls.replace(/-/g, "\\-") + "\\s*\\{([^}]*)\\}");
  const m = src.match(re);
  assert.ok(m, `utilitas .${cls} tidak terdefinisi lagi`);
  return m![1];
}

const UTILS: Record<string, string[]> = {
  "glow-orange": ["var(--color-kadai-ember)"],
  "glow-blue": ["var(--color-kadai-glow)"],
  "gradient-primary": ["var(--color-kadai-ember)", "var(--color-kadai-glow)"],
  "gradient-secondary": ["var(--color-kadai-slate)"],
  "gradient-success": ["var(--color-accent-success)"],
};

// Nilai off-brand yang WAJIB lenyap dari berkas (audit DS-001).
const OFF_BRAND_GLOBAL = [
  "#F4510B",
  "244, 81, 11", // .glow-orange lama
  "#DAE8FF",
  "218, 232, 255", // .glow-blue lama (biru, di luar palet)
  "#F97316", // .gradient-primary lama (orange-500)
  "#059669", // .gradient-success lama (hijau tak ter-token)
];

// Nilai off-brand spesifik per utilitas (harus tidak ada DI DALAM blok).
const OFF_BRAND_BY_UTIL: Record<string, string[]> = {
  "glow-orange": ["#F4510B", "244, 81, 11"],
  "glow-blue": ["#DAE8FF", "218, 232, 255"],
  "gradient-primary": ["#F97316"],
  "gradient-secondary": ["#0F172A"],
  "gradient-success": ["#10B981", "#059669"],
};

test("R-028 kelima utilitas merek tetap terdefinisi (nama kelas tidak berubah)", () => {
  const names = Object.keys(UTILS);
  assert.equal(names.length, 5, "harus tepat 5 utilitas merek yang diaudit");
  for (const cls of names) {
    assert.ok(
      new RegExp("\\." + cls.replace(/-/g, "\\-") + "\\s*\\{").test(css),
      `.${cls} hilang dari globals.css — pemakai akan rusak`
    );
  }
});

test("R-028 setiap utilitas memakai token palet merek kanonik", () => {
  for (const [cls, tokens] of Object.entries(UTILS)) {
    const body = ruleBody(css, cls);
    for (const token of tokens) {
      assert.ok(
        body.includes(token),
        `.${cls} tidak memakai token merek ${token} — isi: ${body.trim()}`
      );
    }
  }
});

test("R-028 nol sisa hex off-brand yang dihapus dari globals.css", () => {
  for (const bad of OFF_BRAND_GLOBAL) {
    assert.ok(
      !css.includes(bad),
      `hex off-brand "${bad}" masih ada di globals.css`
    );
  }
});

test("R-028 tiap utilitas bebas dari nilai off-brand spesifiknya", () => {
  for (const [cls, bads] of Object.entries(OFF_BRAND_BY_UTIL)) {
    const body = ruleBody(css, cls);
    for (const bad of bads) {
      assert.ok(
        !body.includes(bad),
        `.${cls} masih memuat nilai off-brand "${bad}" — isi: ${body.trim()}`
      );
    }
  }
});

test("R-028 token palet merek kanonik masih terdeklarasi", () => {
  for (const decl of [
    "--color-kadai-slate: #020617",
    "--color-kadai-ember: #EA580C",
    "--color-kadai-glow: #FB923C",
    "--color-kadai-amber: #F59E0B",
    "--color-accent-success: #10B981",
  ]) {
    assert.ok(css.includes(decl), `token kanonik hilang: ${decl}`);
  }
});
