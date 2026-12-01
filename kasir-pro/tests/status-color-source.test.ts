import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  STATUS_COLORS,
  BADGE_VARIANTS,
  STATUS_TONES,
  STAT_CARD_VARIANTS,
  statusColorClasses,
  type StatusVariant,
} from "../src/lib/status-colors";
import { Badge } from "../src/components/ui/badge";
import { StatusBadge } from "../src/components/shared/status-badge";
import { StatCard } from "../src/components/shared/stat-card";

// ── Rujukan kelas lengkap hasil render SEBELUM refactor (SSR nyata/react-dom) ──
// Angka-angka ini direkam dari kode LAMA (tiga peta terpisah) dan WAJIB identik
// sesudah refactor — inilah jaminan "permukaan terang default tak berubah".

const BADGE_BASE =
  "inline-flex items-center justify-center whitespace-nowrap neo-badge transition-colors text-xs font-semibold rounded-lg";
const STAT_BADGE_BASE =
  "inline-flex items-center justify-center whitespace-nowrap neo-badge transition-colors text-[10px] font-bold px-2 py-0.5 rounded-md";

const GOLDEN_BADGE: Record<string, string> = {
  default: `${BADGE_BASE} bg-accent-primary text-white shadow-2xs`,
  secondary: `${BADGE_BASE} bg-accent-secondary text-white shadow-2xs`,
  success: `${BADGE_BASE} bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800`,
  warning: `${BADGE_BASE} bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800`,
  danger: `${BADGE_BASE} bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800`,
  amber: `${BADGE_BASE} bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800`,
  ember: `${BADGE_BASE} bg-orange-50 text-[#EA580C] border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800`,
  outline: `${BADGE_BASE} bg-bg-card text-text-primary`,
  muted: `${BADGE_BASE} bg-bg-main text-text-secondary border-border-light`,
};

const GOLDEN_STATUS_BADGE: Record<string, string> = {
  success: `${BADGE_BASE} bg-emerald-50 text-emerald-700 border-emerald-200`,
  warning: `${BADGE_BASE} bg-amber-50 text-amber-700 border-amber-200`,
  danger: `${BADGE_BASE} bg-rose-50 text-rose-700 border-rose-200`,
  info: `${BADGE_BASE} bg-sky-50 text-sky-700 border-sky-200`,
  muted: `${BADGE_BASE} bg-slate-100 text-slate-600 border-slate-200`,
  neutral: `${BADGE_BASE} bg-card text-text-muted border-border`,
};

const GOLDEN_STAT_CARD: Record<string, string> = {
  default: `${STAT_BADGE_BASE} bg-primary/10 text-primary border-primary/20`,
  success: `${STAT_BADGE_BASE} bg-emerald-50 text-emerald-700 border-emerald-200`,
  warning: `${STAT_BADGE_BASE} bg-amber-50 text-amber-700 border-amber-200`,
  danger: `${STAT_BADGE_BASE} bg-rose-50 text-rose-700 border-rose-200`,
  neutral: `${STAT_BADGE_BASE} bg-slate-100 text-slate-700 border-slate-200`,
};

// ── Helper: ambil atribut class elemen badge (mengandung "neo-badge") ──
function badgeClass(markup: string): string {
  const all = [...markup.matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
  return all.find((c) => c.includes("neo-badge")) ?? all[0] ?? "";
}

// ════════════════════════════ 1. Modul sumber kebenaran ════════════════════════

test("modul mengekspor satu peta status→warna dengan kunci & tipe yang diharapkan", () => {
  const keys = Object.keys(STATUS_COLORS).sort();
  assert.deepEqual(keys, [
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
  for (const [key, entry] of Object.entries(STATUS_COLORS)) {
    assert.ok(entry.light.trim().length > 0, `STATUS_COLORS.${key}.light kosong`);
  }
});

test("kelas warna permukaan terang tiap status identik dengan nilai sebelum refactor", () => {
  // Rujukan nilai literal LAMA (dari tiga peta terpisah yang kini dihapus).
  const LIGHT_GOLDEN: Record<StatusVariant, string> = {
    primary: "bg-accent-primary text-white shadow-2xs",
    secondary: "bg-accent-secondary text-white shadow-2xs",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    danger: "bg-rose-50 text-rose-700 border-rose-200",
    ember: "bg-orange-50 text-[#EA580C] border-orange-200",
    info: "bg-sky-50 text-sky-700 border-sky-200",
    outline: "bg-bg-card text-text-primary",
    muted: "bg-bg-main text-text-secondary border-border-light",
    neutral: "bg-card text-text-muted border-border",
    slate: "bg-slate-100 text-slate-600 border-slate-200",
    slateStrong: "bg-slate-100 text-slate-700 border-slate-200",
    primaryTint: "bg-primary/10 text-primary border-primary/20",
  };
  for (const key of Object.keys(LIGHT_GOLDEN) as StatusVariant[]) {
    assert.equal(STATUS_COLORS[key].light, LIGHT_GOLDEN[key], `light ${key}`);
    assert.equal(statusColorClasses(key), LIGHT_GOLDEN[key], `statusColorClasses(${key}) default`);
  }
});

test("permukaan gelap hanya ditambahkan bila opt-in `dark: true`", () => {
  // Status dengan varian gelap: light+dark bila opt-in, light saja bila default.
  for (const key of ["success", "warning", "danger", "ember"] as StatusVariant[]) {
    const entry = STATUS_COLORS[key];
    assert.ok(entry.dark && entry.dark.includes("dark:"), `${key} harus punya kelas dark`);
    assert.equal(statusColorClasses(key), entry.light);
    assert.equal(statusColorClasses(key, { dark: true }), `${entry.light} ${entry.dark}`);
  }
  // Status tanpa varian gelap: opt-in tidak boleh mengubah apa pun.
  for (const key of ["info", "outline", "neutral", "slate", "slateStrong", "primaryTint", "primary"] as StatusVariant[]) {
    assert.equal(STATUS_COLORS[key].dark, undefined);
    assert.equal(statusColorClasses(key, { dark: true }), STATUS_COLORS[key].light);
  }
});

// ═════════════════ 2. Kelas default yang DIRENDER identik before/after ═════════════════

test("Badge: kelas render default identik dengan render sebelum refactor (9 varian)", () => {
  for (const [variant, expected] of Object.entries(GOLDEN_BADGE)) {
    const markup = renderToStaticMarkup(
      h(Badge, { variant: variant as keyof typeof BADGE_VARIANTS }, variant)
    );
    assert.equal(badgeClass(markup), expected, `Badge variant=${variant}`);
  }
});

test("StatusBadge: kelas render default identik dengan render sebelum refactor (6 tone)", () => {
  for (const [tone, expected] of Object.entries(GOLDEN_STATUS_BADGE)) {
    const markup = renderToStaticMarkup(
      h(StatusBadge, { tone: tone as keyof typeof STATUS_TONES, children: tone })
    );
    assert.equal(badgeClass(markup), expected, `StatusBadge tone=${tone}`);
  }
});

test("StatCard: kelas render badge identik dengan render sebelum refactor (5 varian)", () => {
  for (const [variant, expected] of Object.entries(GOLDEN_STAT_CARD)) {
    const markup = renderToStaticMarkup(
      h(StatCard, {
        title: "T",
        value: "1",
        badge: "x",
        badgeVariant: variant as keyof typeof STAT_CARD_VARIANTS,
      })
    );
    assert.equal(badgeClass(markup), expected, `StatCard badgeVariant=${variant}`);
  }
});

test("varian gelap StatusBadge & StatCard bersifat OPT-IN (default tak berubah)", () => {
  const lightOnly = badgeClass(renderToStaticMarkup(h(StatusBadge, { tone: "success", children: "x" })));
  assert.ok(!lightOnly.includes("dark:"), "default StatusBadge tidak boleh memuat kelas dark");

  const darkOn = badgeClass(renderToStaticMarkup(h(StatusBadge, { tone: "success", dark: true, children: "x" })));
  assert.ok(darkOn.includes("dark:bg-emerald-950/40"), "opt-in StatusBadge harus memuat kelas dark");
  assert.ok(darkOn.startsWith(lightOnly), "opt-in hanya menambah kelas dark pada permukaan terang");

  const cardLight = badgeClass(
    renderToStaticMarkup(h(StatCard, { title: "T", value: "1", badge: "x", badgeVariant: "danger" }))
  );
  assert.ok(!cardLight.includes("dark:"), "default StatCard tidak boleh memuat kelas dark");
  const cardDark = badgeClass(
    renderToStaticMarkup(h(StatCard, { title: "T", value: "1", badge: "x", badgeVariant: "danger", dark: true }))
  );
  assert.ok(cardDark.includes("dark:bg-rose-950/40"), "opt-in StatCard harus memuat kelas dark");
  assert.ok(cardDark.startsWith(cardLight), "opt-in hanya menambah kelas dark pada permukaan terang");
});

// ═══════════════════════ 3. Invariant sumber: peta ganda hilang ═══════════════════════

const repoFile = (rel: string) =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

const COMPONENTS = {
  badge: "../src/components/ui/badge.tsx",
  statusBadge: "../src/components/shared/status-badge.tsx",
  statCard: "../src/components/shared/stat-card.tsx",
} as const;
const MODULE_FILE = "../src/lib/status-colors.ts";

// Entri peta warna = baris `  kunci: "…bg-…"`. Tidak boleh ada di komponen.
const COLOR_MAP_ENTRY = /:\s*"[^"]*bg-/;

test("ketiga komponen mengimpor sumber kebenaran tunggal @/lib/status-colors", () => {
  for (const [name, rel] of Object.entries(COMPONENTS)) {
    const src = repoFile(rel);
    assert.match(
      src,
      /from "@\/lib\/status-colors"/,
      `${name} harus mengimpor dari @/lib/status-colors`
    );
  }
});

test("nol literal peta warna di ketiga komponen; hanya modul tunggal yang memilikinya", () => {
  for (const [name, rel] of Object.entries(COMPONENTS)) {
    const matches = repoFile(rel).split(/\r?\n/).filter((line) => COLOR_MAP_ENTRY.test(line));
    assert.equal(matches.length, 0, `${name} masih punya literal peta warna: ${matches.join(" | ")}`);
  }
  // Modul sumber kebenaran memuat tepat satu peta warna (punya banyak entri).
  const moduleEntries = repoFile(MODULE_FILE)
    .split(/\r?\n/)
    .filter((line) => COLOR_MAP_ENTRY.test(line));
  assert.ok(moduleEntries.length >= 13, "modul harus memuat peta warna lengkap");
});

test("semua file yang memuat literal peta warna = tepat 1 (modul sumber kebenaran)", () => {
  const files = { ...COMPONENTS, module: MODULE_FILE };
  const withMap = Object.entries(files)
    .filter(([, rel]) => repoFile(rel).split(/\r?\n/).some((l) => COLOR_MAP_ENTRY.test(l)))
    .map(([name]) => name);
  assert.deepEqual(withMap, ["module"], `file dengan peta warna: ${withMap.join(", ")}`);
});
