import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSessionUser } from "@/lib/session";
import { KDS_ROLES, hasRequiredRole } from "@/lib/rbac";
import { KDSStatus, Prisma, StationType } from "@prisma/client";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { checkFeature } from "@/lib/plan-limits";
import { requireTenantCapability } from "@/lib/tenant-capabilities";
import { logActivity } from "@/lib/activity-logger";

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getServerSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, KDS_ROLES)) {
      return NextResponse.json(
        { error: "Role Anda tidak dapat mengakses KDS" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    // KDS adalah fitur paket; paket tanpa flag ini tidak boleh membuka papan dapur
    const featureCheck = await checkFeature(scope.storeId, "kds");
    if (!featureCheck.allowed) {
      return NextResponse.json({ error: featureCheck.message }, { status: 403 });
    }
    const capCheck = await requireTenantCapability(scope.storeId, "kitchenDisplay");
    if (!capCheck.allowed) {
      return NextResponse.json({ error: capCheck.message, code: capCheck.code }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const station = searchParams.get("station"); // KITCHEN, BAR, or null for ALL
    const outletId = searchParams.get("outletId");

    const whereClause: Prisma.KDSOrderWhereInput = {
      status: { in: ["QUEUED", "COOKING", "READY"] },
      // Isolasi tenant: hanya tiket dari outlet milik tenant pemanggil.
      // Transaksi yang sudah di-void tidak boleh lagi tampil di dapur, walau
      // tiketnya belum sempat ditandai CANCELED (data lama / balapan).
      sale: { outlet: { storeId: scope.storeId }, isVoided: false },
    };

    if (station && station !== "ALL") {
      if (!Object.values(StationType).includes(station as StationType)) {
        return NextResponse.json({ error: "Filter stasiun dapur tidak valid" }, { status: 400 });
      }
      whereClause.station = station as StationType;
    }

    if (outletId && outletId !== "ALL") {
      whereClause.sale = { outletId, outlet: { storeId: scope.storeId }, isVoided: false };
    }

    const orders = await prisma.kDSOrder.findMany({
      where: whereClause,
      orderBy: { queuedAt: "asc" },
      include: {
        sale: {
          select: {
            id: true,
            invoiceNumber: true,
            orderType: true,
            customerName: true,
            totalAmount: true,
            createdAt: true,
            outletId: true,
            outlet: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ data: orders });
  } catch (error) {
    console.error("GET /api/kds error:", error);
    return NextResponse.json(
      { error: "Gagal memuat antrean pesanan dapur" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const sessionUser = await getServerSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, KDS_ROLES)) {
      return NextResponse.json(
        { error: "Role Anda tidak dapat memperbarui tiket dapur" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    // KDS adalah fitur paket; paket tanpa flag ini tidak boleh membuka papan dapur
    const featureCheck = await checkFeature(scope.storeId, "kds");
    if (!featureCheck.allowed) {
      return NextResponse.json({ error: featureCheck.message }, { status: 403 });
    }
    const capCheck = await requireTenantCapability(scope.storeId, "kitchenDisplay");
    if (!capCheck.allowed) {
      return NextResponse.json({ error: capCheck.message, code: capCheck.code }, { status: 403 });
    }

    const body = await req.json();
    const { id, status } = body;

    if (!id || typeof id !== "string" || !status || !Object.values(KDSStatus).includes(status as KDSStatus)) {
      return NextResponse.json(
        { error: "ID dan status tiket dapur yang valid wajib disertakan" },
        { status: 400 }
      );
    }

    const owned = await prisma.kDSOrder.findFirst({
      where: {
        id,
        sale: { outlet: { storeId: scope.storeId }, isVoided: false },
      },
      select: { id: true, status: true },
    });
    if (!owned) {
      return NextResponse.json(
        { error: "Tiket dapur tidak ditemukan atau transaksi telah dibatalkan" },
        { status: 404 }
      );
    }
    if (owned.status === "CANCELED" || owned.status === "SERVED") {
      return NextResponse.json(
        { error: `Tiket berstatus ${owned.status} sudah final dan tidak dapat diubah` },
        { status: 409 }
      );
    }

    const now = new Date();
    const updateData: Prisma.KDSOrderUpdateInput = { status: status as KDSStatus };

    if (status === "COOKING") {
      updateData.startedAt = now;
    } else if (status === "READY") {
      updateData.readyAt = now;
    } else if (status === "SERVED") {
      updateData.servedAt = now;
    }

    const updated = await prisma.kDSOrder.update({
      where: { id },
      data: updateData,
    });

    await logActivity({
      userId: sessionUser.id,
      action: "KDS_STATUS_CHANGED",
      entity: "KDSOrder",
      entityId: updated.id,
      details: { from: owned.status, to: status },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PUT /api/kds error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status tiket dapur" },
      { status: 500 }
    );
  }
}
