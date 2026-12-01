import { NextRequest, NextResponse } from "next/server";
import { redactCosts } from "@/app/api/_lib/access";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createBatchSchema } from "@/lib/validators/batch";
import { generateBatchNumber } from "@/lib/utils";
import { logActivity } from "@/lib/activity-logger";
import { getSessionUserFromRequest } from "@/lib/session";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { getBusinessDayStart } from "@/lib/business-day";
import { resolveBusinessTimezone } from "@/lib/business-timezone";
import {
  FINANCE_SYSTEM_CATEGORY_KEYS,
  getSystemFinanceCategoryId,
} from "@/lib/finance";
import { INVENTORY_ROLES, hasRequiredRole } from "@/lib/rbac";
import { ApiBusinessError } from "@/lib/api-response";
import { withUniqueNumberRetry } from "@/lib/unique-number-retry";
import { ZodError } from "zod";

// POST /api/batches — Create new batch (restock)
export async function POST(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, INVENTORY_ROLES)) {
      return NextResponse.json(
        { error: "Role Anda tidak dapat melakukan restock" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    // Zona bisnis: dasar penomoran batch & jendela harian (bukan jam server UTC)
    const timezone = await resolveBusinessTimezone();

    const body = await request.json();
    const data = createBatchSchema.parse(body);

    // Check product exists dan milik tenant pemanggil
    const product = await prisma.product.findFirst({
      where: { id: data.productId, storeId: scope.storeId },
      select: { id: true, sku: true, name: true },
    });

    if (!product) {
      return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
    }

    // Isolasi tenant: pemasok yang dipilih klien wajib milik tenant pemanggil
    if (data.supplierId) {
      const ownedSupplier = await prisma.supplier.findFirst({
        where: { id: data.supplierId, storeId: scope.storeId },
        select: { id: true },
      });
      if (!ownedSupplier) {
        return NextResponse.json(
          { error: "Pemasok tidak ditemukan pada tenant Anda" },
          { status: 404 }
        );
      }
    }

    // Cabang penerima stok: eksplisit dari klien, kalau tidak ada pakai cabang
    // pengguna, terakhir cabang utama tenant. Batch tanpa cabang tidak bisa
    // dijual di cabang mana pun (FIFO menyaring per cabang) dan tidak muncul di
    // laporan stok per cabang, jadi nilai ini WAJIB terisi.
    let effectiveOutletId: string | null = null;
    if (data.outletId) {
      const ownedOutlet = await prisma.outlet.findFirst({
        where: { id: data.outletId, storeId: scope.storeId },
        select: { id: true },
      });
      if (!ownedOutlet) {
        return NextResponse.json({ error: "Cabang tidak ditemukan pada tenant ini" }, { status: 400 });
      }
      effectiveOutletId = ownedOutlet.id;
    } else {
      const userRec = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: { outletId: true },
      });
      effectiveOutletId =
        userRec?.outletId ??
        (
          await prisma.outlet.findFirst({
            where: { isMain: true, isActive: true, storeId: scope.storeId },
            select: { id: true },
          })
        )?.id ??
        null;
    }

    if (!effectiveOutletId) {
      return NextResponse.json(
        {
          error:
            "Cabang penerima stok belum ditentukan. Buat/aktifkan cabang lebih dulu, atau pilih cabang saat restock.",
          code: "OUTLET_REQUIRED",
        },
        { status: 400 }
      );
    }

    // Restock bersamaan: nomor batch dihitung dari jumlah batch hari ini, jadi
    // dua staff yang menyimpan restock pada saat yang sama bisa menghitung nomor
    // yang sama dan satu di antaranya gagal (500) padahal stok fisik sudah masuk.
    const batch = await withUniqueNumberRetry(
      (attempt) =>
        prisma.$transaction(async (tx) => {
      // `batchNumber` = BATCH-<SKU>-<TANGGAL>-<urut> dan indeksnya unik GLOBAL,
      // sementara SKU hanya unik per tenant. Karena itu urutan dihitung global:
      // dua tenant dengan SKU sama tidak lagi saling menabrak (P2002).
      const todayBatchCount = await tx.productBatch.count({
        where: {
          createdAt: { gte: getBusinessDayStart(new Date(), timezone) },
        },
      });
      const batchNumber = generateBatchNumber(
        product.sku,
        todayBatchCount + 1 + attempt,
        new Date(),
        timezone
      );
      const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : new Date();

      const createdBatch = await tx.productBatch.create({
        data: {
          batchNumber,
          outletId: effectiveOutletId,
          productId: data.productId,
          quantity: data.quantity,
          remainingQty: data.quantity,
          costPrice: data.costPrice,
          sellingPrice: data.sellingPrice,
          supplierId: data.supplierId,
          purchaseDate,
          expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
          notes: data.notes,
        },
        include: { product: true, supplier: true },
      });

      const restockCategoryId = await getSystemFinanceCategoryId(
        tx,
        FINANCE_SYSTEM_CATEGORY_KEYS.RESTOCK_EXPENSE
      );

      await tx.financeEntry.create({
        data: {
          amount: new Prisma.Decimal(data.costPrice).mul(data.quantity),
          direction: "OUT",
          source: "RESTOCK",
          title: `Restock ${product.name} (${batchNumber})`,
          notes: data.notes,
          entryDate: purchaseDate,
          categoryId: restockCategoryId,
          createdByUserId: sessionUser.id,
          productBatchId: createdBatch.id,
          storeId: scope.storeId,
        },
      });

      return createdBatch;
        }),
      {
        uniqueFields: ["batchNumber"],
        onExhausted: () =>
          new ApiBusinessError(
            "Restock lain sedang disimpan bersamaan. Silakan simpan ulang sebentar lagi.",
            409,
            "BATCH_NUMBER_CONFLICT"
          ),
      }
    );

    await logActivity({
      userId: sessionUser.id,
      action: "BATCH_CREATED",
      entity: "ProductBatch",
      entityId: batch.id,
      details: {
        productName: product.name,
        batchNumber: batch.batchNumber,
        quantity: data.quantity,
        costPrice: data.costPrice,
        sellingPrice: data.sellingPrice,
      },
    });

    return NextResponse.json({ success: true, data: batch }, { status: 201 });
  } catch (error) {
    console.error("POST /api/batches error:", error);
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Data batch tidak valid" },
        { status: 400 }
      );
    }
    if (error instanceof ApiBusinessError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "Gagal membuat batch baru" }, { status: 500 });
  }
}

// GET /api/batches — List batches
export async function GET(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, INVENTORY_ROLES)) {
      return NextResponse.json(
        { error: "Role Anda tidak dapat mengakses data batch & HPP" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId") || undefined;
    const hasRemaining = searchParams.get("hasRemaining");
    const page = Number(searchParams.get("page") || "1");
    const limit = Number(searchParams.get("limit") || "20");
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 100000 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return NextResponse.json({ error: "Pagination tidak valid" }, { status: 400 });
    }

    const where = {
      product: { storeId: scope.storeId },
      ...(productId && { productId }),
      ...(hasRemaining === "true" && { remainingQty: { gt: 0 } }),
    };

    const [batches, total] = await Promise.all([
      prisma.productBatch.findMany({
        where,
        include: { product: true, supplier: true },
        orderBy: { purchaseDate: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.productBatch.count({ where }),
    ]);

    return NextResponse.json({
      data: redactCosts(batches, sessionUser.role),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/batches error:", error);
    return NextResponse.json({ error: "Gagal memuat data batch" }, { status: 500 });
  }
}
