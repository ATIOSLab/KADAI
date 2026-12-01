import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  APP_ROLES,
  PLATFORM_ROLES,
  SUPER_ADMIN_ROLES,
  ADMIN_ONLY_ROLES,
  hasRequiredRole,
  canAccessPath,
  getDefaultPathForRole,
  isAppRole,
} from "../src/lib/rbac";
import { createUserSchema, updateUserSchema } from "../src/lib/validators/user";
import {
  ownerCreateSchema,
  ownerUpdateSchema,
  subscriptionUpdateSchema,
} from "../src/lib/validators/platform";

// ═══════════════════════════════════════════════════════════════
// RBAC — Role SUPER_ADMIN (operator platform)
// ═══════════════════════════════════════════════════════════════

test("APP_ROLES memuat 7 role termasuk SUPER_ADMIN", () => {
  assert.equal(APP_ROLES.length, 7);
  assert.ok(APP_ROLES.includes("SUPER_ADMIN"));
  assert.ok(isAppRole("SUPER_ADMIN"));
  assert.equal(isAppRole("ROOT"), false);
});

test("SUPER_ADMIN satu-satunya role yang lolos gerbang platform, dan TIDAK mewarisi gerbang tenant", () => {
  assert.equal(hasRequiredRole("SUPER_ADMIN", SUPER_ADMIN_ROLES), true);
  assert.equal(hasRequiredRole("ADMIN", SUPER_ADMIN_ROLES), false);
  assert.equal(hasRequiredRole("MANAGER", SUPER_ADMIN_ROLES), false);

  // Model peran: SUPER_ADMIN berdiri DI ATAS tenant — fokus kelola owner,
  // tidak mengoperasikan POS/kasir/stok. Gerbang tenant eksklusif ADMIN ke bawah.
  assert.equal(hasRequiredRole("SUPER_ADMIN", ADMIN_ONLY_ROLES), false);
  assert.equal(hasRequiredRole("ADMIN", ADMIN_ONLY_ROLES), true);
  assert.equal(hasRequiredRole("CASHIER", ADMIN_ONLY_ROLES), false);
  assert.equal(hasRequiredRole(null, ADMIN_ONLY_ROLES), false);
});

test("route guard /platform/* hanya untuk SUPER_ADMIN, fitur demo/referral juga SUPER_ADMIN, gerbang tenant tertutup untuk SUPER_ADMIN", () => {
  for (const path of ["/platform", "/platform/owners", "/platform/subscriptions"]) {
    assert.equal(canAccessPath(path, "SUPER_ADMIN"), true, `SUPER_ADMIN harus akses ${path}`);
    assert.equal(canAccessPath(path, "ADMIN"), false, `ADMIN tidak boleh akses ${path}`);
    assert.equal(canAccessPath(path, "CASHIER"), false, `CASHIER tidak boleh akses ${path}`);
  }

  // Fitur platform: referral/demo → SUPER_ADMIN (bukan owner)
  assert.equal(canAccessPath("/demo-requests", "SUPER_ADMIN"), true);
  assert.equal(canAccessPath("/demo-requests", "ADMIN"), false);
  assert.equal(canAccessPath("/referrals", "SUPER_ADMIN"), true);
  assert.equal(canAccessPath("/referrals", "ADMIN"), false);

  // Owner tetap mengelola staf tenant-nya sendiri; SUPER_ADMIN TIDAK lagi
  // mengurusi pengaturan tenant (urusan ADMIN/owner).
  assert.equal(canAccessPath("/settings", "ADMIN"), true);
  assert.equal(canAccessPath("/settings", "SUPER_ADMIN"), false);
  assert.equal(canAccessPath("/settings", "CASHIER"), false);

  // Rute operasional tenant: dashboard/pos/finance tertutup untuk SUPER_ADMIN
  for (const path of ["/dashboard", "/pos", "/finance", "/inventory", "/products", "/sales", "/activity-log"]) {
    assert.equal(canAccessPath(path, "SUPER_ADMIN"), false, `SUPER_ADMIN tidak boleh akses ${path}`);
    assert.equal(canAccessPath(path, "ADMIN"), true, `ADMIN harus akses ${path}`);
  }
});

test("default landing page SUPER_ADMIN adalah /platform", () => {
  assert.equal(getDefaultPathForRole("SUPER_ADMIN"), "/platform");
  assert.equal(getDefaultPathForRole("CASHIER"), "/pos");
});

// ═══════════════════════════════════════════════════════════════
// Anti-eskalasi privilege — validator level
// ═══════════════════════════════════════════════════════════════

test("createUserSchema/updateUserSchema tenant menolak role SUPER_ADMIN", () => {
  const create = createUserSchema.safeParse({
    name: "Staff",
    email: "staff@kadai.test",
    password: "rahasia123",
    role: "SUPER_ADMIN",
  });
  assert.equal(create.success, false);

  const update = updateUserSchema.safeParse({ role: "SUPER_ADMIN" });
  assert.equal(update.success, false);

  // Role tenant yang sah tetap diterima
  assert.equal(updateUserSchema.safeParse({ role: "MANAGER" }).success, true);
});

test("ownerCreateSchema wajib email valid + password min 6, dan mendukung onboarding tenant baru", () => {
  const invalidEmail = ownerCreateSchema.safeParse({
    name: "Owner",
    email: "bukan-email",
    password: "rahasia123",
    newStore: { name: "Toko A" },
  });
  assert.equal(invalidEmail.success, false);

  const shortPassword = ownerCreateSchema.safeParse({
    name: "Owner",
    email: "owner@toko.test",
    password: "123",
  });
  assert.equal(shortPassword.success, false);

  const ok = ownerCreateSchema.safeParse({
    name: "Owner",
    email: "owner@toko.test",
    password: "rahasia123",
    newStore: { name: "Kopi Senja Bandung" },
  });
  assert.equal(ok.success, true);
  if (ok.success) {
    // default tenant baru: FNB_CAFE + PRO_BUSINESS + MONTHLY
    assert.equal(ok.data.newStore?.businessType, "FNB_CAFE");
    assert.equal(ok.data.newStore?.tier, "PRO_BUSINESS");
    assert.equal(ok.data.newStore?.cycle, "MONTHLY");
  }
});

test("ownerUpdateSchema menolak payload kosong", () => {
  assert.equal(ownerUpdateSchema.safeParse({}).success, false);
  assert.equal(ownerUpdateSchema.safeParse({ isActive: false }).success, true);
});

test("subscriptionUpdateSchema memvalidasi aksi kelola langganan", () => {
  // SET_TIER_CYCLE wajib tier
  assert.equal(subscriptionUpdateSchema.safeParse({ action: "SET_TIER_CYCLE" }).success, false);
  assert.equal(
    subscriptionUpdateSchema.safeParse({ action: "SET_TIER_CYCLE", tier: "ENTERPRISE", cycle: "ANNUAL" }).success,
    true
  );

  // SET_STATUS wajib status
  assert.equal(subscriptionUpdateSchema.safeParse({ action: "SET_STATUS" }).success, false);
  assert.equal(subscriptionUpdateSchema.safeParse({ action: "SET_STATUS", status: "PAST_DUE" }).success, true);

  // SET_EXPIRY menerima null (unlimited)
  const expiry = subscriptionUpdateSchema.safeParse({ action: "SET_EXPIRY", expiresAt: null });
  assert.equal(expiry.success, true);

  // SUSPEND_TENANT default menonaktifkan owner
  const suspend = subscriptionUpdateSchema.safeParse({ action: "SUSPEND_TENANT" });
  assert.equal(suspend.success, true);
  if (suspend.success) assert.equal(suspend.data.suspendOwners, true);

  // Aksi tak dikenal ditolak
  assert.equal(subscriptionUpdateSchema.safeParse({ action: "DROP_TABLE" }).success, false);
});

// ═══════════════════════════════════════════════════════════════
// R-066 — seeder demo global hanya untuk peran platform
// ═══════════════════════════════════════════════════════════════

const seedDemoRoute = readFileSync(
  new URL("../src/app/api/admin/seed-demo/route.ts", import.meta.url),
  "utf8"
);

test("gate peran: SUPER_ADMIN lolos gerbang platform, ADMIN/MANAGER tenant tidak", () => {
  // Predikat gerbang yang dipakai route — peran platform lewat, peran tenant ditolak.
  assert.equal(hasRequiredRole("SUPER_ADMIN", PLATFORM_ROLES), true);
  assert.equal(hasRequiredRole("ADMIN", PLATFORM_ROLES), false);
  assert.equal(hasRequiredRole("MANAGER", PLATFORM_ROLES), false);
  assert.equal(hasRequiredRole("CASHIER", PLATFORM_ROLES), false);
  assert.equal(hasRequiredRole(null, PLATFORM_ROLES), false);
});

test("POST /api/admin/seed-demo memakai helper peran platform dan MENOLAK 403 sebelum seeder (R-066)", () => {
  // Memakai helper peran yang sudah ada di rbac.ts, bukan daftar peran baru di route.
  assert.match(seedDemoRoute, /hasRequiredRole\(sessionUser\.role, PLATFORM_ROLES\)/);
  // Sesi ADMIN tenant (owner) tidak lagi menjadi syarat akses.
  assert.doesNotMatch(seedDemoRoute, /ADMIN_ONLY_ROLES|ADMIN_MANAGER_ROLES|ADMIN_CASHIER_ROLES/);

  // Semua keputusan otorisasi berada SEBELUM pemanggilan seeder.
  const beforeSeeder = seedDemoRoute.slice(0, seedDemoRoute.indexOf("await runDemoSeeding()"));
  assert.ok(beforeSeeder.length > 0, "pemanggilan seeder harus ada di route");
  assert.match(beforeSeeder, /status: 401/); // tanpa sesi/secret
  assert.match(beforeSeeder, /status: 403/); // sesi non-platform
  assert.match(beforeSeeder, /SUPER_ADMIN/); // pesan menunjuk peran yang benar

  // Jalur shared-secret server-to-server tetap dihormati dan fail-closed.
  assert.match(seedDemoRoute, /x-seed-key/i);
  assert.match(seedDemoRoute, /SEED_ADMIN_SECRET/);
});
