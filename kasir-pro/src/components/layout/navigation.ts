import {
  BarChart3,
  Bot,
  CircleDollarSign,
  LayoutDashboard,
  Package,
  Receipt,
  ScrollText,
  Settings,
  ShoppingCart,
  Warehouse,
    Wallet,
    ChefHat,
  QrCode,
  CalendarClock,
  Scale,
  Ruler,
  Truck,
  Users,
  Building,
  ArrowLeftRight,
  Shirt,
  Tags,
  type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/lib/rbac";
import { typesWithModule } from "@/lib/business-catalog";
import type { CapabilityKey } from "@/lib/capabilities";
import type { ClientSessionUser } from "@/hooks/use-session-user";

export interface NavigationItem {
  href: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  roles?: AppRole[];
  businessTypes?: string[]; // Filter sesuai vertikal bisnis toko
  capability?: CapabilityKey; // Filter sesuai kapabilitas modular tenant
}

export interface NavigationSection {
  label: string;
  items: NavigationItem[];
}

export interface PageMeta {
  title: string;
  description: string;
  section: string;
  eyebrow: string;
}
export const navigationSections: NavigationSection[] = [
  {
    label: "Operasional",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        shortLabel: "Dashboard",
        description: "Ringkasan KPI bisnis, omzet harian, dan metrik operasional.",
        icon: LayoutDashboard,
        roles: ["ADMIN", "MANAGER"],
      },
      {
        href: "/pos",
        label: "Kasir (POS)",
        shortLabel: "Kasir",
        description: "Terminal kasir cepat, pembayaran, dan cetak struk.",
        icon: ShoppingCart,
        roles: ["ADMIN", "MANAGER", "CASHIER"],
      },
      {
        href: "/tables",
        label: "Meja & QR",
        shortLabel: "Meja",
        description: "Manajemen tata letak meja dan tautan menu QR.",
        icon: QrCode,
        roles: ["ADMIN", "MANAGER"],
        businessTypes: typesWithModule("tables"),
        capability: "tableManagement",
      },
      {
        href: "/catering",
        label: "Pesanan Catering",
        shortLabel: "Catering",
        description: "Booking acara: jadwal, uang muka, sisa tagihan, dan tahap produksi.",
        icon: CalendarClock,
        roles: ["ADMIN", "MANAGER", "CASHIER"],
        businessTypes: typesWithModule("catering"),
        capability: "cateringBooking",
      },
      {
        href: "/kds",
        label: "Layar Dapur (KDS)",
        shortLabel: "Dapur",
        description: "Antrean pesanan dapur dan bar real-time.",
        icon: ChefHat,
        roles: ["ADMIN", "MANAGER", "KITCHEN"],
        businessTypes: typesWithModule("kds"),
        capability: "kitchenDisplay",
      },
      {
        href: "/laundry",
        label: "Order Laundry",
        shortLabel: "Laundry",
        description: "Order pencucian satuan & kiloan dengan pelacakan status.",
        icon: Shirt,
        roles: ["ADMIN", "MANAGER", "CASHIER"],
        businessTypes: typesWithModule("laundry"),
        capability: "laundryWorkOrder",
      },
    ],
  },
  {
    label: "Produk & Stok",
    items: [
      {
        href: "/products",
        label: "Produk",
        shortLabel: "Produk",
        description: "Katalog produk, harga, SKU, dan resep bahan baku (bila aktif).",
        icon: Package,
        roles: ["ADMIN", "MANAGER", "INVENTORY"],
      },
      {
        href: "/units",
        label: "Satuan",
        shortLabel: "Satuan",
        description: "Master satuan produk untuk kasir dan stok.",
        icon: Ruler,
        roles: ["ADMIN", "MANAGER", "INVENTORY"],
      },
      {
        href: "/inventory",
        label: "Persediaan",
        shortLabel: "Stok",
        description: "Pantau stok tersedia, restock, penyesuaian, dan batch (bila aktif).",
        icon: Warehouse,
        roles: ["ADMIN", "MANAGER", "INVENTORY"],
        capability: "inventoryTracking",
      },
      {
        href: "/inventory/transfers",
        label: "Transfer Stok",
        shortLabel: "Transfer",
        description: "Perpindahan stok antar cabang atau dari gudang pusat.",
        icon: ArrowLeftRight,
        roles: ["ADMIN", "MANAGER", "INVENTORY"],
        capability: "stockTransfer",
      },
      {
        href: "/suppliers",
        label: "Pemasok",
        shortLabel: "Pemasok",
        description: "Daftar pemasok dan riwayat pasokan barang.",
        icon: Truck,
        roles: ["ADMIN", "MANAGER", "INVENTORY"],
      },
    ],
  },
  {
    label: "Pelanggan",
    items: [
      {
        href: "/customers",
        label: "Pelanggan",
        shortLabel: "Pelanggan",
        description: "Data pelanggan, riwayat belanja, dan poin loyalitas (opsional).",
        icon: Users,
        roles: ["ADMIN", "MANAGER", "CASHIER"],
      },
    ],
  },
  {
    label: "Keuangan & Laporan",
    items: [
      {
        href: "/sales",
        label: "Penjualan",
        shortLabel: "Penjualan",
        description: "Riwayat transaksi, rincian pembayaran, cetak struk, dan pembatalan.",
        icon: Receipt,
        roles: ["ADMIN", "MANAGER", "CASHIER", "ACCOUNTANT"],
      },
      {
        href: "/shifts",
        label: "Shift Kasir",
        shortLabel: "Shift",
        description: "Riwayat laci kasir: modal awal, kas fisik, selisih, dan Z-Report.",
        icon: Wallet,
        roles: ["ADMIN", "MANAGER", "CASHIER"],
        capability: "cashierShift",
      },
      {
        href: "/reports",
        label: "Laporan Bisnis",
        shortLabel: "Laporan",
        description: "Analisis penjualan, margin kotor, dan produk terlaris.",
        icon: BarChart3,
        roles: ["ADMIN", "MANAGER", "ACCOUNTANT"],
      },
      {
        href: "/finance",
        label: "Buku Kas",
        shortLabel: "Buku Kas",
        description: "Catatan uang masuk, pengeluaran operasional, dan arus kas.",
        icon: CircleDollarSign,
        roles: ["ADMIN", "MANAGER", "ACCOUNTANT"],
      },
      {
        href: "/finance/tax",
        label: "Rekap Pajak",
        shortLabel: "Pajak",
        description: "Rekap pajak transaksi (PBJT/PPN) dan simulasi indikatif PPh UMKM.",
        icon: Scale,
        roles: ["ADMIN", "MANAGER", "ACCOUNTANT"],
        capability: "taxReport",
      },
    ],
  },
  {
    label: "Pengaturan",
    items: [
      {
        href: "/outlets",
        label: "Cabang",
        shortLabel: "Cabang",
        description: "Pengaturan lokasi cabang, tarif pajak per cabang, dan operasional.",
        icon: Building,
        roles: ["ADMIN", "MANAGER"],
        capability: "multiOutlet",
      },
      {
        href: "/activity-log",
        label: "Log Aktivitas",
        shortLabel: "Audit",
        description: "Rekam jejak aktivitas staf dan otorisasi supervisor.",
        icon: ScrollText,
        roles: ["ADMIN", "MANAGER"],
      },
      {
        href: "/settings",
        label: "Pengaturan",
        shortLabel: "Pengaturan",
        description: "Profil toko, pajak & biaya layanan, modul fitur, dan akun staf.",
        icon: Settings,
        roles: ["ADMIN"],
      },
    ],
  },
  {
    label: "Platform KADAI (Super Admin)",
    items: [
      {
        href: "/platform",
        label: "Platform Dashboard",
        shortLabel: "Platform",
        description: "KPI akun owner: total, aktif, nonaktif, dan status login terakhir.",
        icon: LayoutDashboard,
        roles: ["SUPER_ADMIN"],
      },
      {
        href: "/platform/owners",
        label: "Akun Owner (Tenant)",
        shortLabel: "Owner",
        description: "Kelola akun pemilik (role ADMIN): buat, reset, aktif/nonaktif, dan lihat tenant-nya.",
        icon: Users,
        roles: ["SUPER_ADMIN"],
      },
      {
        href: "/platform/plans",
        label: "Paket Langganan (Plans)",
        shortLabel: "Paket",
        description: "Kelola harga, fitur, dan batas pemakaian tiap paket langganan.",
        icon: Tags,
        roles: ["SUPER_ADMIN"],
      },
      {
        href: "/platform/subscriptions",
        label: "Langganan & Billing",
        shortLabel: "Langganan",
        description: "Siklus langganan tenant, invoice, dan status pembayaran platform.",
        icon: CircleDollarSign,
        roles: ["SUPER_ADMIN"],
      },
      {
        href: "/platform/bot",
        label: "Pengaturan Bot Platform",
        shortLabel: "Bot",
        description: "Zona waktu bisnis, jam tutup buku, kunci API, dan token bot Telegram platform.",
        icon: Bot,
        roles: ["SUPER_ADMIN"],
      },
      {
        href: "/demo-requests",
        label: "Permohonan Demo (Leads)",
        shortLabel: "Demo Leads",
        description: "Kelola & setujui permohonan demo dari calon klien.",
        icon: Users,
        roles: ["SUPER_ADMIN"],
      },
      {
        href: "/referrals",
        label: "Mitra Referral & Afiliasi",
        shortLabel: "Mitra Referral",
        description: "Kelola mitra marketing, kode referral, dan komisi.",
        icon: ArrowLeftRight,
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
];

const allNavigationItems = navigationSections.flatMap((section) => section.items);

function findNavItems(hrefs: string[]): NavigationItem[] {
  return hrefs
    .map((href) => allNavigationItems.find((item) => item.href === href))
    .filter((item): item is NavigationItem => Boolean(item));
}

export const bottomTabs: NavigationItem[] = findNavItems([
  "/dashboard",
  "/pos",
  "/products",
  "/sales",
  "/reports",
]);

export function isNavItemVisible(
  item: NavigationItem,
  currentUser: ClientSessionUser | null
): boolean {
  const matchesRole =
    !item.roles || (currentUser ? item.roles.includes(currentUser.role) : false);
  if (!matchesRole) {
    return false;
  }

  // Single Source of Truth: jika item memiliki kapabilitas dan peta kapabilitas
  // tenant sudah teresolusi di sesi, pakai hasil resolusi tersebut (mengalahkan
  // aturan statis businessTypes agar preset dapat diaktifkan/dinonaktifkan).
  if (item.capability && currentUser?.capabilities) {
    return currentUser.capabilities[item.capability] === true;
  }

  const matchesBusiness =
    !item.businessTypes ||
    !currentUser?.businessType ||
    item.businessTypes.includes(currentUser.businessType);
  return matchesBusiness;
}

export function getBottomTabsForRole(role?: AppRole): NavigationItem[] {
  switch (role) {
    case "INVENTORY":
      return findNavItems(["/products", "/inventory", "/inventory/transfers", "/suppliers"]);
    case "ACCOUNTANT":
      return findNavItems(["/sales", "/reports", "/finance", "/finance/tax"]);
    case "CASHIER":
    case "KITCHEN":
      return [];
    case "SUPER_ADMIN":
      return findNavItems(["/platform", "/platform/owners", "/platform/subscriptions"]);
    default:
      return bottomTabs;
  }
}

const pageMetaMap: Record<string, PageMeta> = {
  "/dashboard": {
    title: "Dashboard Eksekutif",
    description: "Ringkasan KPI performa usaha hari ini, omzet, dan indikator penting.",
    section: "Operasional & Transaksi",
    eyebrow: "Ringkasan Bisnis",
  },
  "/pos": {
    title: "Point of Sale (POS)",
    description: "Terminal transaksi kasir berkecepatan tinggi dengan kalkulasi pajak otomatis.",
    section: "Operasional & Transaksi",
    eyebrow: "Terminal Kasir",
  },
  "/products": {
    title: "Katalog Produk & Resep",
    description: "Pusat pengelolaan SKU, penetapan harga jual, dan formula Bill of Materials.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Katalog & Resep",
  },
  "/inventory": {
    title: "Manajemen Persediaan",
    description: "Pelacakan persediaan berbasis FIFO batch, kartu stok, dan peringatan restock.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Kontrol Stok",
  },
  "/inventory/transfers": {
    title: "Transfer Stok Antar Cabang",
    description: "Distribusi stok dari Gudang/Dapur Pusat ke gerai cabang & booth kaki lima.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Distribusi Stok",
  },
  "/suppliers": {
    title: "Pemasok & Vendor",
    description: "Direktori vendor, kontak pengadaan, dan histori penerimaan batch barang.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Rantai Pasok",
  },
  "/customers": {
    title: "Pelanggan & Loyalitas",
    description: "Database pelanggan, akumulasi pembelanjaan, tiering member, dan poin reward.",
    section: "Pelanggan & CRM",
    eyebrow: "Hubungan Pelanggan",
  },
  "/tables": {
    title: "Manajemen Meja & QR Order",
    description: "Tata letak meja operasional dan generator QR code dining pelanggan.",
    section: "Operasional & Transaksi",
    eyebrow: "Manajemen Meja",
  },
  "/kds": {
    title: "Kitchen Display System (KDS)",
    description: "Antarmuka tiket pesanan real-time untuk stasiun dapur (Kitchen) dan bar.",
    section: "Operasional & Transaksi",
    eyebrow: "Operasional Dapur",
  },
  "/sales": {
    title: "Histori Penjualan",
    description: "Audit menyeluruh transaksi penjualan, invoice digital, dan validasi pembatalan (void).",
    section: "Keuangan & Analitik",
    eyebrow: "Buku Penjualan",
  },
  "/shifts": {
    title: "Shift & Rekonsiliasi Kas",
    description: "Riwayat laci kasir: modal awal, kas fisik saat tutup, selisih, dan cetak ulang Z-Report.",
    section: "Keuangan & Analitik",
    eyebrow: "Kontrol Kas",
  },
  "/reports": {
    title: "Laporan Performa Bisnis",
    description: "Analisis tren penjualan, estimasi laba kotor, dan komparasi performa kategori.",
    section: "Keuangan & Analitik",
    eyebrow: "Analitik Bisnis",
  },
  "/finance": {
    title: "Buku Kas & Keuangan",
    description: "Rekapitulasi arus kas masuk dan keluar (cash flow) serta posisi likuiditas.",
    section: "Keuangan & Analitik",
    eyebrow: "Akuntansi & Kas",
  },
  "/finance/tax": {
    title: "Kepatuhan Pajak & SAK EMKM",
    description: "Rekapitulasi perpajakan PPN 11%, PB1/PBJT 10%, dan PPh Final 0.5% PP 55/2022.",
    section: "Keuangan & Analitik",
    eyebrow: "Kepatuhan Pajak",
  },
  "/outlets": {
    title: "Multi-Cabang & Outlet",
    description: "Pengelolaan unit usaha multi-cabang, parameter fiskal, dan service charge.",
    section: "Sistem & Multi-Cabang",
    eyebrow: "Jaringan Cabang",
  },
  "/activity-log": {
    title: "Audit Trail & Keamanan",
    description: "Rekam jejak aktivitas operasional, verifikasi PIN supervisor, dan audit sistem.",
    section: "Sistem & Multi-Cabang",
    eyebrow: "Audit Keamanan",
  },
  "/settings": {
    title: "Pengaturan Sistem",
    description: "Konfigurasi entitas bisnis, manajemen hak akses staf (RBAC), dan preferensi POS.",
    section: "Sistem & Multi-Cabang",
    eyebrow: "Pengaturan Sistem",
  },
  "/profile": {
    title: "Profil Pengguna",
    description: "Informasi kredensial pengguna, role wewenang aktif, dan pembaruan keamanan sandi.",
    section: "Akun Pengguna",
    eyebrow: "Akun Saya",
  },
  "/platform": {
    title: "Platform Dashboard",
    description: "Ringkasan akun owner KADAI: total, aktif, nonaktif, dan status login terakhir.",
    section: "Platform KADAI",
    eyebrow: "Operator Platform",
  },
  "/platform/owners": {
    title: "Akun Owner (Tenant)",
    description: "Kelola akun pemilik tenant: buat akun baru, reset kata sandi, aktif/nonaktifkan, dan lihat tenant yang dikelola.",
    section: "Platform KADAI",
    eyebrow: "Manajemen Owner",
  },
  "/platform/bot": {
    title: "Pengaturan Bot Platform",
    description: "Konfigurasi platform: zona waktu bisnis, jam tutup buku, kunci API, dan token bot Telegram.",
    section: "Platform KADAI",
    eyebrow: "Operator Platform",
  },
  "/platform/plans": {
    title: "Paket Langganan",
    description: "Atur harga, fitur, dan batas pemakaian tiap paket langganan.",
    section: "Platform KADAI",
    eyebrow: "Manajemen Paket",
  },
  "/platform/subscriptions": {
    title: "Langganan & Billing",
    description: "Tagihan, invoice, dan siklus langganan tenant KADAI.",
    section: "Platform KADAI",
    eyebrow: "Super Admin",
  },
  "/catering": {
    title: "Pesanan Catering",
    description: "Booking acara terjadwal, uang muka (DP), sisa tagihan, dan jadwal produksi.",
    section: "Operasional & Transaksi",
    eyebrow: "Catering & Pra-Order",
  },
  "/laundry": {
    title: "Antrean & Stasiun Laundry",
    description: "Pantau status pencucian, pengeringan, setrika, dan rak siap ambil.",
    section: "Operasional & Transaksi",
    eyebrow: "Operasional Laundry",
  },
  "/units": {
    title: "Satuan & Kemasan",
    description: "Daftar satuan produk bawaan platform dan satuan kustom toko.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Katalog & Rantai Pasok",
  },
  "/products/new": {
    title: "Tambah Produk Baru",
    description: "Tambahkan produk baru lengkap dengan SKU, harga jual, dan kategori.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Katalog Produk",
  },
  "/inventory/restock": {
    title: "Restock & Penerimaan Batch",
    description: "Catat penerimaan stok masuk baru beserta pemasok, HPP, dan tanggal kedaluwarsa.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Persediaan & Multi-Batch",
  },
  "/inventory/adjustments": {
    title: "Penyesuaian Stok",
    description: "Koreksi stok selisih opname, barang rusak, atau penyusutan dengan jejak audit.",
    section: "Katalog & Rantai Pasok",
    eyebrow: "Persediaan & Multi-Batch",
  },
  "/demo-requests": {
    title: "Permohonan Demo (Leads)",
    description: "Kelola prospek pengajuan akses demo dan aktivasi workspace calon tenant.",
    section: "Platform KADAI",
    eyebrow: "Operator Platform",
  },
  "/referrals": {
    title: "Mitra Referral & Afiliasi",
    description: "Kelola mitra referral, prospek komisi, dan jadwal pencairan payout.",
    section: "Platform KADAI",
    eyebrow: "Operator Platform",
  },

};

const navHrefs = allNavigationItems.map((item) => item.href);

export function isActivePath(pathname: string, href: string) {
  if (href === "/pos") {
    return pathname === href;
  }

  if (pathname === href) {
    return true;
  }

  if (!pathname.startsWith(`${href}/`)) {
    return false;
  }

  // Avoid highlighting a parent nav item (e.g. /platform, /finance, /inventory)
  // when a more specific sibling nav item (e.g. /platform/owners, /finance/tax,
  // /inventory/transfers) matches the current pathname.
  const hasMoreSpecificSibling = navHrefs.some(
    (other) =>
      other !== href &&
      other.startsWith(`${href}/`) &&
      (pathname === other || pathname.startsWith(`${other}/`))
  );

  return !hasMoreSpecificSibling;
}

export function getPageMeta(pathname: string): PageMeta {
  const matchedPath = Object.keys(pageMetaMap)
    .sort((a, b) => b.length - a.length)
    .find((path) => isActivePath(pathname, path));

  return matchedPath
    ? pageMetaMap[matchedPath]
    : {
        title: "KADAI",
        description: "Workspace operasional untuk toko dan kasir Anda.",
        section: "Ruang Kerja",
        eyebrow: "Ringkasan",
      };
}

export function getCurrentNavigationItem(pathname: string) {
  return allNavigationItems.find((item) => isActivePath(pathname, item.href));
}
