import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createUserSchema } from "@/lib/validators/user";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity-logger";
import { ADMIN_ONLY_ROLES, hasRequiredRole } from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { checkUserLimit } from "@/lib/plan-limits";
import { handleApiError } from "@/lib/api-response";

// GET /api/users — daftar staf tenant (terbatas pada store si pemanggil)
export async function GET(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, ADMIN_ONLY_ROLES)) {
      return NextResponse.json(
        { error: "Hanya admin yang dapat mengelola pengguna" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const users = await prisma.user.findMany({
      where: { storeId: scope.storeId },
      select: {
        id: true, name: true, email: true, role: true,
        isActive: true, lastLoginAt: true, createdAt: true, avatar: true,
        outletId: true,
        outlet: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ data: users });
  } catch (error) {
    console.error("GET /api/users error:", error);
    return NextResponse.json({ error: "Gagal memuat data user" }, { status: 500 });
  }
}

// POST /api/users
export async function POST(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, ADMIN_ONLY_ROLES)) {
      return NextResponse.json(
        { error: "Hanya admin yang dapat mengelola pengguna" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const limitCheck = await checkUserLimit(scope.storeId);
    if (!limitCheck.allowed) {
      return NextResponse.json({ error: limitCheck.message }, { status: 403 });
    }

    const body = await request.json();
    const data = createUserSchema.parse(body);
    const normalizedEmail = data.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: "Email sudah terdaftar" }, { status: 409 });
    }

    if (data.outletId) {
      const ownedOutlet = await prisma.outlet.findFirst({
        where: { id: data.outletId, storeId: scope.storeId, isActive: true },
        select: { id: true },
      });
      if (!ownedOutlet) {
        return NextResponse.json(
          { error: "Cabang penugasan tidak ditemukan pada tenant Anda" },
          { status: 400 }
        );
      }
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    let supervisorPinHash: string | null = null;
    if (data.supervisorPin) {
      supervisorPinHash = await bcrypt.hash(data.supervisorPin, 10);
    }

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: normalizedEmail,
        passwordHash,
        supervisorPin: supervisorPinHash,
        role: data.role,
        avatar: data.avatar,
        outletId: data.outletId ?? null,
        storeId: scope.storeId, // staf selalu terikat tenant pembuatnya
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        outletId: true,
        outlet: { select: { id: true, name: true, code: true } },
        createdAt: true,
      },
    });

    await logActivity({
      userId: sessionUser.id,
      action: "USER_CREATED",
      entity: "User",
      entityId: user.id,
      details: { name: user.name, role: user.role, outletId: user.outletId },
    });

    return NextResponse.json({ success: true, data: user }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/users", "Gagal membuat user baru");
  }
}
