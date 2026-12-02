import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getTenantCapabilities } from "@/lib/tenant-capabilities";

export async function GET(request: NextRequest) {
  const sessionUser = getSessionUserFromRequest(request);

  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Ambil tipe usaha & pengaturan store aktif langsung dari DB agar setiap
  // perubahan di Pengaturan (nama toko, pajak, kapabilitas) langsung terbaca.
  // SEC-010-02: JANGAN memakai findFirst tanpa filter. Bila sesi tidak terikat
  // tenant (mis. SUPER_ADMIN tanpa storeId), kembalikan store null.
  const store = sessionUser.storeId
    ? await prisma.store.findUnique({
        where: { id: sessionUser.storeId },
        select: {
          id: true,
          businessType: true,
          tier: true,
          name: true,
          taxType: true,
          taxRate: true,
          taxInclusive: true,
          serviceChargeRate: true,
          enableRounding: true,
          costingMethod: true,
          maxCashierDiscountPercent: true,
        },
      })
    : null;

  const capabilities = sessionUser.storeId
    ? await getTenantCapabilities(sessionUser.storeId)
    : undefined;

  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { outletId: true },
  });

  const activeBusinessType: string | null = store?.businessType ?? null;

  return NextResponse.json(
    {
      data: {
        ...sessionUser,
        businessType: activeBusinessType,
        storeTier: store?.tier ?? null,
        storeName: store?.name ?? sessionUser.storeName ?? null,
        storeId: sessionUser.storeId ?? null,
        outletId: dbUser?.outletId ?? null,
        capabilities,
        store: store
          ? {
              id: store.id,
              name: store.name,
              tier: store.tier,
              businessType: store.businessType,
              taxType: store.taxType,
              taxRate: Number(store.taxRate),
              taxInclusive: store.taxInclusive,
              serviceChargeRate: Number(store.serviceChargeRate),
              enableRounding: store.enableRounding,
              costingMethod: store.costingMethod,
              maxCashierDiscountPercent: Number(store.maxCashierDiscountPercent),
            }
          : null,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
