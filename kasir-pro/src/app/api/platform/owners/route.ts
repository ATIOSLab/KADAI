import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity-logger";
import { SUPER_ADMIN_ROLES, hasRequiredRole } from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { handleApiError, jsonOk, jsonError } from "@/lib/api-response";
import { ownerCreateSchema } from "@/lib/validators/platform";
import { CYCLE_MONTHS } from "@/lib/pricing";
import { ActionType } from "@prisma/client";

const ownerSelect = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  avatar: true,
  storeId: true,
  store: { select: { id: true, name: true, tier: true, businessType: true } },
} as const;

// GET /api/platform/owners — daftar seluruh akun OWNER (role ADMIN) lintas tenant
export async function GET(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) return jsonError("Unauthorized", 401);
    if (!hasRequiredRole(sessionUser.role, SUPER_ADMIN_ROLES)) {
      return jsonError("Hanya Super Admin yang dapat mengelola akun owner", 403);
    }

    const storeId = request.nextUrl.searchParams.get("storeId");
    const includeInactive = request.nextUrl.searchParams.get("includeInactive") === "true";

    const owners = await prisma.user.findMany({
      where: {
        role: "ADMIN",
        isDemo: false, // akun hasil demo-seeder tidak ditampilkan sebagai owner asli
        ...(storeId ? { storeId } : {}),
        ...(includeInactive ? {} : { isActive: true }),
      },
      select: ownerSelect,
      orderBy: { createdAt: "desc" },
    });

    // Fokus platform = kelola OWNER; info tenant (store) hanya sebagai keterangan.
    // storeCount: jumlah tenant yang dikelola owner (skema saat ini 0 atau 1).
    const data = owners.map((owner) => ({
      ...owner,
      storeCount: owner.storeId ? 1 : 0,
    }));

    return jsonOk(data);
  } catch (error) {
    return handleApiError(error, "GET /api/platform/owners", "Gagal memuat daftar owner");
  }
}

// POST /api/platform/owners — onboarding owner: akun owner baru (+ tenant/Store baru opsional)
export async function POST(request: NextRequest) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) return jsonError("Unauthorized", 401);
    if (!hasRequiredRole(sessionUser.role, SUPER_ADMIN_ROLES)) {
      return jsonError("Hanya Super Admin yang dapat membuat akun owner", 403);
    }

    const body = ownerCreateSchema.parse(await request.json());

    if (body.storeId && body.newStore) {
      return jsonError("Pilih salah satu: storeId (tenant existing) atau newStore (tenant baru)", 400);
    }
    if (!body.storeId && !body.newStore) {
      return jsonError("Wajib mengisi storeId atau newStore", 400);
    }

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      return jsonError("Email sudah terdaftar", 409);
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const supervisorPinHash = body.supervisorPin
      ? await bcrypt.hash(body.supervisorPin, 10)
      : null;

    let storeId: string;
    let createdStoreName: string | null = null;

    const owner = await prisma.$transaction(async (tx) => {
      let resolvedStoreId: string;
      let defaultOutletId: string | null = null;

      if (body.newStore) {
        const bt = body.newStore.businessType;
        const defaultCosting = bt === "PHARMACY" ? "FEFO" : "FIFO";
        const defaultKitchenWorkflow =
          bt === "FNB_CAFE" || bt === "FNB_RESTAURANT" || bt === "CATERING"
            ? "KITCHEN_DISPATCH"
            : "DIRECT_SERVE";

        const store = await tx.store.create({
          data: {
            name: body.newStore.name,
            businessType: bt,
            tier: body.newStore.tier,
            costingMethod: defaultCosting,
            kitchenWorkflow: defaultKitchenWorkflow,
            taxStatus: "NON_PKP",
            taxType: "NONE",
            taxRate: 0,
            serviceChargeRate: 0,
          },
        });
        resolvedStoreId = store.id;
        createdStoreName = store.name;

        const now = new Date();
        const expiresAt = new Date(now.getTime());
        expiresAt.setMonth(expiresAt.getMonth() + CYCLE_MONTHS[body.newStore.cycle]);
        await tx.storeSubscription.create({
          data: {
            storeId: store.id,
            tier: body.newStore.tier,
            cycle: body.newStore.cycle,
            status: "ACTIVE",
            startedAt: now,
            expiresAt,
          },
        });

        // Buat cabang utama awal dengan default aman (pajak 0% opt-in, costing sesuai jenis usaha)
        const outletCode = `MAIN-${store.id.slice(-6).toUpperCase()}`;
        const mainOutlet = await tx.outlet.create({
          data: {
            name: `${store.name} (Pusat)`,
            code: outletCode,
            isMain: true,
            isActive: true,
            outletType: "FULL_SERVICE_STORE",
            costingMethod: defaultCosting,
            kitchenWorkflow: defaultKitchenWorkflow,
            taxType: "NONE",
            taxRate: 0,
            serviceChargeRate: 0,
            storeId: store.id,
          },
          select: { id: true },
        });
        defaultOutletId = mainOutlet.id;
      } else {
        const store = await tx.store.findFirst({
          where: { id: body.storeId!, isDemo: false },
          select: { id: true },
        });
        if (!store) {
          throw new Error("TENANT_NOT_FOUND");
        }
        resolvedStoreId = store.id;
      }

      storeId = resolvedStoreId;

      return tx.user.create({
        data: {
          name: body.name,
          email: body.email.trim().toLowerCase(),
          passwordHash,
          supervisorPin: supervisorPinHash,
          role: "ADMIN", // akun owner — SUPER_ADMIN tidak dapat dibuat dari endpoint ini
          storeId: resolvedStoreId,
          outletId: defaultOutletId,
        },
        select: { id: true, name: true, email: true, role: true, storeId: true, createdAt: true },
      });
    });

    await logActivity({
      userId: sessionUser.id,
      action: ActionType.OWNER_CREATED,
      entity: "User",
      entityId: owner.id,
      details: { name: owner.name, email: owner.email, storeId: storeId!, createdStoreName },
    });

    return jsonOk(owner, "Akun owner berhasil dibuat", 201);
  } catch (error) {
    if (error instanceof Error && error.message === "TENANT_NOT_FOUND") {
      return jsonError("Tenant (store) tidak ditemukan", 404);
    }
    return handleApiError(error, "POST /api/platform/owners", "Gagal membuat akun owner");
  }
}
