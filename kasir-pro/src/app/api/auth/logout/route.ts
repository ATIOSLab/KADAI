import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-logger";

export async function POST(request: NextRequest) {
  const sessionUser = getSessionUserFromRequest(request);
  if (sessionUser) {
    try {
      // Invalidasi sesi server-side: geser updatedAt sehingga salinan cookie
      // yang sempat dicuri langsung ditolak oleh revalidasi proxy.ts.
      await prisma.user.update({
        where: { id: sessionUser.id },
        data: { updatedAt: new Date() },
      });
      await logActivity({
        userId: sessionUser.id,
        action: "USER_LOGOUT",
        entity: "User",
        entityId: sessionUser.id,
      });
    } catch {
      // Tetap hapus cookie klien meski DB sementara tidak tersedia
    }
  }
  const response = NextResponse.json({ success: true });
  response.cookies.delete("session");
  return response;
}
