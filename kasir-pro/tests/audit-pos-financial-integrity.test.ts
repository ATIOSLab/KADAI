import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildEscPosReceipt } from "../src/lib/escpos/encoder";
import { describeTaxType } from "../src/lib/tax-labels";
import { KADAI_CHART_THEME } from "../src/lib/chart-theme";
import { useCart } from "../src/hooks/use-cart";

const read = (rel: string) =>
  readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

// --- 1. Behavioral: ESC/POS encoder tax label, white-label & formatting ------

test("buildEscPosReceipt uses dynamic taxLabel, white-label storeName, and clean negative formatting", () => {
  const bytes = buildEscPosReceipt(
    {
      storeName: "Kopi Nusantara",
      outletName: "Cabang Kemang",
      invoiceNumber: "INV-2026-0001",
      items: [
        { name: "Es Kopi Susu", quantity: 2, unitPrice: 25000, totalPrice: 50000 },
      ],
      subtotal: 50000,
      taxAmount: 5500,
      taxLabel: "PPN 11%",
      roundingAmount: -500,
      totalAmount: 55000,
      paymentType: "CASH",
      cashReceived: 100000,
      changeAmount: 45000,
    },
    58
  );

  const decoded = Buffer.from(bytes).toString("latin1");
  assert.ok(decoded.includes("Kopi Nusantara"), "Should print tenant storeName");
  assert.ok(decoded.includes("PPN 11%"), "Should print dynamic taxLabel");
  assert.ok(!decoded.includes("PB1 / Pajak Resto"), "Must not hardcode PB1 label");
  assert.ok(decoded.includes("-Rp500"), "Should format negative currency as -Rp500");
  assert.ok(!decoded.includes("Rp-500"), "Must not format negative currency as Rp-500");
  assert.ok(!decoded.includes("NaN"), "Must never emit NaN on receipt");
});

// --- 2. Behavioral: Tax label helper & chart axis currency formatter ---------

test("describeTaxType formats Indonesian tax regimes accurately", () => {
  assert.equal(describeTaxType("PB1_10", 10), "PB1 10%");
  assert.equal(describeTaxType("PPN_11", 11), "PPN 11%");
  assert.equal(describeTaxType("PPN_12", 12), "PPN 12%");
  assert.equal(describeTaxType("NONE", 0), "Tanpa pajak");
});

test("KADAI_CHART_THEME.formatAxisCurrency formats small and large IDR amounts cleanly", () => {
  assert.equal(KADAI_CHART_THEME.formatAxisCurrency(500), "500");
  assert.equal(KADAI_CHART_THEME.formatAxisCurrency(25_000), "25rb");
  assert.equal(KADAI_CHART_THEME.formatAxisCurrency(2_500_000), "2.5jt");
  assert.equal(KADAI_CHART_THEME.formatAxisCurrency(1_200_000_000), "1.2M");
});

// --- 3. Behavioral: Cart discount re-clamping on item removal / qty shrink ---

test("useCart re-clamps discountTotal when items are reduced or removed", () => {
  useCart.getState().clearCart();
  useCart.getState().addItem({
    lineId: "line-1",
    productId: "prod-1",
    productName: "Kopi",
    image: null,
    sku: "KP-1",
    unit: "cup",
    quantity: 3,
    unitPrice: 20000,
    discountAmount: 0,
    maxStock: 10,
    selectedBatchId: null,
    pricingBatches: [
      { id: "b1", batchNumber: "B1", remainingQty: 10, sellingPrice: 20000 },
    ],
  });
  useCart.getState().setDiscountTotal(50000);
  assert.equal(useCart.getState().discountTotal, 50000);

  // Shrink qty to 1 (subtotal 20,000) -> discountTotal must clamp to 20,000
  useCart.getState().updateQuantity("line-1", 1);
  assert.equal(useCart.getState().discountTotal, 20000);

  // Remove last item -> discountTotal must clamp to 0
  useCart.getState().removeItem("line-1");
  assert.equal(useCart.getState().discountTotal, 0);
});

// --- 4. Contract checks: Checkout, CSV/Cash payloads, Inventory, Plan limits -

test("checkout-dialog fixes receipt item totalPrice, white-label storeName, and reset on dismiss", () => {
  const checkout = read("src/components/pos/checkout-dialog.tsx");
  assert.doesNotMatch(checkout, /totalPrice: Number\(i\.subtotal\)/);
  assert.match(checkout, /Number\(i\.totalPrice \?\? i\.subtotal \?\? 0\)/);
  assert.match(checkout, /describeTaxType/);
  assert.match(checkout, /if \(!next\)\s*\{\s*handleResetForm\(\);/);
});

test("cash-movement-dialog and product-import-dialog do not double-stringify apiFetch body", () => {
  const cashDialog = read("src/components/pos/cash-movement-dialog.tsx");
  assert.doesNotMatch(cashDialog, /body:\s*JSON\.stringify/);

  const importDialog = read("src/components/pos/product-import-dialog.tsx");
  assert.doesNotMatch(importDialog, /body:\s*JSON\.stringify/);
  assert.match(importDialog, /splitCsvLine/);
  assert.match(importDialog, /parseLocaleNumber/);
});

test("inventory adjustment supports positive stock adjustments inside Serializable transaction", () => {
  const adj = read("src/app/api/inventory/adjustment/route.ts");
  assert.match(adj, /else if \(data\.quantityChange > 0\)/);
  assert.match(adj, /increment: data\.quantityChange/);
});

test("plan-limits counts only active outlets, users, and products", () => {
  const limits = read("src/lib/plan-limits.ts");
  assert.match(limits, /outlet\.count\(\{\s*where:\s*\{[\s\S]*?isActive:\s*true/);
  assert.match(limits, /user\.count\(\{\s*where:\s*\{[\s\S]*?isActive:\s*true/);
  assert.match(limits, /product\.count\(\{\s*where:\s*\{[\s\S]*?isActive:\s*true/);
});

test("finance helper uses fast-path category lookup before seeding", () => {
  const finance = read("src/lib/finance.ts");
  const fnIdx = finance.indexOf("export async function getSystemFinanceCategoryId");
  const fnBlock = finance.slice(fnIdx, fnIdx + 800);
  const findIdx = fnBlock.indexOf("findUnique");
  const ensureIdx = fnBlock.indexOf("ensureFinanceCategories");
  assert.ok(findIdx > 0 && ensureIdx > findIdx, "Must check existing category before running ensureFinanceCategories");
});

test("laundry PATCH enforces state machine and records pickup settlement in transaction", () => {
  const laundryRoute = read("src/app/api/laundry/jobs/route.ts");
  assert.match(laundryRoute, /ALLOWED_LAUNDRY_TRANSITIONS/);
  assert.match(laundryRoute, /pickupPaymentMethod/);
  assert.match(laundryRoute, /financeEntry\.create/);
  assert.match(laundryRoute, /prisma\.\$transaction/);
});

test("bot job worker reclaims stale PROCESSING locks", () => {
  const botJobs = read("src/lib/bot/jobs.ts");
  assert.match(botJobs, /status: BotJobStatus\.PROCESSING/);
  assert.match(botJobs, /lockedAt: \{ lt: staleLockCutoff \}/);
});

test("docker/start.sh only marks 0_baseline applied on pre-existing schema without _prisma_migrations", () => {
  const startSh = read("docker/start.sh");
  assert.match(startSh, /to_regclass\(/);
  assert.match(startSh, /_prisma_migrations/);
  assert.match(startSh, /NEEDS_BASELINE/);
});
