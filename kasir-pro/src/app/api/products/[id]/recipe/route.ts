import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSessionUser } from "@/lib/session";
import { INVENTORY_ROLES, hasRequiredRole } from "@/lib/rbac";
import { Decimal } from "@prisma/client/runtime/library";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { requireTenantCapability } from "@/lib/tenant-capabilities";
import { logActivity } from "@/lib/activity-logger";
import { z } from "zod";

const recipeItemInputSchema = z.object({
  ingredientId: z.string().min(1, "ID bahan baku wajib diisi"),
  quantityNeeded: z.coerce.number().positive("Takaran bahan baku harus lebih dari 0"),
  unit: z.string().trim().min(1).max(30).optional(),
  wastagePercent: z.coerce.number().min(0).max(100).optional(),
});

const updateRecipeSchema = z.object({
  items: z.array(recipeItemInputSchema).max(100).default([]),
});

// GET /api/products/[id]/recipe
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getServerSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, INVENTORY_ROLES)) {
      return NextResponse.json(
        { error: "Role Anda tidak dapat melihat resep produk" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const { id } = await params;
    const product = await prisma.product.findFirst({
      where: { id, storeId: scope.storeId },
      include: {
        recipesAsParent: {
          include: {
            ingredient: {
              select: {
                id: true,
                name: true,
                sku: true,
                unit: true,
                productType: true,
                batches: {
                  where: { remainingQty: { gt: 0 } },
                  orderBy: { purchaseDate: "asc" },
                  take: 1,
                  select: { costPrice: true, remainingQty: true },
                },
              },
            },
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
    }

    const formattedRecipes = product.recipesAsParent.map((r: any) => {
      const activeBatch = r.ingredient.batches[0];
      const ingredientCost = activeBatch ? Number(activeBatch.costPrice) : 0;
      const totalAvailable = r.ingredient.batches.reduce(
        (sum: number, b: any) => sum + b.remainingQty,
        0
      );
      const costPerPortion = ingredientCost * Number(r.quantityNeeded) * (1 + Number(r.wastagePercent) / 100);

      return {
        id: r.id,
        ingredientId: r.ingredientId,
        ingredientName: r.ingredient.name,
        ingredientSku: r.ingredient.sku,
        quantityNeeded: Number(r.quantityNeeded),
        unit: r.unit,
        wastagePercent: Number(r.wastagePercent),
        ingredientCostPerUnit: ingredientCost,
        costPerPortion: Math.round(costPerPortion),
        totalStockAvailable: totalAvailable,
      };
    });

    const totalCalculatedHPP = formattedRecipes.reduce(
      (sum: number, r: any) => sum + r.costPerPortion,
      0
    );

    return NextResponse.json({
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        productType: product.productType,
      },
      recipes: formattedRecipes,
      totalCalculatedHPP,
    });
  } catch (error) {
    console.error("GET /api/products/[id]/recipe error:", error);
    return NextResponse.json(
      { error: "Gagal memuat resep produk" },
      { status: 500 }
    );
  }
}

// PUT /api/products/[id]/recipe — Update Bill of Materials (BOM)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getServerSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasRequiredRole(sessionUser.role, INVENTORY_ROLES)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const capCheck = await requireTenantCapability(scope.storeId, "recipeBom");
    if (!capCheck.allowed) {
      return NextResponse.json(
        { error: capCheck.message, code: capCheck.code },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = updateRecipeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data resep tidak valid" },
        { status: 400 }
      );
    }
    const { items } = parsed.data;

    // Cegah self-reference (produk jadi tidak boleh memakai dirinya sendiri sebagai bahan baku)
    if (items.some((i) => i.ingredientId === id)) {
      return NextResponse.json(
        { error: "Produk tidak dapat menjadi bahan baku bagi dirinya sendiri" },
        { status: 400 }
      );
    }

    // Cegah bahan baku duplikat pada satu resep (mencegah P2002)
    const uniqueIds = new Set(items.map((i) => i.ingredientId));
    if (uniqueIds.size !== items.length) {
      return NextResponse.json(
        { error: "Terdapat bahan baku duplikat dalam satu resep" },
        { status: 400 }
      );
    }

    const product = await prisma.product.findFirst({
      where: { id, storeId: scope.storeId },
    });
    if (!product) {
      return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
    }

    // Semua bahan baku wajib milik tenant pemanggil (cegah resep lintas tenant)
    if (items.length > 0) {
      const ingredientIds = Array.from(uniqueIds);
      const ownedIngredients = await prisma.product.count({
        where: { id: { in: ingredientIds }, storeId: scope.storeId },
      });
      if (ownedIngredients !== ingredientIds.length) {
        return NextResponse.json(
          { error: "Ada bahan baku yang bukan milik tenant Anda" },
          { status: 400 }
        );
      }
    }

    // Update recipe in transaction
    await prisma.$transaction(async (tx) => {
      // 1. Delete existing recipe items
      await tx.recipeItem.deleteMany({
        where: { parentProductId: id },
      });

      // 2. Insert new recipe items
      if (items.length > 0) {
        await tx.recipeItem.createMany({
          data: items.map((i) => ({
            parentProductId: id,
            ingredientId: i.ingredientId,
            quantityNeeded: new Decimal(i.quantityNeeded),
            unit: i.unit || "gram",
            wastagePercent: new Decimal(i.wastagePercent || 0),
          })),
        });
      }

      // 3. Mark productType as MANUFACTURED if it has recipes
      if (items.length > 0 && product.productType !== "MANUFACTURED") {
        await tx.product.update({
          where: { id },
          data: { productType: "MANUFACTURED" },
        });
      }
    });

    await logActivity({
      userId: sessionUser.id,
      action: "RECIPE_UPDATED",
      entity: "Product",
      entityId: id,
      details: { productName: product.name, ingredientCount: items.length },
    });

    return NextResponse.json({
      success: true,
      message: "Resep bahan baku (BOM) berhasil disimpan",
    });
  } catch (error) {
    console.error("PUT /api/products/[id]/recipe error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan resep bahan baku" },
      { status: 500 }
    );
  }
}
