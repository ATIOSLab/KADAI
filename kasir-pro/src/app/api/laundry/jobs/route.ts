import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserFromRequest } from "@/lib/session";
import { LaundryStatus, JobPaymentStatus, PaymentType, Prisma } from "@prisma/client";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { z } from "zod";
import { ADMIN_CASHIER_ROLES, hasRequiredRole } from "@/lib/rbac";
import { logActivity } from "@/lib/activity-logger";
import { FINANCE_SYSTEM_CATEGORY_KEYS, getSystemFinanceCategoryId } from "@/lib/finance";
import { ApiBusinessError, handleApiError } from "@/lib/api-response";

const ALLOWED_LAUNDRY_TRANSITIONS: Record<LaundryStatus, LaundryStatus[]> = {
  RECEIVED: ["WASHING", "DRYING", "IRONING", "READY_FOR_PICKUP", "CANCELLED"],
  WASHING: ["DRYING", "IRONING", "READY_FOR_PICKUP", "CANCELLED"],
  DRYING: ["IRONING", "READY_FOR_PICKUP", "CANCELLED"],
  IRONING: ["READY_FOR_PICKUP", "CANCELLED"],
  READY_FOR_PICKUP: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function GET(req: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Gerbang role: antrean laundry = operasional kasir, bukan seluruh staf.
    if (!hasRequiredRole(sessionUser.role, ADMIN_CASHIER_ROLES)) {
      return NextResponse.json(
        { error: "Forbidden: peran Anda tidak diizinkan mengakses antrean laundry" },
        { status: 403 }
      );
    }

    // Isolasi tenant: SUPER_ADMIN (operator platform) ditolak 403, akun tanpa store 403.
    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const search = searchParams.get("search");

    if (statusParam && !Object.values(LaundryStatus).includes(statusParam as LaundryStatus)) {
      return NextResponse.json({ error: "Filter status laundry tidak valid" }, { status: 400 });
    }
    const status = statusParam as LaundryStatus | null;

    // Scope tenant lewat relasi: LaundryJobOrder -> Outlet -> Store
    const where: Prisma.LaundryJobOrderWhereInput = { outlet: { storeId: scope.storeId } };
    if (status) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { jobCode: { contains: search, mode: "insensitive" } },
        { customerName: { contains: search, mode: "insensitive" } },
        { customerPhone: { contains: search } },
      ];
    }

    const jobs = await prisma.laundryJobOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        outlet: { select: { name: true } },
        handledBy: { select: { name: true } },
      },
    });

    return NextResponse.json({ success: true, data: jobs });
  } catch (error: any) {
    console.error("GET /api/laundry/jobs error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar antrean laundry" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Gerbang role: hanya kasir/manajer/ADMIN yang boleh mengubah status job.
    if (!hasRequiredRole(sessionUser.role, ADMIN_CASHIER_ROLES)) {
      return NextResponse.json(
        { error: "Forbidden: peran Anda tidak diizinkan mengubah status laundry" },
        { status: 403 }
      );
    }

    // Isolasi tenant: SUPER_ADMIN (operator platform) ditolak 403, akun tanpa store 403.
    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    // Input tak terpercaya divalidasi di boundary: status & metode bayar wajib
    // berasal dari enum resmi, bukan string bebas.
    const updateJobSchema = z.object({
      id: z.string().min(1, "Job ID diperlukan"),
      status: z.nativeEnum(LaundryStatus).optional(),
      rackLocation: z.string().max(120).nullable().optional(),
      pickupPaymentMethod: z.nativeEnum(PaymentType).nullable().optional(),
      pickupPaymentRef: z.string().max(120).nullable().optional(),
    });

    const body = updateJobSchema.parse(await req.json());
    const { id, status, rackLocation, pickupPaymentMethod, pickupPaymentRef } = body;

    // Guard kepemilikan: job hanya boleh disentuh bila outlet-nya milik tenant pemanggil.
    const existing = await prisma.laundryJobOrder.findFirst({
      where: { id, outlet: { storeId: scope.storeId } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job order tidak ditemukan" }, { status: 404 });
    }

    if (status && status !== existing.status) {
      const allowed = ALLOWED_LAUNDRY_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(status)) {
        throw new ApiBusinessError(
          `Status laundry tidak dapat berpindah dari ${existing.status} ke ${status}`,
          409,
          "INVALID_LAUNDRY_TRANSITION"
        );
      }
    }

    const remainingBefore = Number(existing.remainingAmount ?? 0);
    if (status === "COMPLETED" && remainingBefore > 0) {
      if (!pickupPaymentMethod || pickupPaymentMethod === "TEMPO") {
        throw new ApiBusinessError(
          "Pelunasan pengambilan laundry wajib memilih metode bayar tunai/non-tunai (bukan TEMPO)",
          400,
          "LAUNDRY_PICKUP_PAYMENT_REQUIRED"
        );
      }
    }

    const updateData: Prisma.LaundryJobOrderUpdateInput = {};
    const now = new Date();

    if (rackLocation !== undefined) {
      updateData.rackLocation = rackLocation;
    }

    if (status) {
      updateData.status = status;
      if (status === "WASHING" && !existing.washedAt) updateData.washedAt = now;
      if (status === "DRYING" && !existing.driedAt) updateData.driedAt = now;
      if (status === "IRONING" && !existing.ironedAt) updateData.ironedAt = now;
      if (status === "READY_FOR_PICKUP" && !existing.readyAt) updateData.readyAt = now;
      if (status === "COMPLETED") {
        updateData.pickedUpAt = now;
        updateData.paymentStatus = JobPaymentStatus.PAID_FULL;
        updateData.remainingAmount = 0;
        if (pickupPaymentMethod) {
          updateData.pickupPaymentMethod = pickupPaymentMethod as PaymentType;
          updateData.pickupPaymentRef = pickupPaymentRef || null;
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.laundryJobOrder.update({
        where: { id },
        data: updateData,
      });

      // Catat pelunasan sisa tagihan saat barang diambil ke Buku Kas agar
      // laporan keuangan & arus kas sinkron dengan uang yang benar-benar diterima.
      if (status === "COMPLETED" && remainingBefore > 0) {
        const saleCategoryId = await getSystemFinanceCategoryId(
          tx,
          FINANCE_SYSTEM_CATEGORY_KEYS.SALE_INCOME
        );
        await tx.financeEntry.create({
          data: {
            amount: existing.remainingAmount,
            direction: "IN",
            source: "SALE",
            title: `Pelunasan Laundry ${existing.jobCode}`,
            notes: `Pelunasan ambil (${pickupPaymentMethod}${pickupPaymentRef ? ` — ${pickupPaymentRef}` : ""})`,
            entryDate: now,
            categoryId: saleCategoryId,
            createdByUserId: sessionUser.id,
            saleId: existing.saleId,
            storeId: scope.storeId,
          },
        });
      }

      return saved;
    });

    if (status && status !== existing.status) {
      await logActivity({
        userId: sessionUser.id,
        action: status === "COMPLETED" ? "LAUNDRY_PICKED_UP" : "LAUNDRY_STATUS_CHANGED",
        entity: "LaundryJobOrder",
        entityId: updated.id,
        details: {
          jobCode: existing.jobCode,
          from: existing.status,
          to: status,
          rackLocation: updated.rackLocation,
          settledAmount: status === "COMPLETED" ? remainingBefore : 0,
          pickupPaymentMethod: pickupPaymentMethod ?? null,
        },
      });
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return handleApiError(error, "PATCH /api/laundry/jobs", "Gagal memperbarui status laundry");
  }
}
