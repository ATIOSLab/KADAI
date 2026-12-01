import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error Node native TypeScript runner requires the explicit extension.
import { ADMIN_MANAGER_ROLES, TENANT_READ_ROLES, hasRequiredRole } from "../src/lib/rbac.ts";
// @ts-expect-error Node native TypeScript runner requires the explicit extension.
import { resolveTenantScope } from "../src/lib/tenant-scope.ts";
import type { AppRole } from "../src/lib/rbac";

/**
 * R-002 / KD-P4 — baca outlet terbuka untuk SEMUA peran tenant terautentikasi
 * (read-only, tetap di-scope storeId tenant), sementara tulis tetap ADMIN/MANAGER.
 *
 * Uji ini BERPERILAKU: memakai predikat otorisasi nyata (`hasRequiredRole` +
 * `TENANT_READ_ROLES`) dan resolver scope nyata (`resolveTenantScope`) untuk
 * mereproduksi keputusan handler GET /api/outlets per peran — bukan mengurai
 * bentuk sumber. Penjaga struktural kecil di akhir mengunci bahwa route benar
 * memakai gerbang baca ini (dan tulis tetap gerbang lama).
 */

const ALL_ROLES: AppRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "CASHIER",
  "KITCHEN",
  "INVENTORY",
  "ACCOUNTANT",
];

// Peran tenant (semua kecuali operator platform SUPER_ADMIN).
const TENANT_ROLES: AppRole[] = ["ADMIN", "MANAGER", "CASHIER", "KITCHEN", "INVENTORY", "ACCOUNTANT"];

test("TENANT_READ_ROLES = peran tenant, TANPA SUPER_ADMIN (KD-P4)", () => {
  assert.deepEqual([...TENANT_READ_ROLES], [...TENANT_ROLES]);
  assert.equal((TENANT_READ_ROLES as readonly string[]).includes("SUPER_ADMIN"), false);
});

test("gerbang baca outlet: peran tenant boleh, SUPER_ADMIN & tanpa sesi ditolak", () => {
  for (const role of TENANT_ROLES) {
    assert.equal(
      hasRequiredRole(role, TENANT_READ_ROLES),
      true,
      `${role} harus boleh MEMBACA outlet (KDS/laporan/keuangan butuh filter cabang)`
    );
  }
  assert.equal(hasRequiredRole("SUPER_ADMIN", TENANT_READ_ROLES), false, "SUPER_ADMIN bukan peran tenant");
  assert.equal(hasRequiredRole(null, TENANT_READ_ROLES), false);
  assert.equal(hasRequiredRole(undefined, TENANT_READ_ROLES), false);
});

test("gerbang tulis outlet tetap ADMIN/MANAGER saja", () => {
  for (const role of ALL_ROLES) {
    const bolehTulis = hasRequiredRole(role, ADMIN_MANAGER_ROLES);
    assert.equal(bolehTulis, role === "ADMIN" || role === "MANAGER", `${role} menulis outlet`);
  }
});

/**
 * Model perilaku handler GET /api/outlets, dirangkai dari predikat & resolver NYATA:
 *   1. tanpa sesi              → 401
 *   2. peran bukan pembaca outlet → 403 (gerbang baca)
 *   3. scope tenant gagal      → status dari scope (SUPER_ADMIN / tanpa store)
 *   4. selain itu              → 200 (daftar outlet milik storeId tenant)
 */
async function statusBacaOutlet(
  user: { id: string; role: AppRole; storeId?: string | null } | null
): Promise<number> {
  if (!user) return 401;
  if (!hasRequiredRole(user.role, TENANT_READ_ROLES)) return 403;
  const scope = await resolveTenantScope(user);
  return scope.ok ? 200 : scope.status;
}

test("status GET /api/outlets per peran (model perilaku dari predikat nyata)", async () => {
  const storeId = "store-uji-tenant-1";
  const matrix: [AppRole | null, number][] = [
    [null, 401], // anon
    ["ADMIN", 200],
    ["MANAGER", 200],
    ["CASHIER", 200],
    ["KITCHEN", 200],
    ["INVENTORY", 200],
    ["ACCOUNTANT", 200],
    ["SUPER_ADMIN", 403], // tanpa konteks tenant
  ];
  for (const [role, expected] of matrix) {
    const user = role === null ? null : { id: `u-${role}`, role, storeId };
    assert.equal(await statusBacaOutlet(user), expected, `role=${role}`);
  }
});

// ── Penjaga struktural: route memakai gerbang baca baru, tulis tetap lama ─────

test("route outlets: GET pakai TENANT_READ_ROLES, POST/PUT/DELETE tetap ADMIN/MANAGER", () => {
  const src = readFileSync(new URL("../src/app/api/outlets/route.ts", import.meta.url), "utf8");
  assert.match(
    src,
    /hasRequiredRole\(sessionUser\.role, TENANT_READ_ROLES\)/,
    "GET /api/outlets harus memakai gerbang baca TENANT_READ_ROLES"
  );
  const writeGates = src.match(/hasRequiredRole\(sessionUser\.role, ADMIN_MANAGER_ROLES\)/g) ?? [];
  assert.equal(writeGates.length, 3, "POST/PUT/DELETE tetap digerbangi ADMIN/MANAGER");
  // Hasil tetap di-scope ke tenant pemanggil.
  assert.match(src, /resolveTenantScope\(sessionUser\)/);
  assert.match(src, /where: \{ storeId: scope\.storeId \}/);
});
