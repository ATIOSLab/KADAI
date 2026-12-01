import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  STATUS_COLORS,
  STATUS_COLORS_EXT,
  statusColorClasses,
  type StatusColorExt,
  type StatusColorKey,
} from "../src/lib/status-colors";
import { CATERING_STATUS_STYLES } from "../src/lib/catering";

const repoFile = (rel: string) =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

// ═════════════════════════ 1. R-070: peta catering berasal dari modul kanonik ═════════════════════════
//
// Sebelumnya `CATERING_STATUS_STYLES` adalah peta warna KE-4 (duplikat literal).
// Kini setiap status hanya menunjuk varian kanonik — nilai terukurnya identik
// dengan kelas mentah lama (dibuktikan di bawah, byte-per-byte).

const CATERING_LIGHT_GOLDEN: Record<keyof typeof CATERING_STATUS_STYLES, string> = {
  BOOKED: "bg-slate-100 text-slate-700 border-slate-200",
  CONFIRMED: "bg-sky-50 text-sky-700 border-sky-200",
  IN_PRODUCTION: "bg-amber-50 text-amber-700 border-amber-200",
  DELIVERED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-600 border-rose-200 line-through",
};

test("R-070: peta catering = varian kanonik, nilai identik dengan peta lama", () => {
  const keys = Object.keys(CATERING_STATUS_STYLES).sort();
  assert.deepEqual(keys, [
    "BOOKED",
    "CANCELLED",
    "COMPLETED",
    "CONFIRMED",
    "DELIVERED",
    "IN_PRODUCTION",
  ]);
  for (const [status, expected] of Object.entries(CATERING_LIGHT_GOLDEN)) {
    assert.equal(
      CATERING_STATUS_STYLES[status as keyof typeof CATERING_STATUS_STYLES],
      expected,
      `catering ${status}`
    );
  }
  // Nilai DIPEROLEH dari modul kanonik, bukan ditulis ulang.
  assert.equal(CATERING_STATUS_STYLES.COMPLETED, statusColorClasses("success"));
  assert.equal(CATERING_STATUS_STYLES.CONFIRMED, statusColorClasses("info"));
  assert.equal(CATERING_STATUS_STYLES.IN_PRODUCTION, statusColorClasses("warning"));
  assert.equal(CATERING_STATUS_STYLES.BOOKED, statusColorClasses("slateStrong"));
  assert.equal(CATERING_STATUS_STYLES.DELIVERED, statusColorClasses("indigo"));
  assert.equal(
    CATERING_STATUS_STYLES.CANCELLED,
    `${statusColorClasses("roseSoft")} line-through`
  );
});

test("R-070: `catering.ts` tidak lagi memuat literal peta warna mentah", () => {
  const src = repoFile("../src/lib/catering.ts");
  const literalEntries = src
    .split(/\r?\n/)
    .filter((l) => /:\s*"[^"]*bg-/.test(l));
  assert.equal(
    literalEntries.length,
    0,
    `catering.ts masih punya entri peta warna literal: ${literalEntries.join(" | ")}`
  );
  assert.match(src, /from "@\/lib\/status-colors"/, "catering.ts harus impor modul kanonik");
  assert.match(src, /statusColorClasses\(/, "catering.ts harus memakai statusColorClasses()");
});

// ═════════════════════════ 2. Modul kanonik tetap utuh (13 kunci inti) ═════════════════════════

test("STATUS_COLORS tetap tepat 13 kunci inti (varian domain hidup di record terpisah)", () => {
  assert.deepEqual(Object.keys(STATUS_COLORS).sort(), [
    "danger",
    "ember",
    "info",
    "muted",
    "neutral",
    "outline",
    "primary",
    "primaryTint",
    "secondary",
    "slate",
    "slateStrong",
    "success",
    "warning",
  ]);
  assert.equal(Object.keys(STATUS_COLORS).length, 13);
});

test("STATUS_COLORS_EXT: hanya permukaan terang, opt-in dark tidak mengubah apa pun", () => {
  const keys = Object.keys(STATUS_COLORS_EXT) as StatusColorExt[];
  const extMap = STATUS_COLORS_EXT as Record<string, { light: string; dark?: string }>;
  assert.ok(keys.length > 0, "harus ada varian domain");
  // Varian yang dipakai migrasi R-017/R-070.
  for (const k of [
    "indigo",
    "roseSoft",
    "caution",
    "warningSoft",
    "successSoft",
    "dangerSoft",
    "infoSoft",
    "warningStrong",
    "successStrong",
    "slateDeep",
    "slateLight",
    "slateChip",
    "tagMuted",
    "amberTint",
    "slateTint",
    "chipSuccess",
    "chipNeutral",
    "chipWarning",
    "chipWarningDeep",
    "chipDanger",
    "alertDanger",
  ] as StatusColorExt[]) {
    assert.ok(k in STATUS_COLORS_EXT, `STATUS_COLORS_EXT.${k} hilang`);
  }
  for (const k of keys) {
    assert.ok(extMap[k].light.trim().length > 0, `${k}.light kosong`);
    assert.equal(extMap[k].dark, undefined, `${k} tidak boleh punya varian gelap`);
    assert.equal(statusColorClasses(k), extMap[k].light, `${k} default`);
    assert.equal(
      statusColorClasses(k, { dark: true }),
      extMap[k].light,
      `${k} opt-in dark harus identik`
    );
  }
});

// ═════════════════════════ 3. R-017: nol kelas warna badge mentah ═════════════════════════
//
// Pola "baris berkelas warna badge mentah": satu baris memuat
// `bg-<palet>-(50|100)` ... `text-...-(600|700|800)`. Baris yang jelas BUKAN
// badge (header tabel, tile ikon `size-N`, panel info, state tombol hover)
// dikecualikan secara eksplisit dan dijelaskan di bawah.

const RAW_COLOR_ROW = /bg-(?:emerald|amber|rose|sky|slate)-(?:50|100)[^\n]*text-[^\n]*-(?:600|700|800)/;
const NON_BADGE_ROW =
  /<thead[\s>]|<th[\s>]|size-(?:8|10|11|12|14|16)\s|rounded-2xl bg-rose-50|p-2\.5 rounded bg-|hover:bg-/;

/** Berkas yang dimigrasi (R-017). */
const MIGRATED: Record<string, string> = {
  "catering page": "../src/app/(dashboard)/catering/page.tsx",
  "customers page": "../src/app/(dashboard)/customers/page.tsx",
  "demo-requests page": "../src/app/(dashboard)/demo-requests/page.tsx",
  "referrals page": "../src/app/(dashboard)/referrals/page.tsx",
  "inventory transfers page": "../src/app/(dashboard)/inventory/transfers/page.tsx",
  "settings page": "../src/app/(dashboard)/settings/page.tsx",
  "shifts page": "../src/app/(dashboard)/shifts/page.tsx",
  "blog page": "../src/app/blog/page.tsx",
  "fitur page": "../src/app/fitur/page.tsx",
  "harga page": "../src/app/harga/page.tsx",
  "global error boundary": "../src/app/error.tsx",
  "landing hero": "../src/components/landing/hero-section.tsx",
  "landing pricing": "../src/components/landing/pricing-section.tsx",
  "landing workflow": "../src/components/landing/workflow-section.tsx",
  "landing product showcase": "../src/components/landing/product-showcase.tsx",
};

test("R-017: tidak ada baris badge berkelas warna mentah di berkas yang dimigrasi", () => {
  const offenders: string[] = [];
  for (const [name, rel] of Object.entries(MIGRATED)) {
    const lines = repoFile(rel).split(/\r?\n/);
    lines.forEach((l, i) => {
      if (RAW_COLOR_ROW.test(l) && !NON_BADGE_ROW.test(l)) {
        offenders.push(`${name} L${i + 1}: ${l.trim()}`);
      }
    });
  }
  assert.deepEqual(offenders, [], `badge mentah tersisa:\n${offenders.join("\n")}`);
});

test("R-017: tiap berkas migrasi mengimpor & memakai statusColorClasses", () => {
  for (const [name, rel] of Object.entries(MIGRATED)) {
    const src = repoFile(rel);
    assert.match(src, /from "@\/lib\/status-colors"/, `${name} harus impor modul kanonik`);
    assert.match(src, /statusColorClasses\(/, `${name} harus memakai statusColorClasses()`);
    assert.doesNotMatch(
      src.split(/\r?\n/).filter((l) => !NON_BADGE_ROW.test(l)).join("\n"),
      /bg-(emerald|amber|rose|sky|slate|orange|blue|indigo)-(50|100)\b[^\n]{0,80}text-[^\n]{0,40}-(600|700|800)/,
      `${name} masih punya pasangan kelas warna badge mentah`
    );
  }
});

// ═════════════════════════ 4. Kesetaraan byte kelas: literal lama == varian kanonik ═════════════════════════
//
// Untuk badge yang TIDAK ter-render oleh fixture dev (membership /customers hanya
// menampilkan BRONZE; /shifts, /error, /landing tidak masuk daftar ukur live),
// kesetaraan dibuktikan statis: nilai varian kanonik harus PERSIS sama dengan
// literal mentah yang digantikan (kelas Tailwind identik ⇒ computed style identik).

const STATIC_EQUIV: Array<[StatusColorKey, string]> = [
  // /customers — badge tingkatan pelanggan (fixture hanya merender BRONZE)
  ["slateDeep", "bg-slate-900 text-white"],
  ["warningStrong", "bg-amber-100 text-amber-900 border-amber-300"],
  ["slateLight", "bg-slate-200 text-slate-800"],
  // /shifts — ringkasan kas + chip anomali
  ["successSoft", "bg-emerald-100 text-emerald-800 border-emerald-200"],
  ["dangerSoft", "bg-rose-100 text-rose-800 border-rose-200"],
  ["warningSoft", "bg-amber-100 text-amber-800 border-amber-200"],
  ["slateStrong", "bg-slate-100 text-slate-700 border-slate-200"],
  ["amberTint", "bg-amber-500/15 text-amber-600"],
  ["slateTint", "bg-slate-500/15 text-slate-600"],
  // src/app/error.tsx — label kode kesalahan
  ["alertDanger", "bg-rose-50 text-rose-700 border-rose-200/90"],
  // landing: hero / pricing / workflow / product-showcase
  ["success", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  ["chipSuccess", "bg-emerald-50 text-emerald-800 border-emerald-300"],
  ["chipNeutral", "bg-slate-100 text-slate-800 border-slate-300"],
  ["chipWarning", "bg-amber-50 text-amber-800 border-amber-300"],
  ["chipWarningDeep", "bg-amber-50 text-amber-900 border-amber-300"],
  ["chipDanger", "bg-rose-50 text-rose-800 border-rose-300"],
  // blog & catering
  ["tagMuted", "bg-slate-50 text-slate-600 border-slate-200/60"],
  ["indigo", "bg-indigo-50 text-indigo-700 border-indigo-200"],
  ["roseSoft", "bg-rose-50 text-rose-600 border-rose-200"],
];

test("R-017: varian kanonik byte-identik dengan literal mentah yang digantikan", () => {
  for (const [key, old] of STATIC_EQUIV) {
    assert.equal(statusColorClasses(key), old, `varian ${key}`);
  }
});

test("R-070: cetak kelas 6 status catering (bukti modul kanonik)", () => {
  const lines = Object.entries(CATERING_STATUS_STYLES).map(
    ([k, v]) => `  ${k.padEnd(14)} -> ${v}`
  );
  console.log("\nCATERING_STATUS_STYLES (dari src/lib/status-colors.ts):\n" + lines.join("\n"));
  assert.equal(Object.keys(CATERING_STATUS_STYLES).length, 6);
});
