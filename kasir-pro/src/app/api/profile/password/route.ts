import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { logActivity } from "@/lib/activity-logger";
import { prisma } from "@/lib/prisma";
import { ALL_AUTHENTICATED_ROLES, hasRequiredRole } from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { signSession, SESSION_TTL_SECONDS } from "@/lib/security";
import { changePasswordSchema } from "@/lib/validators/user";

export async function PUT(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, ALL_AUTHENTICATED_ROLES)) {
      return NextResponse.json(
        { error: "Anda tidak memiliki akses untuk mengubah password" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const data = changePasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan atau tidak aktif" },
        { status: 404 }
      );
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      data.currentPassword,
      user.passwordHash
    );

    if (!isCurrentPasswordValid) {
      return NextResponse.json(
        { error: "Password saat ini tidak sesuai" },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(data.newPassword, 12);

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
      select: { updatedAt: true },
    });

    await logActivity({
      userId: sessionUser.id,
      action: "USER_UPDATED",
      entity: "User",
      entityId: user.id,
      details: {
        name: user.name,
        changes: ["password"],
      },
    });

    // Terbitkan ulang cookie sesi dengan versi updatedAt terbaru untuk perangkat
    // ini agar pengguna tidak langsung terlempar 401, sementara sesi di perangkat
    // lain otomatis tidak berlaku.
    const refreshedToken = signSession({
      id: sessionUser.id,
      name: sessionUser.name,
      email: sessionUser.email,
      role: sessionUser.role,
      version: updatedUser.updatedAt.toISOString(),
      storeId: sessionUser.storeId,
      storeName: sessionUser.storeName,
    });

    const response = NextResponse.json({
      success: true,
      message: "Password berhasil diperbarui",
    });
    response.cookies.set("session", refreshedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
    return response;
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message }, { status: 400 });
    }

    console.error("PUT /api/profile/password error:", error);
    return NextResponse.json(
      { error: "Gagal mengubah password" },
      { status: 500 }
    );
  }
}
