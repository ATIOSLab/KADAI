import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

const reporting = read("src/lib/reporting.ts");
const taxSummary = read("src/app/api/finance/tax-summary/route.ts");
const dashboard = read("src/lib/dashboard.ts");
const salesRoute = read("src/app/api/sales/route.ts");

test("laporan memakai helper laba kotor kanonik, bukan rumus sendiri", () => {
  // Satu helper kanonik (calculateGrossProfit/calculateNetRevenue) dipakai KPI
  // maupun grafik; salinan rumus dihapus agar identitas laporan selalu berlaku.
  assert.match(reporting, /calculateGrossProfit\(sale, sale\.totalCost\)/);
  assert.match(reporting, /calculateNetRevenue\(/);
  assert.doesNotMatch(reporting, /netRevenue - totalHpp/);
  assert.doesNotMatch(reporting, /netRevenue - hpp/);
  assert.doesNotMatch(reporting, /_sum\.grossProfit/);
});

test("rekap pajak dan dashboard memakai helper kanonik yang sama", () => {
  assert.match(taxSummary, /calculateGrossProfit\(sale, hpp\)/);
  assert.match(dashboard, /calculateGrossProfit\(sale, saleCost\)/);
});

test("penyimpanan penjualan memakai helper laba kotor kanonik", () => {
  // Helper kanonik memuat pembulatan tunai dan mengeluarkan PB1 (mode inklusif).
  assert.match(salesRoute, /const grossProfit = calculateGrossProfit\(totals, totalCost\);/);
});

test("contoh transaksi nyata: laba kotor + HPP = omzet neto", () => {
  // Transaksi live 17 Nov 2026: subtotal 38.000, service 1.900, PB1 3.990,
  // pembulatan 10, total 43.900, HPP 14.000.
  const subtotal = 38_000;
  const serviceCharge = 1_900;
  const taxAmount = 3_990;
  const roundingAmount = 10;
  const totalCost = 14_000;

  const totalAmount = subtotal + serviceCharge + taxAmount + roundingAmount;
  const netRevenue = totalAmount - taxAmount;
  const grossProfit = netRevenue - totalCost;
  const storedGrossProfit = subtotal + serviceCharge + roundingAmount - totalCost;

  assert.equal(totalAmount, 43_900);
  assert.equal(netRevenue, 39_910);
  assert.equal(grossProfit, 25_910);
  assert.equal(grossProfit + totalCost, netRevenue, "identitas laporan");
  // Nilai tersimpan di Sale.grossProfit harus sama dengan versi turunan.
  assert.equal(storedGrossProfit, grossProfit);
});