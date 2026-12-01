import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUserFromRequest } from "@/lib/session";
import { PLATFORM_ROLES, hasRequiredRole } from "@/lib/rbac";
import { runDemoSeeding } from "@/lib/demo-seeder";

// POST /api/admin/seed-demo
// Endpoint bootstrap seeding klaster demo — operasi GLOBAL yang menulis lintas
// banyak tenant sekaligus (berat dan berdampak luas), jadi HANYA boleh dipicu
// oleh operator platform, bukan owner tenant mana pun.
//
// Otorisasi (fail-closed):
//   1. Sesi dengan peran platform (PLATFORM_ROLES = SUPER_ADMIN), ATAU
//   2. Header X-Seed-Key yang cocok dengan env SEED_ADMIN_SECRET
//      (perbandingan timing-safe; tanpa env tersebut jalur ini fail-closed).
//
// R-066: sebelumnya gerbang memakai sesi ADMIN tenant biasa sehingga pemilik
// toko mana pun bisa memicu operasi lintas-tenant ini. Kini sesi non-platform
// ditolak 403 SEBELUM seeder dieksekusi.
function samaPersis(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function hasValidSeedSecret(request: NextRequest): boolean {
  const secret = (process.env.SEED_ADMIN_SECRET || "").trim();
  if (!secret) return false; // fail-closed
  const provided = (request.headers.get("x-seed-key") || "").trim();
  return provided.length > 0 && samaPersis(provided, secret);
}

export async function POST(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);

    // Jalur shared-secret (server-to-server) diperiksa lebih dulu; fail-closed
    // bila SEED_ADMIN_SECRET tidak di-set.
    if (!hasValidSeedSecret(request)) {
      if (!sessionUser) {
        return NextResponse.json(
          {
            error:
              "Unauthorized: sesi peran platform atau header X-Seed-Key yang sah diperlukan",
          },
          { status: 401 }
        );
      }
      if (!hasRequiredRole(sessionUser.role, PLATFORM_ROLES)) {
        return NextResponse.json(
          {
            error:
              "Forbidden: hanya peran platform (SUPER_ADMIN) yang boleh menjalankan seeding demo global",
          },
          { status: 403 }
        );
      }
      // Endpoint ini berada di serverToServerApis (melewati revalidasi proxy);
      // saat dipanggil dengan cookie sesi, wajib revalidasi status aktif + versi di DB.
      const dbUser = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: { isActive: true, role: true, updatedAt: true },
      });
      if (
        !dbUser?.isActive ||
        dbUser.role !== sessionUser.role ||
        dbUser.updatedAt.toISOString() !== sessionUser.version
      ) {
        return NextResponse.json({ error: "Session expired" }, { status: 401 });
      }
    }

    const result = await runDemoSeeding();
    return NextResponse.json({
      success: true,
      message: "Demo clusters seeded successfully!",
      data: result,
    });
  } catch (error) {
    console.error("POST /api/admin/seed-demo error:", error);
    return NextResponse.json(
      { error: "Gagal menjalankan seeding demo clusters" },
      { status: 500 }
    );
  }
}
