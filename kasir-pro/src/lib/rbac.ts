

export const APP_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "CASHIER",
  "KITCHEN",
  "INVENTORY",
  "ACCOUNTANT",
] as const;

export type AppRole = (typeof APP_ROLES)[number];

// Operator platform KADAI — satu-satunya role dengan akses /platform/*
// SUPER_ADMIN berdiri DI ATAS tenant: mengelola akun OWNER (role ADMIN),
// bukan mengoperasikan POS/kasir/stok tenant.
export const PLATFORM_ROLES = ["SUPER_ADMIN"] as const;
export const SUPER_ADMIN_ROLES = PLATFORM_ROLES;

// Gerbang TENANT — SUPER_ADMIN SENGAJA TIDAK TERMASUK:
// superadmin tidak mengurusi operasional tenant; itu tugas ADMIN (owner) ke bawah.
export const ADMIN_ONLY_ROLES = ["ADMIN"] as const;
export const ADMIN_MANAGER_ROLES = ["ADMIN", "MANAGER"] as const;
export const ADMIN_CASHIER_ROLES = ["ADMIN", "MANAGER", "CASHIER"] as const;
export const POS_ROLES = ["ADMIN", "MANAGER", "CASHIER"] as const;
export const KDS_ROLES = ["ADMIN", "MANAGER", "KITCHEN"] as const;
export const INVENTORY_ROLES = ["ADMIN", "MANAGER", "INVENTORY"] as const;
export const FINANCE_ROLES = ["ADMIN", "MANAGER", "ACCOUNTANT"] as const;
export const ALL_AUTHENTICATED_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "CASHIER",
  "KITCHEN",
  "INVENTORY",
  "ACCOUNTANT",
] as const;

// Baca OUTLET (read-only) = semua peran tenant terautentikasi (KD-P4 / R-002).
// SUPER_ADMIN SENGAJA TIDAK TERMASUK: ia operator platform di atas tenant,
// urusannya lewat modul /api/platform/*. Menulis outlet tetap ADMIN_MANAGER_ROLES.
// Scope tenant tetap ditegakkan resolveTenantScope di handler.
export const TENANT_READ_ROLES = [
  "ADMIN",
  "MANAGER",
  "CASHIER",
  "KITCHEN",
  "INVENTORY",
  "ACCOUNTANT",
] as const;

type RouteAccessRule = {
  path: string;
  roles: readonly AppRole[];
};

const dashboardRouteRules: RouteAccessRule[] = [
  { path: "/profile", roles: ALL_AUTHENTICATED_ROLES },
  { path: "/settings", roles: ADMIN_ONLY_ROLES },
  { path: "/demo-requests", roles: SUPER_ADMIN_ROLES },
  { path: "/referrals", roles: SUPER_ADMIN_ROLES },
  // Platform KADAI (khusus SUPER_ADMIN)
  { path: "/platform", roles: SUPER_ADMIN_ROLES },
  { path: "/platform/plans", roles: SUPER_ADMIN_ROLES },
  { path: "/platform/bot", roles: SUPER_ADMIN_ROLES },
  { path: "/platform/owners", roles: SUPER_ADMIN_ROLES },
  { path: "/platform/subscriptions", roles: SUPER_ADMIN_ROLES },
  { path: "/finance/tax", roles: FINANCE_ROLES },
  { path: "/finance", roles: FINANCE_ROLES },
  { path: "/reports", roles: FINANCE_ROLES },
  { path: "/activity-log", roles: ADMIN_MANAGER_ROLES },
  { path: "/dashboard", roles: ADMIN_MANAGER_ROLES },
  { path: "/products", roles: ["ADMIN", "MANAGER", "INVENTORY"] },
  { path: "/suppliers", roles: INVENTORY_ROLES },
  { path: "/customers", roles: ADMIN_CASHIER_ROLES },
  { path: "/outlets", roles: ADMIN_MANAGER_ROLES },
  { path: "/inventory/restock", roles: INVENTORY_ROLES },
  { path: "/inventory/adjustments", roles: INVENTORY_ROLES },
  { path: "/inventory/transfers", roles: INVENTORY_ROLES },
  { path: "/inventory", roles: INVENTORY_ROLES },
  { path: "/sales", roles: ["ADMIN", "MANAGER", "CASHIER", "ACCOUNTANT"] },
  { path: "/shifts", roles: ["ADMIN", "MANAGER", "CASHIER"] },
  { path: "/pos", roles: POS_ROLES },
  { path: "/tables", roles: ADMIN_MANAGER_ROLES },
  { path: "/kds", roles: KDS_ROLES },
  // Modul laundry: kasir mengantar-terima order, manajer/ADMIN mengawasi.
  { path: "/laundry", roles: ADMIN_CASHIER_ROLES },
  // Modul booking catering: kasir mencatat DP & tahap, manajer/ADMIN mengawasi.
  { path: "/catering", roles: ADMIN_CASHIER_ROLES },
  // Satuan (unit) adalah master data inventori.
  { path: "/units", roles: INVENTORY_ROLES },
];

export type SessionPayload = {
  id: string;
  name: string;
  email: string;
  role: AppRole;
};

export function isAppRole(value: string): value is AppRole {
  return (APP_ROLES as readonly string[]).includes(value);
}

export function hasRequiredRole(
  role: string | null | undefined,
  allowedRoles: readonly AppRole[]
) {
  return !!role && allowedRoles.includes(role as AppRole);
}

export function getDefaultPathForRole(role: string | null | undefined) {
  switch (role) {
    case "SUPER_ADMIN":
      return "/platform";
    case "CASHIER":
      return "/pos";
    case "KITCHEN":
      return "/kds";
    case "INVENTORY":
      return "/inventory";
    case "ACCOUNTANT":
      return "/finance";
    default:
      return "/dashboard";
  }
}

export function getAllowedRolesForPath(pathname: string) {
  const matchedRule = [...dashboardRouteRules]
    .sort((left, right) => right.path.length - left.path.length)
    .find((rule) =>
      pathname === rule.path || pathname.startsWith(`${rule.path}/`)
    );

  return matchedRule?.roles ?? null;
}

export function canAccessPath(pathname: string, role: string | null | undefined) {
  const allowedRoles = getAllowedRolesForPath(pathname);

  if (!allowedRoles) {
    // Fail-closed: path dashboard tanpa aturan eksplisit TIDAK boleh diakses.
    // (Sebelumnya fail-open sehingga halaman baru otomatis terbuka untuk semua role.)
    return false;
  }

  return hasRequiredRole(role, allowedRoles);
}

