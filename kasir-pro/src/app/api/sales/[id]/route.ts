import { NextRequest, NextResponse } from "next/server";
import { redactCosts, SALES_READ_ROLES } from "@/app/api/_lib/access";
import { prisma } from "@/lib/prisma";
import { hasRequiredRole } from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { resolveTenantScope } from "@/lib/tenant-scope";

// GET /api/sales/[id] — Sale detail with batch allocations
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = getSessionUserFromRequest(_request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, SALES_READ_ROLES)) {
      return NextResponse.json(
        { error: "Role Anda tidak dapat melihat transaksi" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const { id } = await params;
    const sale = await prisma.sale.findFirst({
      // Cakupan tenant: storeId langsung (mencakup penjualan tanpa cabang), dengan
      // cadangan relasi outlet untuk baris lama yang belum punya storeId.
      where: {
        id,
        OR: [
          { storeId: scope.storeId },
          { storeId: null, outlet: { storeId: scope.storeId } },
        ],
      },
      include: {
        cashier: { select: { id: true, name: true, email: true, role: true } },
        store: { select: { id: true, name: true, address: true, phone: true, taxType: true, taxRate: true } },
        outlet: { select: { id: true, name: true, address: true, phone: true, taxType: true, taxRate: true } },
        table: { select: { tableNo: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, sku: true, unit: true } },
            batchAllocations: {
              include: {
                productBatch: { select: { batchNumber: true } },
              },
            },
          },
        },
        cateringPayments: {
          orderBy: { paidAt: "asc" },
          select: {
            id: true,
            amount: true,
            method: true,
            paidAt: true,
            note: true,
            createdBy: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!sale) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }

    if (sessionUser.role === "CASHIER" && sale.cashierId !== sessionUser.id) {
      return NextResponse.json(
        { error: "Anda hanya dapat melihat transaksi milik Anda sendiri" },
        { status: 403 }
      );
    }

    return NextResponse.json({ data: redactCosts(sale, sessionUser.role) });
  } catch (error) {
    console.error("GET /api/sales/[id] error:", error);
    return NextResponse.json({ error: "Gagal memuat detail transaksi" }, { status: 500 });
  }
}
