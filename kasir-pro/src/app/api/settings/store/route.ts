import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ADMIN_ONLY_ROLES, hasRequiredRole } from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { logActivity } from "@/lib/activity-logger";
import {
  CAPABILITY_KEYS,
  getCapabilityLabel,
  isCapabilityLockedByPlan,
  parseFeatureConfig,
  resolveStoreCapabilities,
  validateCapabilityDependencies,
} from "@/lib/capabilities";
import {
  getTenantCapabilities,
  getTenantOperationalSafetySnapshot,
  validateCapabilityDeactivation,
} from "@/lib/tenant-capabilities";
import { getTenantPlanLimits } from "@/lib/plan-limits";

const featureConfigSchema = z
  .partialRecord(z.enum(CAPABILITY_KEYS), z.boolean())
  .optional();

const storeUpdateSchema = z.object({
  name: z.string().min(1, "Nama toko wajib diisi").optional(),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email("Format email tidak valid").nullable().optional().or(z.literal("")),

  // Status Perpajakan & Legalitas Badan Usaha RI
  taxStatus: z.enum(["NON_PKP", "PKP"]).optional(),
  legalEntityType: z.enum([
    "PERORANGAN",
    "PT_PERORANGAN",
    "CV",
    "PT",
    "UD",
    "KOPERASI",
    "FIRMA",
    "YAYASAN",
    "LAINNYA",
  ]).optional(),
  legalName: z.string().max(150).nullable().optional().or(z.literal("")),
  nib: z.string().max(30).nullable().optional().or(z.literal("")),
  npwp: z.string().max(30).nullable().optional().or(z.literal("")),
  ownerNik: z.string().max(20).nullable().optional().or(z.literal("")),

  taxType: z.enum(["NONE", "PPN_11", "PPN_12", "PB1_10", "CUSTOM"]).optional(),
  taxRate: z.coerce.number().min(0).max(100).optional(),
  taxInclusive: z.boolean().optional(),
  serviceChargeRate: z.coerce.number().min(0).max(100).optional(),
  enableRounding: z.boolean().optional(),
  maxCashierDiscountPercent: z.coerce
    .number("Batas diskon kasir harus berupa angka")
    .min(0, "Batas diskon tidak boleh negatif")
    .max(100, "Batas diskon maksimal 100%")
    .optional(),
  costingMethod: z.enum(["FIFO", "FEFO", "AVERAGE"]).optional(),
  featureConfig: featureConfigSchema,
});

// GET /api/settings/store
export async function GET(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, ADMIN_ONLY_ROLES)) {
      return NextResponse.json(
        { error: "Hanya admin yang dapat mengakses pengaturan toko" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const [store, capabilities, planLimits, operationalSafety] = await Promise.all([
      prisma.store.findUnique({
        where: { id: scope.storeId },
      }),
      getTenantCapabilities(scope.storeId),
      getTenantPlanLimits(scope.storeId),
      getTenantOperationalSafetySnapshot(scope.storeId),
    ]);
    if (!store) {
      return NextResponse.json({ error: "Toko tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json(
      {
        data: {
          ...store,
          capabilities,
          planLimits,
          operationalSafety,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/settings/store error:", error);
    return NextResponse.json({ error: "Gagal memuat konfigurasi toko" }, { status: 500 });
  }
}

// PUT /api/settings/store
export async function PUT(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, ADMIN_ONLY_ROLES)) {
      return NextResponse.json(
        { error: "Hanya admin yang dapat mengubah pengaturan toko" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const rawBody = await request.json();
    const validated = storeUpdateSchema.parse(rawBody);

    const [existingStore, outlets, planLimits] = await Promise.all([
      prisma.store.findUnique({
        where: { id: scope.storeId },
        select: {
          id: true,
          businessType: true,
          featureConfig: true,
          taxType: true,
          taxRate: true,
          taxInclusive: true,
          serviceChargeRate: true,
        },
      }),
      prisma.outlet.findMany({
        where: { storeId: scope.storeId, isActive: true },
        select: { id: true, taxType: true, taxRate: true },
      }),
      getTenantPlanLimits(scope.storeId),
    ]);

    if (!existingStore) {
      return NextResponse.json({ error: "Toko tidak ditemukan" }, { status: 404 });
    }

    const activeOutletCount = outlets.length;
    const prevHasActiveTax =
      (existingStore.taxType !== "NONE" && Number(existingStore.taxRate) > 0) ||
      outlets.some((o) => o.taxType !== "NONE" && Number(o.taxRate) > 0);

    const prevCaps = resolveStoreCapabilities({
      businessType: existingStore.businessType,
      featureConfig: existingStore.featureConfig,
      planLimits,
      activeOutletCount,
      hasActiveTax: prevHasActiveTax,
    });

    const nextTaxType = validated.taxType ?? existingStore.taxType;
    const nextTaxRate = validated.taxRate ?? Number(existingStore.taxRate);
    const nextServiceChargeRate =
      validated.serviceChargeRate ?? Number(existingStore.serviceChargeRate);
    const nextHasActiveTax =
      (nextTaxType !== "NONE" && Number(nextTaxRate) > 0) ||
      Number(nextServiceChargeRate) > 0 ||
      outlets.some((o) => o.taxType !== "NONE" && Number(o.taxRate) > 0);

    let featureWarnings: string[] = [];
    const existingOverrides = parseFeatureConfig(existingStore.featureConfig);

    const updateData: Record<string, unknown> = {
      ...(validated.name !== undefined && { name: validated.name }),
      ...(validated.address !== undefined && { address: validated.address || null }),
      ...(validated.phone !== undefined && { phone: validated.phone || null }),
      ...(validated.email !== undefined && { email: validated.email || null }),

      ...(validated.taxStatus !== undefined && { taxStatus: validated.taxStatus }),
      ...(validated.legalEntityType !== undefined && { legalEntityType: validated.legalEntityType }),
      ...(validated.legalName !== undefined && { legalName: validated.legalName || null }),
      ...(validated.nib !== undefined && { nib: validated.nib || null }),
      ...(validated.npwp !== undefined && { npwp: validated.npwp || null }),
      ...(validated.ownerNik !== undefined && { ownerNik: validated.ownerNik || null }),

      ...(validated.taxType !== undefined && { taxType: validated.taxType }),
      ...(validated.taxRate !== undefined && { taxRate: validated.taxRate }),
      ...(validated.taxInclusive !== undefined && { taxInclusive: validated.taxInclusive }),
      ...(validated.serviceChargeRate !== undefined && { serviceChargeRate: validated.serviceChargeRate }),
      ...(validated.enableRounding !== undefined && { enableRounding: validated.enableRounding }),
      ...(validated.maxCashierDiscountPercent !== undefined && {
        maxCashierDiscountPercent: validated.maxCashierDiscountPercent,
      }),
      ...(validated.costingMethod !== undefined && { costingMethod: validated.costingMethod }),
    };

    if (validated.featureConfig !== undefined) {
      // 1. Cek entitlement paket jika pengguna mencoba mengaktifkan fitur terkunci
      for (const key of CAPABILITY_KEYS) {
        if (
          validated.featureConfig[key] === true &&
          isCapabilityLockedByPlan(key, planLimits, activeOutletCount)
        ) {
          return NextResponse.json(
            {
              error: `Fitur "${getCapabilityLabel(key)}" tidak tersedia pada paket langganan toko Anda. Silakan upgrade paket.`,
              code: "CAPABILITY_PLAN_LOCKED",
              capability: key,
            },
            { status: 403 }
          );
        }
      }

      const incomingOverrides = parseFeatureConfig(validated.featureConfig);
      const merged = {
        ...existingOverrides,
        ...incomingOverrides,
      };

      // 2. Validasi graf dependensi pada map sebelum penutupan paksa
      const preLimitCandidate = resolveStoreCapabilities({
        businessType: existingStore.businessType,
        featureConfig: merged,
        planLimits: null,
        activeOutletCount,
        hasActiveTax: nextHasActiveTax,
        skipDependencyClosure: true,
      });
      const depCheck = validateCapabilityDependencies(preLimitCandidate);
      if (!depCheck.valid) {
        return NextResponse.json(
          {
            error: depCheck.conflicts[0].message,
            code: "CAPABILITY_DEPENDENCY_CONFLICT",
            conflicts: depCheck.conflicts,
          },
          { status: 400 }
        );
      }

      const candidateResolved = resolveStoreCapabilities({
        businessType: existingStore.businessType,
        featureConfig: merged,
        planLimits,
        activeOutletCount,
        hasActiveTax: nextHasActiveTax,
      });

      // 3. Validasi keamanan operasional aktif (shift OPEN, antrean KDS, transfer pending)
      const safetyCheck = await validateCapabilityDeactivation(
        scope.storeId,
        prevCaps,
        candidateResolved
      );
      if (safetyCheck.blockers.length > 0) {
        return NextResponse.json(
          {
            error: safetyCheck.blockers[0].message,
            code: "ACTIVE_OPERATIONS_EXIST",
            blockers: safetyCheck.blockers,
          },
          { status: 409 }
        );
      }
      featureWarnings = safetyCheck.warnings;
      updateData.featureConfig = merged;
    } else if (
      validated.taxType !== undefined ||
      validated.taxRate !== undefined ||
      validated.serviceChargeRate !== undefined
    ) {
      // Sinkronkan kapabilitas pajak otomatis ketika admin menyimpan tarif aktif
      const taxTurnedActive =
        (nextTaxType !== "NONE" && Number(nextTaxRate) > 0) || Number(nextServiceChargeRate) > 0;
      if (taxTurnedActive) {
        updateData.featureConfig = {
          ...existingOverrides,
          transactionTax: true,
          taxReport: true,
        };
      }
    }

    const store = await prisma.store.update({
      where: { id: scope.storeId },
      data: updateData,
    });

    await logActivity({
      userId: sessionUser.id,
      action: "USER_UPDATED",
      entity: "Store",
      entityId: store.id,
      details: {
        type: "STORE_SETTINGS_UPDATED",
        taxChanged:
          validated.taxType !== undefined ||
          validated.taxRate !== undefined ||
          validated.taxInclusive !== undefined ||
          validated.serviceChargeRate !== undefined,
        previousTax: {
          taxType: existingStore.taxType,
          taxRate: Number(existingStore.taxRate),
          taxInclusive: existingStore.taxInclusive,
          serviceChargeRate: Number(existingStore.serviceChargeRate),
        },
        nextTax: {
          taxType: store.taxType,
          taxRate: Number(store.taxRate),
          taxInclusive: store.taxInclusive,
          serviceChargeRate: Number(store.serviceChargeRate),
        },
        featureConfigUpdated: validated.featureConfig !== undefined,
      },
    });

    const [capabilities, operationalSafety] = await Promise.all([
      getTenantCapabilities(scope.storeId),
      getTenantOperationalSafetySnapshot(scope.storeId),
    ]);

    return NextResponse.json({
      success: true,
      data: { ...store, capabilities, planLimits, operationalSafety },
      warnings: featureWarnings,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Validasi gagal" },
        { status: 400 }
      );
    }
    console.error("PUT /api/settings/store error:", error);
    return NextResponse.json({ error: "Gagal update konfigurasi toko" }, { status: 500 });
  }
}
