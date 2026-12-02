import type { BusinessTypeKey } from "@/lib/business-catalog";
import type { PlanLimits } from "@/lib/plan-limits";

/**
 * ARSITEKTUR BERBASIS KAPABILITAS (CAPABILITY-BASED ARCHITECTURE) — KADAI
 *
 * Memisahkan secara tegas 5 lapisan kontrol fitur SaaS:
 *  1. BusinessType  -> menyediakan preset awal yang masuk akal (bukan aturan kaku).
 *  2. Subscription  -> menentukan batas hak fitur (entitlement ceiling).
 *  3. Tenant Config -> pilihan pemilik toko mengaktifkan/menonaktifkan fitur (Store.featureConfig).
 *  4. Role (RBAC)   -> menentukan siapa yang boleh mengakses (rbac.ts).
 *  5. Outlet Scope  -> menentukan lokasi cabang data yang dapat diakses.
 *
 * Prinsip inti: "Simple by default, advanced when needed."
 */

export const CAPABILITY_KEYS = [
  "inventoryTracking",
  "batchExpiry",
  "recipeBom",
  "kitchenDisplay",
  "tableManagement",
  "cateringBooking",
  "laundryWorkOrder",
  "cashierShift",
  "customerLoyalty",
  "creditSales",
  "multiOutlet",
  "stockTransfer",
  "transactionTax",
  "taxReport",
] as const;

export type CapabilityKey = (typeof CAPABILITY_KEYS)[number];

export type CapabilityMap = Record<CapabilityKey, boolean>;
export type FeatureConfigOverrides = Partial<Record<CapabilityKey, boolean>>;

export interface CapabilityDefinition {
  key: CapabilityKey;
  label: string;
  description: string;
  group: "operasional" | "produk_stok" | "pelanggan_keuangan";
  /** Jika terkait hak paket tertentu di PlanLimits */
  planFlag?: "kds" | "transferStock";
  /** Jika true, dapat diubah langsung oleh Owner di Pengaturan -> Fitur Usaha */
  configurableByOwner: boolean;
}

export const CAPABILITY_DEFINITIONS: readonly CapabilityDefinition[] = [
  {
    key: "inventoryTracking",
    label: "Pelacakan Stok Barang",
    description: "Catat jumlah stok masuk, keluar, restock, dan peringatan stok menipis.",
    group: "produk_stok",
    configurableByOwner: true,
  },
  {
    key: "batchExpiry",
    label: "Pelacakan Batch & Kedaluwarsa",
    description: "Catat nomor batch dan tanggal kedaluwarsa (FEFO/FIFO) — ideal untuk apotek, bahan pangan, dan ritel ber-expired.",
    group: "produk_stok",
    configurableByOwner: true,
  },
  {
    key: "recipeBom",
    label: "Resep & Bahan Baku (BOM)",
    description: "Hubungkan produk menu dengan komposisi bahan baku serta produksi batch.",
    group: "produk_stok",
    configurableByOwner: true,
  },
  {
    key: "kitchenDisplay",
    label: "Layar Dapur (KDS)",
    description: "Antrean pesanan dapur & bar real-time untuk usaha dengan proses persiapan pesanan.",
    group: "operasional",
    planFlag: "kds",
    configurableByOwner: true,
  },
  {
    key: "tableManagement",
    label: "Manajemen Meja & QR Menu",
    description: "Kelola nomor meja dine-in dan tautan QR katalog untuk restoran/kafe.",
    group: "operasional",
    configurableByOwner: true,
  },
  {
    key: "cashierShift",
    label: "Shift Kasir & Rekonsiliasi Laci",
    description: "Buka/tutup shift kasir, hitung kas fisik, selisih laci, dan cetak Z-Report.",
    group: "operasional",
    configurableByOwner: true,
  },
  {
    key: "customerLoyalty",
    label: "Program Loyalitas & Poin Member",
    description: "Aktifkan poin belanja dan level keanggotaan pelanggan (opsional — matikan jika hanya butuh daftar pelanggan biasa).",
    group: "pelanggan_keuangan",
    configurableByOwner: true,
  },
  {
    key: "creditSales",
    label: "Penjualan Tempo / Piutang",
    description: "Izinkan transaksi metode Tempo/piutang untuk pelanggan terdaftar.",
    group: "pelanggan_keuangan",
    configurableByOwner: true,
  },
  {
    key: "multiOutlet",
    label: "Multi-Cabang",
    description: "Kelola lebih dari satu lokasi gerai/gudang dalam satu akun bisnis.",
    group: "operasional",
    configurableByOwner: true,
  },
  {
    key: "stockTransfer",
    label: "Transfer Stok Antar Cabang",
    description: "Kirim dan terima perpindahan stok antar cabang atau dari gudang pusat.",
    group: "produk_stok",
    planFlag: "transferStock",
    configurableByOwner: true,
  },
  {
    key: "transactionTax",
    label: "Pajak Transaksi & Biaya Layanan",
    description: "Pungut pajak transaksi (PBJT / PPN) atau service charge di kasir sesuai ketentuan usaha Anda.",
    group: "pelanggan_keuangan",
    configurableByOwner: true,
  },
  {
    key: "taxReport",
    label: "Rekap Pajak & Estimasi PPh",
    description: "Tampilkan halaman rekap pajak transaksi bulanan dan estimasi indikatif PPh UMKM di menu Keuangan.",
    group: "pelanggan_keuangan",
    configurableByOwner: true,
  },
  {
    key: "cateringBooking",
    label: "Booking Katering & DP",
    description: "Jadwal acara, pencatatan uang muka (DP), dan cicilan pelunasan katering.",
    group: "operasional",
    configurableByOwner: false,
  },
  {
    key: "laundryWorkOrder",
    label: "Order Pengerjaan Laundry",
    description: "Pelacakan tahap cuci, pengering, setrika, rak siap ambil, dan halaman lacak pelanggan.",
    group: "operasional",
    configurableByOwner: false,
  },
];

/**
 * Graf dependensi antarfitur (Single Source of Truth).
 * Setiap kapabilitas di key membutuhkan seluruh kapabilitas prasyarat di array-nya.
 */
export const CAPABILITY_DEPENDENCIES: Partial<Record<CapabilityKey, readonly CapabilityKey[]>> = {
  batchExpiry: ["inventoryTracking"],
  recipeBom: ["inventoryTracking"],
  stockTransfer: ["inventoryTracking", "multiOutlet"],
};

export function getCapabilityLabel(key: CapabilityKey): string {
  return CAPABILITY_DEFINITIONS.find((d) => d.key === key)?.label ?? key;
}

export function getCapabilityPrerequisites(key: CapabilityKey): readonly CapabilityKey[] {
  return CAPABILITY_DEPENDENCIES[key] ?? [];
}

export function getCapabilityDependents(key: CapabilityKey): CapabilityKey[] {
  return CAPABILITY_KEYS.filter((candidate) =>
    (CAPABILITY_DEPENDENCIES[candidate] ?? []).includes(key)
  );
}

export interface DependencyConflict {
  capability: CapabilityKey;
  missing: CapabilityKey[];
  message: string;
}

export function validateCapabilityDependencies(
  map: CapabilityMap
): { valid: true } | { valid: false; conflicts: DependencyConflict[] } {
  const conflicts: DependencyConflict[] = [];

  for (const key of CAPABILITY_KEYS) {
    if (!map[key]) continue;
    const prereqs = getCapabilityPrerequisites(key);
    const missing = prereqs.filter((p) => !map[p]);
    if (missing.length > 0) {
      const capLabel = getCapabilityLabel(key);
      const missingLabels = missing.map(getCapabilityLabel).join(" dan ");
      conflicts.push({
        capability: key,
        missing,
        message: `Fitur "${capLabel}" membutuhkan fitur ${missingLabels} tetap aktif.`,
      });
    }
  }

  if (conflicts.length > 0) {
    return { valid: false, conflicts };
  }
  return { valid: true };
}

/**
 * Hitung dampak toggle kapabilitas beserta seluruh prasyarat atau fitur turunannya.
 * UI menggunakan daftar `autoEnabled` / `autoDisabled` ini untuk meminta konfirmasi
 * eksplisit pengguna sebelum menerapkan perubahan — tidak ada aktivasi/penonaktifan diam-diam.
 */
export function applyCapabilityToggleWithDependencies(
  current: CapabilityMap,
  key: CapabilityKey,
  nextValue: boolean
): {
  next: CapabilityMap;
  autoEnabled: CapabilityKey[];
  autoDisabled: CapabilityKey[];
} {
  const next: CapabilityMap = { ...current, [key]: nextValue };
  const autoEnabled: CapabilityKey[] = [];
  const autoDisabled: CapabilityKey[] = [];

  if (nextValue) {
    const queue: CapabilityKey[] = [...getCapabilityPrerequisites(key)];
    while (queue.length > 0) {
      const req = queue.shift()!;
      if (!next[req]) {
        next[req] = true;
        autoEnabled.push(req);
        for (const parentReq of getCapabilityPrerequisites(req)) {
          if (!next[parentReq]) queue.push(parentReq);
        }
      }
    }
  } else {
    const queue: CapabilityKey[] = [...getCapabilityDependents(key)];
    while (queue.length > 0) {
      const dep = queue.shift()!;
      if (next[dep]) {
        next[dep] = false;
        autoDisabled.push(dep);
        for (const childDep of getCapabilityDependents(dep)) {
          if (next[childDep]) queue.push(childDep);
        }
      }
    }
  }

  return { next, autoEnabled, autoDisabled };
}

const BASE_DEFAULTS: CapabilityMap = {
  inventoryTracking: true,
  batchExpiry: false,
  recipeBom: false,
  kitchenDisplay: false,
  tableManagement: false,
  cateringBooking: false,
  laundryWorkOrder: false,
  cashierShift: true,
  customerLoyalty: false, // Opt-in: tidak memaksakan tier BRONZE-PLATINUM ke semua UMKM
  creditSales: true,
  multiOutlet: false,
  stockTransfer: false,
  transactionTax: false, // Opt-in: pajak transaksi tidak aktif otomatis sebelum dikonfirmasi pemilik
  taxReport: false,
};

export const BUSINESS_TYPE_CAPABILITY_PRESETS: Record<BusinessTypeKey, CapabilityMap> = {
  FNB_WARUNG: {
    ...BASE_DEFAULTS,
    inventoryTracking: true,
    batchExpiry: false,
    recipeBom: false,
    kitchenDisplay: false, // Warung sederhana fokus POS cepat; KDS bisa diaktifkan kapan saja
    tableManagement: false,
    cashierShift: false, // Owner-operated warung tidak dipaksa buka/tutup shift
  },
  RETAIL: {
    ...BASE_DEFAULTS,
    inventoryTracking: true,
    batchExpiry: false,
    recipeBom: false,
    cashierShift: true,
  },
  FNB_CAFE: {
    ...BASE_DEFAULTS,
    inventoryTracking: true,
    recipeBom: true,
    kitchenDisplay: true,
    tableManagement: true,
    cashierShift: true,
  },
  FNB_RESTAURANT: {
    ...BASE_DEFAULTS,
    inventoryTracking: true,
    recipeBom: true,
    kitchenDisplay: true,
    tableManagement: true,
    cashierShift: true,
  },
  CATERING: {
    ...BASE_DEFAULTS,
    inventoryTracking: true,
    recipeBom: true,
    kitchenDisplay: true,
    cateringBooking: true,
    cashierShift: true,
  },
  SERVICE: {
    ...BASE_DEFAULTS,
    inventoryTracking: false, // Jasa tidak wajib stok fisik
    batchExpiry: false,
    recipeBom: false,
    cashierShift: false,
  },
  LAUNDRY: {
    ...BASE_DEFAULTS,
    inventoryTracking: false, // Layanan kiloan/satuan tidak memotong stok fisik
    laundryWorkOrder: true,
    cashierShift: true,
  },
  BUILDING_SUPPLY: {
    ...BASE_DEFAULTS,
    inventoryTracking: true,
    batchExpiry: false,
    multiOutlet: true,
    stockTransfer: true,
    creditSales: true,
    cashierShift: true,
  },
  PHARMACY: {
    ...BASE_DEFAULTS,
    inventoryTracking: true,
    batchExpiry: true, // Apotek wajib FEFO & kedaluwarsa
    recipeBom: false,
    cashierShift: true,
  },
};

export function parseFeatureConfig(raw: unknown): FeatureConfigOverrides {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const result: FeatureConfigOverrides = {};
  const obj = raw as Record<string, unknown>;
  for (const key of CAPABILITY_KEYS) {
    if (typeof obj[key] === "boolean") {
      result[key] = obj[key];
    }
  }
  return result;
}

export function isCapabilityLockedByPlan(
  key: CapabilityKey,
  planLimits?: PlanLimits | null,
  activeOutletCount = 0
): boolean {
  if (!planLimits) return false;
  if (key === "kitchenDisplay" && planLimits.kds === false) return true;
  if (key === "stockTransfer" && planLimits.transferStock === false) return true;
  if (
    (key === "multiOutlet" || key === "stockTransfer") &&
    typeof planLimits.maxOutlets === "number" &&
    planLimits.maxOutlets <= 1 &&
    activeOutletCount <= 1
  ) {
    return true;
  }
  return false;
}

/**
 * Resolusi kapabilitas efektif untuk satu tenant dengan menggabungkan:
 *  1. Preset jenis usaha (default awal)
 *  2. Kondisi operasional aktual (mis. sudah punya >1 outlet atau pajak aktif >0%)
 *  3. Override konfigurasi tenant (`Store.featureConfig`)
 *  4. Batas entitlement paket langganan (`PlanLimits`) sebagai ceiling keras
 *  5. Penutupan graf dependensi setelah batas paket diterapkan
 */
export function resolveStoreCapabilities(input: {
  businessType?: string | null;
  featureConfig?: unknown;
  planLimits?: PlanLimits | null;
  activeOutletCount?: number;
  hasActiveTax?: boolean;
  skipDependencyClosure?: boolean;
}): CapabilityMap {
  const bt = input.businessType as BusinessTypeKey | undefined;
  const preset =
    bt && bt in BUSINESS_TYPE_CAPABILITY_PRESETS
      ? BUSINESS_TYPE_CAPABILITY_PRESETS[bt]
      : BASE_DEFAULTS;

  const overrides = parseFeatureConfig(input.featureConfig);
  const resolved: CapabilityMap = { ...preset };

  // Otomatis aktifkan kapabilitas yang sudah benar-benar dipakai tenant lama
  // (backwards-compatible: tidak menyembunyikan data operasional yang sudah ada)
  if ((input.activeOutletCount ?? 0) > 1) {
    resolved.multiOutlet = true;
    resolved.stockTransfer = true;
  }
  if (input.hasActiveTax) {
    resolved.transactionTax = true;
    resolved.taxReport = true;
  }

  // Terapkan pilihan eksplisit pemilik toko
  for (const key of CAPABILITY_KEYS) {
    if (typeof overrides[key] === "boolean") {
      resolved[key] = overrides[key]!;
    }
  }

  // Batas paket (Subscription Entitlement) adalah ceiling keras — tidak bisa dibypass toggle tenant
  const limits = input.planLimits;
  if (limits) {
    if (limits.kds === false) {
      resolved.kitchenDisplay = false;
    }
    if (limits.transferStock === false) {
      resolved.stockTransfer = false;
    }
    if (typeof limits.maxOutlets === "number" && limits.maxOutlets <= 1) {
      if ((input.activeOutletCount ?? 0) <= 1) {
        resolved.multiOutlet = false;
        resolved.stockTransfer = false;
      }
    }
  }

  // Penutupan dependensi keras agar resolver tidak pernah mengembalikan kombinasi mustahil
  // (kecuali pemanggil secara eksplisit meminta melewati penutupan untuk validasi input).
  if (!input.skipDependencyClosure) {
    if (!resolved.inventoryTracking) {
      resolved.batchExpiry = false;
      resolved.recipeBom = false;
      resolved.stockTransfer = false;
    }
    if (!resolved.multiOutlet) {
      resolved.stockTransfer = false;
    }
  }

  return resolved;
}

const matchesBase = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/**
 * Aturan pemetaan rute dashboard/API -> kapabilitas yang memayunginya (jika ada).
 * Hanya fitur opsional/lanjutan yang dipetakan di sini; Core POS (/dashboard, /pos,
 * /products, /sales, /reports, /finance, /customers, /settings) selalu tersedia sesuai RBAC.
 */
export function getRequiredCapabilityForRoute(pathname: string): CapabilityKey | null {
  if (matchesBase(pathname, "/kds") || matchesBase(pathname, "/api/kds")) {
    return "kitchenDisplay";
  }
  if (matchesBase(pathname, "/tables") || matchesBase(pathname, "/api/tables")) {
    return "tableManagement";
  }
  if (
    matchesBase(pathname, "/inventory/transfers") ||
    matchesBase(pathname, "/api/inventory/transfers")
  ) {
    return "stockTransfer";
  }
  if (matchesBase(pathname, "/inventory")) {
    return "inventoryTracking";
  }
  if (matchesBase(pathname, "/shifts")) {
    return "cashierShift";
  }
  if (matchesBase(pathname, "/outlets")) {
    return "multiOutlet";
  }
  if (matchesBase(pathname, "/finance/tax") || matchesBase(pathname, "/api/finance/tax-summary")) {
    return "taxReport";
  }
  if (
    matchesBase(pathname, "/catering") ||
    /^\/api\/sales\/[^/]+\/catering-(payment|status)(\/|$)/.test(pathname)
  ) {
    return "cateringBooking";
  }
  if (matchesBase(pathname, "/laundry") || matchesBase(pathname, "/api/laundry/jobs")) {
    return "laundryWorkOrder";
  }
  return null;
}
