import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SummaryCards } from "../src/components/dashboard/summary-cards";

// ── EVIDENCE: KADAI-W2-KPI-TITLE ────────────────────────────────────────────
// R-023 (DESIGN_SYSTEM_AUDIT@DS-012): hanya SATU implementasi kartu KPI — cangkang
//   kartu dashboard memakai primitif kanonik `Card` (@/components/ui/card), sama
//   seperti `StatCard`; markup kartu tidak lagi ditulis ulang di dalam komponen.
// R-026 (DESIGN_SYSTEM_AUDIT@DS-025): /dashboard menetapkan metadata.title via
//   layout server (page.tsx adalah Client Component sehingga tak boleh metadata).

const repoFile = (rel: string) =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

const SUMMARY_CARDS = "../src/components/dashboard/summary-cards.tsx";
const DASH_LAYOUT = "../src/app/(dashboard)/dashboard/layout.tsx";
const DASH_PAGE = "../src/app/(dashboard)/dashboard/page.tsx";

// ── Golden kelas hasil render SSR (angka diambil dari render nyata komponen) ──
const SHELL =
  "neo-card p-4 transition-all duration-200 border bg-card border-border shadow-xs hover:shadow-md hover:border-primary/40 group flex flex-col justify-between space-y-3";
const ICON_BASE =
  "size-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ";
const BADGE_BASE =
  "text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ";
const LABEL =
  "text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1";
const VALUE =
  "text-xl font-black tabular-nums text-slate-950 dark:text-white tracking-tight";

const ACCENT = [
  { icon: "bg-orange-500/10 text-[#EA580C] border border-orange-500/20", badge: "bg-orange-50 text-[#EA580C] border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800" },
  { icon: "bg-slate-900/10 text-slate-900 dark:text-slate-100 border border-slate-900/20", badge: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700" },
  { icon: "bg-amber-500/10 text-[#F59E0B] border border-amber-500/20", badge: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800" },
  { icon: "bg-orange-400/10 text-[#FB923C] border border-orange-400/20", badge: "bg-orange-50/70 text-[#FB923C] border-orange-200 dark:bg-orange-950/30 dark:text-orange-300" },
  { icon: "bg-rose-500/10 text-rose-600 border border-rose-500/20", badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800" },
  { icon: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/20", badge: "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300" },
];

function renderClasses(markup: string): string[] {
  return [...markup.matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
}

function renderedSummaryClasses(): string[] {
  const data = {
    todaySales: 0,
    todayTransactions: 0,
    todayProfit: 0,
    averageTransaction: 0,
    lowStockCount: 0,
    totalActiveProducts: 0,
  };
  return renderClasses(renderToStaticMarkup(h(SummaryCards, { data })));
}

// ═════════════════════════ 1. R-023 — sumber: satu implementasi ═════════════════════════

test("R-023: summary-cards memakai primitif kartu kanonik `Card` (impor tunggal)", () => {
  const src = repoFile(SUMMARY_CARDS);
  assert.match(
    src,
    /import\s*{\s*Card\s*}\s*from\s*"@\/components\/ui\/card"/,
    "summary-cards harus mengimpor `Card` dari @/components/ui/card"
  );
});

test("R-023: markup cangkang kartu hanya ditulis SEKALI (diproduksi `Card`)", () => {
  const src = repoFile(SUMMARY_CARDS);
  const cards = src.match(/<Card\b/g) || [];
  assert.equal(cards.length, 1, "harus ada tepat satu <Card> (cangkang bersama)");
  // Tidak ada lagi div yang menulis ulang cangkang kartu (rounded-2xl/border/shadow).
  assert.ok(
    !/<div[^>]*rounded-2xl/.test(src),
    "tidak boleh ada <div> yang menyalin ulang cangkang kartu (rounded-2xl)"
  );
});

test("R-023: kartu KPI di-ekstraksi ke satu komponen (KpiCard)", () => {
  const src = repoFile(SUMMARY_CARDS);
  assert.match(src, /function\s+KpiCard\b/, "harus ada komponen kartu bersama KpiCard");
  const kpiCard = src.match(/<Card\b/g) || [];
  assert.equal(kpiCard.length, 1, "KpiCard adalah satu-satunya tempat cangkang kartu dibuat");
});

test("R-023/R-018: tidak menduplikasi peta warna status kanonik di komponen", () => {
  const src = repoFile(SUMMARY_CARDS);
  // Kunci peta status→warna (dari @/lib/status-colors) tidak boleh disalin ulang.
  assert.ok(
    !/^\s*(primary|secondary|success|warning|danger|ember|info|outline|muted|neutral|slate|slateStrong|primaryTint)\s*:/m.test(src),
    "summary-cards tidak boleh mendefinisikan ulang peta status→warna (regresi R-018)"
  );
});

// ═════════════════ 2. R-023 — tampilan terukur: kelas render identik ═════════════════

test("R-023: enam kartu dirender dengan cangkang kanonik + aksen/ikon/badge/label/angka tak berubah", () => {
  const classes = renderedSummaryClasses();

  const shells = classes.filter((c) => c.startsWith("neo-card"));
  const icons = classes.filter((c) => c.startsWith("size-9 rounded-xl"));
  const badges = classes.filter((c) => c.startsWith("text-[10px] font-bold"));
  const labels = classes.filter((c) => c === LABEL);
  const values = classes.filter((c) => c === VALUE);

  assert.equal(shells.length, 6, "harus 6 cangkang kartu (Card)");
  assert.equal(icons.length, 6, "harus 6 ikon aksen");
  assert.equal(badges.length, 6, "harus 6 badge");
  assert.equal(labels.length, 6, "harus 6 label");
  assert.equal(values.length, 6, "harus 6 angka");

  // Seluruh cangkang identik dengan kelas kanonik.
  for (const cls of shells) assert.equal(cls, SHELL, "kelas cangkang kartu kanonik");

  // Aksen ikon & badge per kartu (warna aksen tak berubah), urut DOM.
  for (let i = 0; i < 6; i++) {
    assert.equal(icons[i], ICON_BASE + ACCENT[i].icon, `ikon aksen kartu #${i}`);
    assert.equal(badges[i], BADGE_BASE + ACCENT[i].badge, `badge kartu #${i}`);
  }

  // Label & angka memakai kelas tipografi terukur yang sama.
  for (const cls of labels) assert.equal(cls, LABEL);
  for (const cls of values) assert.equal(cls, VALUE);
});

test("R-023: label & nilai memuat teks yang diharapkan (konten kartu utuh)", () => {
  const html = renderToStaticMarkup(
    h(SummaryCards, {
      data: {
        todaySales: 0,
        todayTransactions: 0,
        todayProfit: 0,
        averageTransaction: 0,
        lowStockCount: 0,
        totalActiveProducts: 0,
      },
    })
  );
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  for (const t of ["Penjualan Hari Ini", "Jumlah Transaksi", "Gross Profit", "Rata-rata Transaksi", "Low Stock Alert", "Total Produk Aktif"]) {
    assert.ok(text.includes(t), `teks kartu harus memuat "${t}"`);
  }
});

// ═════════════════════════ 3. R-026 — metadata judul halaman ═════════════════════════

test("R-026: layout server dashboard menetapkan metadata.title", () => {
  const src = repoFile(DASH_LAYOUT);
  assert.ok(!/^\s*["']use client["']/m.test(src), "layout tidak boleh Client Component");
  assert.match(src, /export const metadata(: Metadata)?\s*=/, "harus mengekspor `metadata`");
  assert.match(src, /title:\s*"Dashboard Eksekutif"/, "judul harus 'Dashboard Eksekutif'");
});

test("R-026: page.tsx tetap Client Component (sehingga metadata tepat di layout)", () => {
  const src = repoFile(DASH_PAGE);
  assert.match(src, /^\s*["']use client["']/m, "dashboard/page.tsx memang Client Component");
  assert.ok(!/export const metadata/.test(src), "metadata tak boleh dari file use client");
});
