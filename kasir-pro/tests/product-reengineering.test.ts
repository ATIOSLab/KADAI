import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  BUSINESS_TYPE_CAPABILITY_PRESETS,
  resolveStoreCapabilities,
  getRequiredCapabilityForRoute,
} from "../src/lib/capabilities";
import { createOutletSchema } from "../src/lib/validators/outlet";

const root = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

test("Capability presets: Warung lean by default, Pharmacy FEFO/batch, Laundry non-inventory", () => {
  const warung = resolveStoreCapabilities({ businessType: "FNB_WARUNG" });
  assert.equal(warung.kitchenDisplay, false);
  assert.equal(warung.tableManagement, false);
  assert.equal(warung.recipeBom, false);
  assert.equal(warung.customerLoyalty, false);
  assert.equal(warung.transactionTax, false);
  assert.equal(warung.cashierShift, false);

  const pharmacy = resolveStoreCapabilities({ businessType: "PHARMACY" });
  assert.equal(pharmacy.batchExpiry, true);
  assert.equal(pharmacy.inventoryTracking, true);
  assert.equal(pharmacy.kitchenDisplay, false);

  const laundry = resolveStoreCapabilities({ businessType: "LAUNDRY" });
  assert.equal(laundry.laundryWorkOrder, true);
  assert.equal(laundry.inventoryTracking, false);
  assert.equal(laundry.recipeBom, false);

  const resto = resolveStoreCapabilities({ businessType: "FNB_RESTAURANT" });
  assert.equal(resto.kitchenDisplay, true);
  assert.equal(resto.tableManagement, true);
  assert.equal(resto.recipeBom, true);
  assert.equal(resto.customerLoyalty, false, "Loyalty harus opt-in");
  assert.equal(resto.transactionTax, false, "Pajak transaksi harus opt-in sebelum dikonfirmasi");

  assert.equal(Object.keys(BUSINESS_TYPE_CAPABILITY_PRESETS).length, 9);
});

test("Subscription entitlement ceiling overrides tenant featureConfig toggles", () => {
  // Tenant tries to enable KDS & transferStock via featureConfig, but plan forbids both
  const caps = resolveStoreCapabilities({
    businessType: "FNB_RESTAURANT",
    featureConfig: { kitchenDisplay: true, stockTransfer: true, customerLoyalty: true },
    planLimits: { kds: false, transferStock: false, maxOutlets: 1 },
    activeOutletCount: 1,
  });

  assert.equal(caps.kitchenDisplay, false, "Plan limit kds:false harus menang atas toggle tenant");
  assert.equal(caps.stockTransfer, false, "Plan limit transferStock:false harus menang atas toggle tenant");
  assert.equal(caps.customerLoyalty, true, "Toggle tenant yang tidak dibatasi paket harus aktif");
});

test("Route-to-capability mapping covers optional advanced modules", () => {
  assert.equal(getRequiredCapabilityForRoute("/kds"), "kitchenDisplay");
  assert.equal(getRequiredCapabilityForRoute("/api/kds"), "kitchenDisplay");
  assert.equal(getRequiredCapabilityForRoute("/tables"), "tableManagement");
  assert.equal(getRequiredCapabilityForRoute("/api/inventory/transfers"), "stockTransfer");
  assert.equal(getRequiredCapabilityForRoute("/dashboard"), null);
  assert.equal(getRequiredCapabilityForRoute("/pos"), null);
});

test("Safe opt-in tax defaults: new outlets default to NONE / 0% tax / 0% service charge", () => {
  const parsed = createOutletSchema.parse({ name: "Toko Utama", code: "UTAMA-01" });
  assert.equal(parsed.taxType, "NONE");
  assert.equal(parsed.taxRate, 0);
  assert.equal(parsed.serviceChargeRate, 0);

  const ownersRoute = read("src/app/api/platform/owners/route.ts");
  assert.match(ownersRoute, /taxType:\s*"NONE"/);
  assert.match(ownersRoute, /taxRate:\s*0/);
  assert.match(ownersRoute, /serviceChargeRate:\s*0/);
});

test("FND-01: /products/new sends valid MANUFACTURED and SERVICE enum values, never COMPOSITE", () => {
  const src = read("src/app/(dashboard)/products/new/page.tsx");
  assert.doesNotMatch(src, /"COMPOSITE"/);
  assert.match(src, /value="MANUFACTURED"/);
  assert.match(src, /value="SERVICE"/);
});

test("FND-02, FND-03, FND-04, FND-11 & Tax Snapshot enforced in POST /api/sales and catering-payment", () => {
  const sales = read("src/app/api/sales/route.ts");
  // SERVICE non-stock bypass
  assert.match(sales, /product\.productType === "SERVICE"/);
  // Pre-produced PROD- batch separation (no double ingredient deduction)
  assert.match(sales, /batchNumber: \{ startsWith: "PROD-" \}/);
  // Historical tax snapshot on Sale
  assert.match(sales, /taxTypeSnapshot:/);
  assert.match(sales, /taxRateSnapshot:/);
  assert.match(sales, /taxInclusiveSnapshot:/);
  assert.match(sales, /serviceChargeRateSnapshot:/);
  // Capability gate on KDS dispatch
  assert.match(sales, /tenantCapabilities\.kitchenDisplay/);
  // Pure cash-basis FinanceEntry (no cash-in on unpaid TEMPO)
  assert.match(sales, /const cashReceivedAtCheckout =/);
  assert.match(sales, /if \(cashReceivedAtCheckout\.greaterThan\(0\)\)/);

  const cateringPay = read("src/app/api/sales/[id]/catering-payment/route.ts");
  assert.match(cateringPay, /tx\.financeEntry\.create\(/);
});

test("FND-05 & SAK EMKM Honesty: Rp 500M exemption strictly WP OP (PERORANGAN) & no false SAK EMKM badge", () => {
  const taxApi = read("src/app/api/finance/tax-summary/route.ts");
  assert.match(taxApi, /const ptkpEligible = legalEntityType === "PERORANGAN"/);
  assert.match(taxApi, /isEstimateOnly: true/);

  const taxPage = read("src/app/(dashboard)/finance/tax/page.tsx");
  assert.doesNotMatch(taxPage, /SAK EMKM Compliant/);
  assert.match(taxPage, /bukan laporan keuangan resmi SAK EMKM/);
});

test("Backend capability enforcement active on KDS, Tables, and Transfers APIs", () => {
  for (const rel of [
    "src/app/api/kds/route.ts",
    "src/app/api/tables/route.ts",
    "src/app/api/inventory/transfers/route.ts",
  ]) {
    const src = read(rel);
    assert.match(src, /requireTenantCapability\(/, `${rel} wajib menegakkan requireTenantCapability`);
  }
});
