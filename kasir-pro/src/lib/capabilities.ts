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

/**
 * Resolusi kapabilitas efektif untuk satu tenant dengan menggabungkan:
 *  1. Preset jenis usaha (default awal)
 *  2. Override konfigurasi tenant (`Store.featureConfig`)
 *  3. Kondisi operasional aktual (mis. sudah punya >1 outlet atau pajak aktif >0%)
 *  4. Batas entitlement paket langganan (`PlanLimits`) sebagai ceiling keras
 */
export function resolveStoreCapabilities(input: {
  businessType?: string | null;
  featureConfig?: unknown;
  planLimits?: PlanLimits | null;
  activeOutletCount?: number;
  hasActiveTax?: boolean;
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
      // Tetap biarkan melihat data lama jika sudah >1 outlet, namun transfer/multi-cabang baru dibatasi paket
      if ((input.activeOutletCount ?? 0) <= 1) {
        resolved.multiOutlet = false;
        resolved.stockTransfer = false;
      }
    }
  }

  return resolved;
}

/**
 * Aturan pemetaan rute dashboard/API -> kapabilitas yang memayunginya (jika ada).
 * Hanya fitur opsional/lanjutan yang dipetakan di sini; Core POS (/dashboard, /pos,
 * /products, /inventory, /sales, /reports, /finance, /settings) selalu tersedia sesuai RBAC.
 */
export function getRequiredCapabilityForRoute(pathname: string): CapabilityKey | null {
  if (pathname === "/kds" || pathname.startsWith("/kds/") || pathname === "/api/kds" || pathname.startsWith("/api/kds/")) {
    return "kitchenDisplay";
  }
  if (pathname === "/tables" || pathname.startsWith("/tables/") || pathname === "/api/tables" || pathname.startsWith("/api/tables/")) {
    return "tableManagement";
  }
  if (
    pathname === "/inventory/transfers" ||
    pathname.startsWith("/inventory/transfers/") ||
    pathname === "/api/inventory/transfers" ||
    pathname.startsWith("/api/inventory/transfers/")
  ) {
    return "stockTransfer";
  }
  if (pathname === "/catering" || pathname.startsWith("/catering/")) {
    return "cateringBooking";
  }
  if (pathname === "/laundry" || pathname.startsWith("/laundry/") || pathname === "/api/laundry/jobs" || pathname.startsWith("/api/laundry/jobs/")) {
    return "laundryWorkOrder";
  }
  return null;
}
