import test from "node:test";
import assert from "node:assert/strict";
import { Decimal } from "@prisma/client/runtime/library";
import {
  calculateSaleTotals,
  calculateGrossProfit,
  calculateNetRevenue,
} from "../src/lib/pricing-rates";

// Kasus nyata di lapangan: resto PB1 10% + service charge 5%.
const EXCLUSIVE = {
  taxRate: 10,
  serviceChargeRate: 5,
  taxInclusive: false,
  enableRounding: true,
};

// Tenant dengan harga sudah termasuk PB1 (inklusif), tarif > 0.
const INCLUSIVE = {
  taxRate: 10,
  serviceChargeRate: 0,
  taxInclusive: true,
  enableRounding: false,
};

// Rumus LAMA yang harus ditinggalkan (laba kotor tanpa pembulatan & tanpa
// mengeluarkan PB1 inklusif). Dipakai hanya untuk membuktikan helper kanonik
// benar-benar berbeda dari versi lama.
function legacyGrossProfit(
  totals: { netSubtotal: unknown; serviceCharge: unknown },
  totalCost: number
): number {
  return Number(totals.netSubtotal) + Number(totals.serviceCharge) - totalCost;
}

test("KD-1 eksklusif: laba kotor = penjualan bersih - HPP (pembulatan masuk)", () => {
  const totals = calculateSaleTotals({ subtotal: 12000, rates: EXCLUSIVE });
  // 12000 + 600 + 1260 = 13860 -> dibulatkan ke 13900 (pembulatan +40)
  assert.equal(Number(totals.roundingAmount), 40);

  const hpp = 2000;
  const profit = calculateGrossProfit(totals, hpp);

  // netSubtotal + serviceCharge + pembulatan - HPP = 12000 + 600 + 40 - 2000
  assert.equal(Number(profit), 10640);
  assert.equal(
    Number(profit),
    Number(totals.netSubtotal) +
      Number(totals.serviceCharge) +
      Number(totals.roundingAmount) -
      hpp
  );

  // Rumus lama mengabaikan pembulatan -> 10600, helper kanonik harus 10640.
  assert.equal(legacyGrossProfit(totals, hpp), 10600);
  assert.notEqual(Number(profit), legacyGrossProfit(totals, hpp));
});

test("KD-1 inklusif: PB1 terkandung dikurangkan dari pendapatan usaha", () => {
  const totals = calculateSaleTotals({ subtotal: 110000, rates: INCLUSIVE });
  // Harga sudah termasuk PB1: yang dibayar tetap 110000, PB1 terkandung 10000.
  assert.equal(Number(totals.taxAmount), 10000);
  assert.equal(Number(totals.totalAmount), 110000);

  const hpp = 40000;
  const profit = calculateGrossProfit(totals, hpp);

  // Penjualan bersih = 110000 - 10000 (PB1) = 100000; laba kotor = 60000.
  assert.equal(Number(profit), 60000);
  // Rumus lama membiarkan PB1 di dalam laba -> 70000. Helper kanonik harus beda.
  assert.equal(legacyGrossProfit(totals, hpp), 70000);
  assert.notEqual(Number(profit), legacyGrossProfit(totals, hpp));
});

test("KD-2 inklusif: peredaran bruto tanpa PB1 (service charge termasuk)", () => {
  const rates = {
    taxRate: 10,
    serviceChargeRate: 5,
    taxInclusive: true,
    enableRounding: false,
  };
  const totals = calculateSaleTotals({ subtotal: 220000, rates });
  // taxableBase = 220000 + 11000 = 231000; PB1 terkandung = 231000*10/110 = 21000.
  assert.equal(Number(totals.totalAmount), 231000);
  assert.equal(Number(totals.taxAmount), 21000);
  // Peredaran bruto kanonik = 231000 - 21000 = 210000 (barang + service, tanpa PB1).
  assert.equal(Number(calculateNetRevenue(totals)), 210000);
});

test("laporan aditif: laba kotor agregat = jumlah laba kotor per transaksi", () => {
  const subtotals = [12000, 38000, 50000, 99999, 7777];
  const rows = subtotals.map((subtotal) => {
    const totals = calculateSaleTotals({ subtotal, rates: EXCLUSIVE });
    return {
      totals,
      cost: new Decimal(Math.round(subtotal * 0.4)),
      saleTotal: totals.totalAmount,
      tax: totals.taxAmount,
    };
  });

  const sumPerTransaction = rows.reduce(
    (sum, r) => sum.add(calculateGrossProfit(r.totals, r.cost)),
    new Decimal(0)
  );

  // Agregat (seperti getProfitSummary): totals disusun dari jumlah kolom,
  // memakai Decimal persis seperti Prisma `_sum`.
  const aggregateTotals = {
    totalAmount: rows.reduce((s, r) => s.add(r.saleTotal), new Decimal(0)),
    taxAmount: rows.reduce((s, r) => s.add(r.tax), new Decimal(0)),
  };
  const aggregateProfit = calculateGrossProfit(
    aggregateTotals,
    rows.reduce((s, r) => s.add(r.cost), new Decimal(0))
  );

  assert.ok(
    sumPerTransaction.sub(aggregateProfit).abs().lessThanOrEqualTo(1),
    `KPI(=${aggregateProfit}) == jumlah per-transaksi(=${sumPerTransaction})`
  );
});

test("laba kotor + HPP = pendapatan usaha (tanpa PB1) untuk semua mode", () => {
  for (const rates of [EXCLUSIVE, INCLUSIVE]) {
    const totals = calculateSaleTotals({ subtotal: 150000, rates });
    const hpp = 55000;
    const netRevenue = Number(calculateNetRevenue(totals));
    const profit = Number(calculateGrossProfit(totals, hpp));
    assert.equal(profit + hpp, netRevenue, `identitas laporan (${JSON.stringify(rates)})`);
  }
});
