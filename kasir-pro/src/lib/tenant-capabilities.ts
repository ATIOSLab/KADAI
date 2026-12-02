import { prisma } from "@/lib/prisma";
import { getTenantPlanLimits } from "@/lib/plan-limits";
import {
  CAPABILITY_DEFINITIONS,
  resolveStoreCapabilities,
  type CapabilityKey,
  type CapabilityMap,
} from "@/lib/capabilities";

export type CapabilityGateResult =
  | { allowed: true; capabilities: CapabilityMap }
  | { allowed: false; message: string; code: "CAPABILITY_DISABLED"; capabilities: CapabilityMap };

export interface TenantOperationalSafetySnapshot {
  activeOutletsCount: number;
  openShiftsCount: number;
  activeKitchenOrdersCount: number;
  pendingTransfersCount: number;
  occupiedTablesCount: number;
  unpaidTempoSalesCount: number;
  loyaltyCustomersCount: number;
  expiringBatchesCount: number;
}

/**
 * Hitung kondisi operasional aktif tenant untuk mencegah penonaktifan fitur
 * yang sedang memiliki proses berjalan (shift terbuka, antrean dapur, transfer in-transit)
 * serta memberi peringatan informasional yang menjaga data historis.
 */
export async function getTenantOperationalSafetySnapshot(
  storeId: string
): Promise<TenantOperationalSafetySnapshot> {
  const [
    activeOutletsCount,
    openShiftsCount,
    activeKitchenOrdersCount,
    pendingTransfersCount,
    occupiedTablesCount,
    unpaidTempoSalesCount,
    loyaltyCustomersCount,
    expiringBatchesCount,
  ] = await Promise.all([
    prisma.outlet.count({ where: { storeId, isActive: true } }),
    prisma.cashShift.count({ where: { storeId, status: "OPEN" } }),
    prisma.kDSOrder.count({
      where: {
        status: { in: ["QUEUED", "COOKING"] },
        sale: {
          isVoided: false,
          OR: [{ storeId }, { storeId: null, outlet: { storeId } }],
        },
      },
    }),
    prisma.stockTransfer.count({
      where: {
        OR: [
          { sourceOutlet: { storeId } },
          { destinationOutlet: { storeId } },
        ],
        status: { in: ["DRAFT", "IN_TRANSIT"] },
      },
    }),
    prisma.restaurantTable.count({
      where: { outlet: { storeId }, isOccupied: true },
    }),
    prisma.sale.count({
      where: {
        OR: [{ storeId }, { storeId: null, outlet: { storeId } }],
        isVoided: false,
        paymentType: "TEMPO",
      },
    }),
    prisma.customer.count({
      where: { storeId, isActive: true, loyaltyPoints: { gt: 0 } },
    }),
    prisma.productBatch.count({
      where: {
        product: { storeId, isActive: true },
        remainingQty: { gt: 0 },
        expiryDate: { not: null },
      },
    }),
  ]);

  return {
    activeOutletsCount,
    openShiftsCount,
    activeKitchenOrdersCount,
    pendingTransfersCount,
    occupiedTablesCount,
    unpaidTempoSalesCount,
    loyaltyCustomersCount,
    expiringBatchesCount,
  };
}

export async function validateCapabilityDeactivation(
  storeId: string,
  prevCaps: CapabilityMap,
  nextCaps: CapabilityMap
): Promise<{
  blockers: Array<{ capability: CapabilityKey; message: string }>;
  warnings: string[];
  snapshot: TenantOperationalSafetySnapshot;
}> {
  const snapshot = await getTenantOperationalSafetySnapshot(storeId);
  const blockers: Array<{ capability: CapabilityKey; message: string }> = [];
  const warnings: string[] = [];

  if (prevCaps.cashierShift && !nextCaps.cashierShift && snapshot.openShiftsCount > 0) {
    blockers.push({
      capability: "cashierShift",
      message: `Tidak dapat menonaktifkan Shift Kasir karena masih ada ${snapshot.openShiftsCount} shift kasir berstatus OPEN. Tutup shift terlebih dahulu di menu Shift Kasir atau POS.`,
    });
  }

  if (prevCaps.kitchenDisplay && !nextCaps.kitchenDisplay && snapshot.activeKitchenOrdersCount > 0) {
    blockers.push({
      capability: "kitchenDisplay",
      message: `Tidak dapat menonaktifkan Layar Dapur (KDS) karena masih ada ${snapshot.activeKitchenOrdersCount} pesanan dapur aktif (Menunggu/Dimasak). Selesaikan antrean di KDS terlebih dahulu.`,
    });
  }

  if (prevCaps.stockTransfer && !nextCaps.stockTransfer && snapshot.pendingTransfersCount > 0) {
    blockers.push({
      capability: "stockTransfer",
      message: `Tidak dapat menonaktifkan Transfer Stok karena masih ada ${snapshot.pendingTransfersCount} transfer stok berstatus DRAFT/IN_TRANSIT. Terima atau batalkan transfer tersebut terlebih dahulu.`,
    });
  }

  if (prevCaps.tableManagement && !nextCaps.tableManagement && snapshot.occupiedTablesCount > 0) {
    warnings.push(
      `Masih ada ${snapshot.occupiedTablesCount} meja bertanda terisi; data meja tetap disimpan aman.`
    );
  }
  if (prevCaps.customerLoyalty && !nextCaps.customerLoyalty && snapshot.loyaltyCustomersCount > 0) {
    warnings.push(
      `${snapshot.loyaltyCustomersCount} pelanggan masih memiliki saldo poin; saldo poin historis tetap tersimpan aman.`
    );
  }
  if (prevCaps.creditSales && !nextCaps.creditSales && snapshot.unpaidTempoSalesCount > 0) {
    warnings.push(
      `Terdapat ${snapshot.unpaidTempoSalesCount} transaksi historis Tempo; riwayat penagihan & penjualan lama tetap dapat diakses.`
    );
  }
  if (prevCaps.batchExpiry && !nextCaps.batchExpiry && snapshot.expiringBatchesCount > 0) {
    warnings.push(
      `${snapshot.expiringBatchesCount} batch stok aktif memiliki tanggal kedaluwarsa; data batch tetap tersimpan.`
    );
  }
  if (prevCaps.multiOutlet && !nextCaps.multiOutlet && snapshot.activeOutletsCount > 1) {
    warnings.push(
      `Toko masih memiliki ${snapshot.activeOutletsCount} cabang aktif; cabang tidak dihapus dan transaksi per cabang tetap aman.`
    );
  }

  return { blockers, warnings, snapshot };
}

/**
 * Muat kapabilitas efektif tenant dari DB dengan menggabungkan:
 *  - BusinessType preset
 *  - Store.featureConfig (toggle pemilik)
 *  - Kondisi aktual tenant (jumlah outlet aktif, pajak aktif)
 *  - SubscriptionPlan.limits (ceiling hak paket)
 */
export async function getTenantCapabilities(
  storeId: string | null | undefined
): Promise<CapabilityMap> {
  if (!storeId) {
    return resolveStoreCapabilities({});
  }

  const [store, outlets, planLimits] = await Promise.all([
    prisma.store.findUnique({
      where: { id: storeId },
      select: {
        businessType: true,
        featureConfig: true,
        taxType: true,
        taxRate: true,
      },
    }),
    prisma.outlet.findMany({
      where: { storeId, isActive: true },
      select: { id: true, taxType: true, taxRate: true },
    }),
    getTenantPlanLimits(storeId),
  ]);

  if (!store) {
    return resolveStoreCapabilities({ planLimits });
  }

  const hasActiveTax =
    (store.taxType !== "NONE" && Number(store.taxRate) > 0) ||
    outlets.some((o) => o.taxType !== "NONE" && Number(o.taxRate) > 0);

  return resolveStoreCapabilities({
    businessType: store.businessType,
    featureConfig: store.featureConfig,
    planLimits,
    activeOutletCount: outlets.length,
    hasActiveTax,
  });
}

/**
 * Penjaga kapabilitas sisi server (backend enforcement): mencegah bypass via API
 * ketika fitur dinonaktifkan di konfigurasi toko atau tidak dicakup paket.
 */
export async function requireTenantCapability(
  storeId: string | null | undefined,
  capability: CapabilityKey
): Promise<CapabilityGateResult> {
  const capabilities = await getTenantCapabilities(storeId);
  if (capabilities[capability]) {
    return { allowed: true, capabilities };
  }

  const def = CAPABILITY_DEFINITIONS.find((d) => d.key === capability);
  const label = def?.label ?? capability;
  return {
    allowed: false,
    code: "CAPABILITY_DISABLED",
    message: `Fitur "${label}" sedang nonaktif untuk toko ini. Aktifkan melalui Pengaturan -> Fitur & Modul Usaha (sesuai hak paket Anda).`,
    capabilities,
  };
}
