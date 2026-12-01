import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  verifyMidtransSignature,
  verifyXenditCallbackToken,
} from "../src/lib/payment/providers";
import { verifySupervisorPin } from "../src/lib/rbac/pin";
import { getBottomTabsForRole } from "../src/components/layout/navigation";

const read = (rel: string) =>
  readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

// --- 1. Behavioral: timingSafeEqual UTF-8 safety on payment webhooks ---------

test("verifyMidtransSignature handles multi-byte UTF-8 without throwing RangeError", () => {
  const prev = process.env.MIDTRANS_SERVER_KEY;
  process.env.MIDTRANS_SERVER_KEY = "secret-key-test";
  try {
    assert.doesNotThrow(() => {
      const ok = verifyMidtransSignature({
        order_id: "INV-2026-0001",
        status_code: "200",
        gross_amount: "249000.00",
        signature_key: "é".repeat(128), // same char length as sha512 hex, 2x byte length
      });
      assert.equal(ok, false);
    });
  } finally {
    if (prev === undefined) delete process.env.MIDTRANS_SERVER_KEY;
    else process.env.MIDTRANS_SERVER_KEY = prev;
  }
});

test("verifyXenditCallbackToken handles multi-byte UTF-8 without throwing RangeError", () => {
  const prev = process.env.XENDIT_CALLBACK_TOKEN;
  process.env.XENDIT_CALLBACK_TOKEN = "tok-abc-xyz";
  try {
    assert.doesNotThrow(() => {
      assert.equal(verifyXenditCallbackToken("tok-🚀-xyz"), false);
      assert.equal(verifyXenditCallbackToken("tok-abc-xyz"), true);
      assert.equal(verifyXenditCallbackToken(""), false);
      assert.equal(verifyXenditCallbackToken(null), false);
    });
  } finally {
    if (prev === undefined) delete process.env.XENDIT_CALLBACK_TOKEN;
    else process.env.XENDIT_CALLBACK_TOKEN = prev;
  }
});

// --- 2. Behavioral: verifySupervisorPin fails closed without storeId ---------

test("verifySupervisorPin fails closed when storeId is missing or blank", async () => {
  const r1 = await verifySupervisorPin("123456", "127.0.0.1", null);
  assert.equal(r1.valid, false);
  const r2 = await verifySupervisorPin("123456", "127.0.0.1", "   ");
  assert.equal(r2.valid, false);
});

// --- 3. Behavioral: Mobile bottom-tab navigation RBAC parity -----------------

test("getBottomTabsForRole maps each role to authorized routes by href", () => {
  const accountantHrefs = getBottomTabsForRole("ACCOUNTANT").map((t) => t.href);
  assert.ok(!accountantHrefs.includes("/shifts"), "ACCOUNTANT must not receive /shifts (403)");
  assert.ok(accountantHrefs.includes("/finance/tax"), "ACCOUNTANT should have /finance/tax");
  assert.ok(accountantHrefs.includes("/reports"), "ACCOUNTANT should have /reports");

  const inventoryHrefs = getBottomTabsForRole("INVENTORY").map((t) => t.href);
  assert.ok(inventoryHrefs.includes("/suppliers"), "INVENTORY should have /suppliers");
  assert.ok(inventoryHrefs.includes("/inventory/transfers"), "INVENTORY should have /inventory/transfers");

  const adminHrefs = getBottomTabsForRole("ADMIN").map((t) => t.href);
  assert.ok(adminHrefs.includes("/reports"), "ADMIN bottom tabs should include /reports");

  assert.deepEqual(getBottomTabsForRole("CASHIER"), []);
  assert.deepEqual(getBottomTabsForRole("KITCHEN"), []);
});

// --- 4. Tenant isolation & Auth/Subscription security contracts --------------

test("proxy enforces method-scoped public demo-requests and blocks inactive subscriptions", () => {
  const proxy = read("src/proxy.ts");
  assert.match(proxy, /methodScopedPublicApis/);
  assert.match(proxy, /path: "\/api\/demo-requests",\s*method: "POST"/);
  assert.match(proxy, /SUBSCRIPTION_INACTIVE/);
  assert.match(proxy, /subscription_inactive/);
});

test("login normalizes email, guards timing oracle, and blocks CANCELLED/EXPIRED subscriptions", () => {
  const login = read("src/app/api/auth/login/route.ts");
  assert.match(login, /\.trim\(\)\.toLowerCase\(\)/);
  assert.match(login, /DUMMY_BCRYPT_HASH/);
  assert.match(login, /CANCELLED[\s\S]*EXPIRED|EXPIRED[\s\S]*CANCELLED/);
});

test("logout revokes session server-side via updatedAt bump", () => {
  const logout = read("src/app/api/auth/logout/route.ts");
  assert.match(logout, /prisma\.user\.update/);
  assert.match(logout, /updatedAt: new Date\(\)/);
});

test("sales checkout validates tableId and customerId against tenant before creating sale", () => {
  const sales = read("src/app/api/sales/route.ts");
  assert.match(sales, /prisma\.restaurantTable\.findFirst/);
  assert.match(sales, /prisma\.customer\.findFirst/);
  const tableCheckAt = sales.indexOf("prisma.restaurantTable.findFirst");
  const customerCheckAt = sales.indexOf("prisma.customer.findFirst");
  const createSaleAt = sales.indexOf("tx.sale.create(");
  assert.ok(tableCheckAt > 0 && createSaleAt > tableCheckAt);
  assert.ok(customerCheckAt > 0 && createSaleAt > customerCheckAt);
});

test("batches API enforces supplierId tenant check, INVENTORY_ROLES, and cost redaction", () => {
  const batches = read("src/app/api/batches/route.ts");
  assert.match(batches, /prisma\.supplier\.findFirst/);
  assert.match(batches, /hasRequiredRole\(sessionUser\.role, INVENTORY_ROLES\)/);
  assert.match(batches, /redactCosts/);
});

test("platform tenant suspension runs in transaction and deactivates all non-demo tenant users", () => {
  const subRoute = read("src/app/api/platform/subscriptions/[storeId]/route.ts");
  assert.match(subRoute, /SUSPEND_TENANT/);
  assert.match(subRoute, /prisma\.\$transaction/);
  const suspendIdx = subRoute.indexOf("SUSPEND_TENANT");
  const suspendBlock = subRoute.slice(suspendIdx, suspendIdx + 1200);
  assert.doesNotMatch(suspendBlock, /role:\s*"ADMIN"/, "Must deactivate ALL non-demo users, not only ADMIN");
});

test("tables and customers PUT restrict privileged fields from CASHIER", () => {
  const tables = read("src/app/api/tables/route.ts");
  assert.match(tables, /const isManager = hasRequiredRole\(sessionUser\.role, ADMIN_MANAGER_ROLES\)/);
  const customers = read("src/app/api/customers/route.ts");
  assert.match(customers, /ADMIN_MANAGER_ROLES/);
});

test("seed-demo revalidates cookie session against database", () => {
  const seedDemo = read("src/app/api/admin/seed-demo/route.ts");
  assert.match(seedDemo, /prisma\.user\.findUnique/);
  assert.match(seedDemo, /version/);
});

test("shifts Z-Report print escapes HTML to prevent Stored XSS", () => {
  const shiftsPage = read("src/app/(dashboard)/shifts/page.tsx");
  assert.match(shiftsPage, /function escapeHtml/);
  assert.match(shiftsPage, /escapeHtml\(label\)/);
  assert.match(shiftsPage, /escapeHtml\(value\)/);
});

test("Dockerfile excludes e2e scripts and configures /api/health HEALTHCHECK", () => {
  const dockerfile = read("Dockerfile");
  assert.doesNotMatch(dockerfile, /COPY --from=builder \/app\/scripts \.\/scripts/);
  assert.match(dockerfile, /COPY --from=builder \/app\/scripts\/create-superadmin\.js/);
  assert.match(dockerfile, /HEALTHCHECK[\s\S]*\/api\/health/);
});

test("mint-produksi.sh contains no hardcoded production host IP or container name", () => {
  const script = read("scripts/e2e/mint-produksi.sh");
  assert.doesNotMatch(script, /148\.230\.98\.12/);
  assert.doesNotMatch(script, /rezdevops/);
  assert.match(script, /KADAI_SSH_HOST:\?/);
  assert.match(script, /umask 077/);
});
