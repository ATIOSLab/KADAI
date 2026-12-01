import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getTenantCapabilities } from "@/lib/tenant-capabilities";

export async function GET(request: NextRequest) {
  const sessionUser = getSessionUserFromRequest(request);

  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Ambil tipe usaha store aktif untuk adaptasi modular dashboard.
  // SEC-010-02: JANGAN memakai findFirst tanpa filter. Bila sesi tidak terikat
  // tenant (mis. SUPER_ADMIN tanpa storeId), jangan pernah mengambil store tenant
  // mana pun — kembalikan store null.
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
        },
      })
    : null;

  const capabilities = sessionUser.storeId
    ? await getTenantCapabilities(sessionUser.storeId)
    : undefined;

  // Cabang tempat pengguna bertugas: dipakai layar kasir untuk menampilkan
  // stok & harga cabang tersebut, bukan gabungan semua cabang.
  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { outletId: true },
  });

  // Sumber kebenaran vertikal adalah store.businessType di DB (identik dengan proxy.ts).
  // Heuristik substring email lama dihapus karena meng-override tenant produksi
  // dan salah memetakan "laundry" menjadi "SERVICE".
  const activeBusinessType: string | null = store?.businessType ?? null;

  return NextResponse.json({
    data: {
      ...sessionUser,
      businessType: activeBusinessType,
      storeTier: store?.tier ?? null,
      storeName: sessionUser.storeName ?? store?.name ?? null,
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
          }
        : null,
    },
  });
}
