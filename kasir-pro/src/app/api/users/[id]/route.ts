import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { updateUserSchema } from "@/lib/validators/user";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity-logger";
import { ADMIN_ONLY_ROLES, hasRequiredRole } from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { handleApiError } from "@/lib/api-response";

// GET /api/users/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = getSessionUserFromRequest(_request);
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

    const { id } = await params;
    const user = await prisma.user.findFirst({
      where: { id, storeId: scope.storeId }, // isolasi tenant: hanya staf store sendiri
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        avatar: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: user });
  } catch (error) {
    console.error("GET /api/users/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data user" },
      { status: 500 }
    );
  }
}

// PUT /api/users/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;
    const body = await request.json();
    const data = updateUserSchema.parse(body);

    const existing = await prisma.user.findFirst({ where: { id, storeId: scope.storeId } });
    if (!existing) {
      return NextResponse.json(
        { error: "User tidak ditemukan" },
        { status: 404 }
      );
    }

    // Cegah admin menonaktifkan/menurunkan role dirinya sendiri atau ADMIN aktif terakhir
    const demotingOrDeactivating =
      data.isActive === false || (data.role !== undefined && data.role !== "ADMIN");
    if (id === sessionUser.id && demotingOrDeactivating) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan atau menurunkan role akun Anda sendiri" },
        { status: 400 }
      );
    }
    if (existing.role === "ADMIN" && existing.isActive && demotingOrDeactivating) {
      const otherActiveAdmins = await prisma.user.count({
        where: { storeId: scope.storeId, role: "ADMIN", isActive: true, id: { not: id } },
      });
      if (otherActiveAdmins === 0) {
        return NextResponse.json(
          { error: "Tidak dapat menonaktifkan atau menurunkan role Admin aktif terakhir di toko ini" },
          { status: 409 }
        );
      }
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

    // Check email uniqueness if changing
    const normalizedEmail = data.email ? data.email.trim().toLowerCase() : undefined;
    if (normalizedEmail && normalizedEmail !== existing.email) {
      const emailTaken = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (emailTaken) {
        return NextResponse.json(
          { error: "Email sudah digunakan user lain" },
          { status: 409 }
        );
      }
    }

    // Build update payload
    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (normalizedEmail !== undefined) updateData.email = normalizedEmail;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.outletId !== undefined) updateData.outletId = data.outletId || null;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.avatar !== undefined) updateData.avatar = data.avatar;
    if (data.supervisorPin !== undefined) {
      updateData.supervisorPin = data.supervisorPin
        ? await bcrypt.hash(data.supervisorPin, 10)
        : null;
    }
    if (data.password) {
      updateData.passwordHash = await bcrypt.hash(data.password, 12);
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        outletId: true,
        outlet: { select: { id: true, name: true, code: true } },
        isActive: true,
        createdAt: true,
      },
    });

    await logActivity({
      userId: sessionUser.id,
      action: "USER_UPDATED",
      entity: "User",
      entityId: id,
      details: {
        name: user.name,
        changes: Object.keys(updateData).filter((k) => k !== "passwordHash"),
      },
    });

    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    return handleApiError(error, "PUT /api/users/[id]", "Gagal mengupdate user");
  }
}

// DELETE /api/users/[id] — soft delete (isActive = false)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = getSessionUserFromRequest(_request);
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

    const { id } = await params;

    const user = await prisma.user.findFirst({ where: { id, storeId: scope.storeId } });
    if (!user) {
      return NextResponse.json(
        { error: "User tidak ditemukan" },
        { status: 404 }
      );
    }

    if (id === sessionUser.id) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun Anda sendiri" },
        { status: 400 }
      );
    }
    if (user.role === "ADMIN" && user.isActive) {
      const otherActiveAdmins = await prisma.user.count({
        where: { storeId: scope.storeId, role: "ADMIN", isActive: true, id: { not: id } },
      });
      if (otherActiveAdmins === 0) {
        return NextResponse.json(
          { error: "Tidak dapat menonaktifkan Admin aktif terakhir di toko ini" },
          { status: 409 }
        );
      }
    }

    await prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    await logActivity({
      userId: sessionUser.id,
      action: "USER_DELETED",
      entity: "User",
      entityId: id,
      details: { name: user.name, email: user.email },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/users/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menonaktifkan user" },
      { status: 500 }
    );
  }
}
