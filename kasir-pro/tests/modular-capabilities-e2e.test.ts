import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  applyCapabilityToggleWithDependencies,
  getRequiredCapabilityForRoute,
  resolveStoreCapabilities,
  validateCapabilityDependencies,
} from "../src/lib/capabilities";
import { isNavItemVisible, navigationSections } from "../src/components/layout/navigation";
import type { ClientSessionUser } from "../src/hooks/use-session-user";

const root = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

function makeUser(
  overrides: Partial<ClientSessionUser> = {}
): ClientSessionUser {
  const caps = resolveStoreCapabilities({
    businessType: overrides.businessType ?? "FNB_WARUNG",
    featureConfig: {},
  });
  return {
    id: "u1",
    name: "Owner Test",
    email: "owner@test.id",
    role: "ADMIN",
    storeId: "s1",
    businessType: "FNB_WARUNG",
    version: "v1",
    capabilities: caps,
    ...overrides,
  };
}

test("Feature dependency validation rejects orphan batchExpiry, recipeBom, and stockTransfer", () => {
  const noInventory = resolveStoreCapabilities({ businessType: "FNB_WARUNG" });
  noInventory.inventoryTracking = false;
  noInventory.batchExpiry = true;

  const res1 = validateCapabilityDependencies(noInventory);
  assert.equal(res1.valid, false);
  if (!res1.valid) {
    assert.equal(res1.conflicts[0].capability, "batchExpiry");
    assert.deepEqual(res1.conflicts[0].missing, ["inventoryTracking"]);
  }

  const noMultiOutlet = resolveStoreCapabilities({ businessType: "FNB_WARUNG" });
  noMultiOutlet.multiOutlet = false;
  noMultiOutlet.stockTransfer = true;
  const res2 = validateCapabilityDependencies(noMultiOutlet);
  assert.equal(res2.valid, false);
  if (!res2.valid) {
    assert.equal(res2.conflicts[0].capability, "stockTransfer");
    assert.deepEqual(res2.conflicts[0].missing, ["multiOutlet"]);
  }

  const validCaps = resolveStoreCapabilities({ businessType: "BUILDING_SUPPLY" });
  assert.equal(validateCapabilityDependencies(validCaps).valid, true);

  const rawOverrideConflict = resolveStoreCapabilities({
    businessType: "FNB_WARUNG",
    featureConfig: { inventoryTracking: false, batchExpiry: true },
    skipDependencyClosure: true,
  });
  const res3 = validateCapabilityDependencies(rawOverrideConflict);
  assert.equal(res3.valid, false);
});

test("applyCapabilityToggleWithDependencies explicitly tracks prerequisites and dependents", () => {
  const base = resolveStoreCapabilities({ businessType: "LAUNDRY" });
  assert.equal(base.inventoryTracking, false);
  assert.equal(base.multiOutlet, false);

  const enableTransfer = applyCapabilityToggleWithDependencies(base, "stockTransfer", true);
  assert.equal(enableTransfer.next.stockTransfer, true);
  assert.equal(enableTransfer.next.inventoryTracking, true);
  assert.equal(enableTransfer.next.multiOutlet, true);
  assert.ok(enableTransfer.autoEnabled.includes("inventoryTracking"));
  assert.ok(enableTransfer.autoEnabled.includes("multiOutlet"));

  const resto = resolveStoreCapabilities({
    businessType: "FNB_RESTAURANT",
    featureConfig: { batchExpiry: true, multiOutlet: true, stockTransfer: true },
  });
  const disableInv = applyCapabilityToggleWithDependencies(resto, "inventoryTracking", false);
  assert.equal(disableInv.next.inventoryTracking, false);
  assert.equal(disableInv.next.batchExpiry, false);
  assert.equal(disableInv.next.recipeBom, false);
  assert.equal(disableInv.next.stockTransfer, false);
  assert.ok(disableInv.autoDisabled.includes("batchExpiry"));
  assert.ok(disableInv.autoDisabled.includes("recipeBom"));
  assert.ok(disableInv.autoDisabled.includes("stockTransfer"));
});

test("resolveStoreCapabilities closes dependency graph under PlanLimits ceiling", () => {
  const resolved = resolveStoreCapabilities({
    businessType: "FNB_RESTAURANT",
    featureConfig: { multiOutlet: true, stockTransfer: true },
    planLimits: { maxOutlets: 1 },
    activeOutletCount: 1,
  });
  assert.equal(resolved.multiOutlet, false);
  assert.equal(resolved.stockTransfer, false);
});

test("getRequiredCapabilityForRoute covers all optional/modular routes while leaving Core POS open", () => {
  assert.equal(getRequiredCapabilityForRoute("/kds"), "kitchenDisplay");
  assert.equal(getRequiredCapabilityForRoute("/tables"), "tableManagement");
  assert.equal(getRequiredCapabilityForRoute("/inventory"), "inventoryTracking");
  assert.equal(getRequiredCapabilityForRoute("/inventory/restock"), "inventoryTracking");
  assert.equal(getRequiredCapabilityForRoute("/inventory/transfers"), "stockTransfer");
  assert.equal(getRequiredCapabilityForRoute("/shifts"), "cashierShift");
  assert.equal(getRequiredCapabilityForRoute("/outlets"), "multiOutlet");
  assert.equal(getRequiredCapabilityForRoute("/finance/tax"), "taxReport");
  assert.equal(getRequiredCapabilityForRoute("/api/finance/tax-summary"), "taxReport");

  for (const coreRoute of [
    "/dashboard",
    "/pos",
    "/products",
    "/customers",
    "/sales",
    "/reports",
    "/finance",
    "/settings",
  ]) {
    assert.equal(
      getRequiredCapabilityForRoute(coreRoute),
      null,
      `Core POS route ${coreRoute} must stay capability-open`
    );
  }
});

test("isNavItemVisible obeys resolved capabilities over legacy businessTypes", () => {
  const navItems = navigationSections.flatMap((s) => s.items);
  const tablesItem = navItems.find((i) => i.href === "/tables")!;
  const kdsItem = navItems.find((i) => i.href === "/kds")!;
  const outletsItem = navItems.find((i) => i.href === "/outlets")!;
  const invItem = navItems.find((i) => i.href === "/inventory")!;

  const warungUnlocked = makeUser({
    businessType: "FNB_WARUNG",
    capabilities: resolveStoreCapabilities({
      businessType: "FNB_WARUNG",
      featureConfig: { tableManagement: true, kitchenDisplay: true },
    }),
  });
  assert.equal(isNavItemVisible(tablesItem, warungUnlocked), true);
  assert.equal(isNavItemVisible(kdsItem, warungUnlocked), true);
  assert.equal(isNavItemVisible(outletsItem, warungUnlocked), false);
  assert.equal(isNavItemVisible(invItem, warungUnlocked), true);

  const restoTrimmed = makeUser({
    businessType: "FNB_RESTAURANT",
    capabilities: resolveStoreCapabilities({
      businessType: "FNB_RESTAURANT",
      featureConfig: { kitchenDisplay: false, inventoryTracking: false },
    }),
  });
  assert.equal(isNavItemVisible(kdsItem, restoTrimmed), false);
  assert.equal(isNavItemVisible(invItem, restoTrimmed), false);
});

test("Reactive SessionProvider & Settings integration remove manual reload requirement", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /SessionProvider/, "RootLayout wajib membungkus SessionProvider");

  const hook = read("src/hooks/use-session-user.ts");
  assert.match(hook, /useSessionContext/, "useSessionUser wajib terhubung ke global SessionProvider");

  const settings = read("src/app/(dashboard)/settings/page.tsx");
  assert.doesNotMatch(
    settings,
    /Muat ulang halaman bila menu navigasi berubah/,
    "Tidak boleh ada instruksi manual reload saat menyimpan fitur"
  );
  assert.match(settings, /refreshSession\(\{\s*broadcast:\s*true\s*\}\)/);

  const sessionApi = read("src/app/api/auth/session/route.ts");
  assert.match(
    sessionApi,
    /storeName:\s*store\?\.name\s*\?\?\s*sessionUser\.storeName/,
    "/api/auth/session harus memprioritaskan store.name terbaru dari DB"
  );
});

test("All modular capabilities enforce server-side business logic & partial Zod schema", () => {
  const settingsApi = read("src/app/api/settings/store/route.ts");
  assert.match(
    settingsApi,
    /z\s*\.\s*partialRecord\(z\.enum\(CAPABILITY_KEYS\),\s*z\.boolean\(\)\)/,
    "Zod v4 wajib memakai partialRecord agar update featureConfig parsial tidak ditolak 400"
  );
  assert.match(settingsApi, /skipDependencyClosure:\s*true/);

  const proxy = read("src/proxy.ts");
  assert.match(proxy, /getRequiredCapabilityForRoute/);
  assert.match(proxy, /getTenantCapabilities/);

  const pricing = read("src/app/api/pos/pricing/route.ts");
  assert.match(pricing, /tenantCapabilities\.transactionTax/);

  const sales = read("src/app/api/sales/route.ts");
  assert.match(sales, /!tenantCapabilities\.tableManagement/);
  assert.match(sales, /!tenantCapabilities\.creditSales/);
  assert.match(sales, /!tenantCapabilities\.inventoryTracking/);
  assert.match(sales, /tenantCapabilities\.transactionTax/);

  for (const [rel, cap] of [
    ["src/app/api/pos/shifts/route.ts", "cashierShift"],
    ["src/app/api/inventory/adjustment/route.ts", "inventoryTracking"],
    ["src/app/api/products/[id]/recipe/route.ts", "recipeBom"],
    ["src/app/api/products/[id]/produce/route.ts", "recipeBom"],
    ["src/app/api/outlets/route.ts", "multiOutlet"],
    ["src/app/api/finance/tax-summary/route.ts", "taxReport"],
  ] as const) {
    const src = read(rel);
    assert.match(
      src,
      new RegExp(`requireTenantCapability\\([^,]+,\\s*"${cap}"\\)`),
      `${rel} wajib menjaga kapabilitas ${cap}`
    );
  }
});
