import { NextRequest, NextResponse } from "next/server";
import { ActionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_MANAGER_ROLES,
  ALL_AUTHENTICATED_ROLES,
  hasRequiredRole,
} from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { resolveTenantScope } from "@/lib/tenant-scope";

// GET /api/activity-log — log dibatasi pada staf tenant yang sama
export async function GET(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, ALL_AUTHENTICATED_ROLES)) {
      return NextResponse.json(
        { error: "Role Anda tidak dapat mengakses activity log" },
        { status: 403 }
      );
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const { searchParams } = new URL(request.url);
    const canViewAllLogs = hasRequiredRole(sessionUser.role, ADMIN_MANAGER_ROLES);
    const userId = canViewAllLogs
      ? searchParams.get("userId") || undefined
      : sessionUser.id;
    const action = searchParams.get("action") || undefined;
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const page = Number(searchParams.get("page") || "1");
    const limit = Number(searchParams.get("limit") || "30");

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
    if (action && !Object.values(ActionType).includes(action as ActionType)) {
      return NextResponse.json({ error: "Filter aksi tidak valid" }, { status: 400 });
    }
    const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
    if (
      (startDate && (!DATE_ONLY.test(startDate) || !Number.isFinite(Date.parse(startDate)))) ||
      (endDate && (!DATE_ONLY.test(endDate) || !Number.isFinite(Date.parse(endDate))))
    ) {
      return NextResponse.json({ error: "Format tanggal tidak valid (YYYY-MM-DD)" }, { status: 400 });
    }

    const where = {
      ...(canViewAllLogs
        ? { user: { storeId: scope.storeId } } // isolasi tenant
        : { userId: sessionUser.id }),
      ...(userId && { userId }),
      ...(action && { action: action as ActionType }),
      ...(startDate && endDate && {
        createdAt: {
          gte: new Date(`${startDate}T00:00:00.000Z`),
          lte: new Date(`${endDate}T23:59:59.999Z`),
        },
      }),
    };

    const [logs, total] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.activityLog.count({ where }),
    ]);

    return NextResponse.json({
      data: logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/activity-log error:", error);
    return NextResponse.json({ error: "Gagal memuat activity log" }, { status: 500 });
  }
}
