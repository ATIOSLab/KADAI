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
