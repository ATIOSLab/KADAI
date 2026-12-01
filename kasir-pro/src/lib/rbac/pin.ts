import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { checkRateLimit } from "@/lib/security";

export async function verifySupervisorPin(
  pin: string,
  clientIp?: string,
  /** Tenant pemanggil (wajib, fail-closed). Tanpa ini PIN supervisor tenant lain ikut berlaku. */
  storeId?: string | null,
  actorUserId?: string | null
): Promise<{
  valid: boolean;
  supervisor?: { id: string; name: string; role: string };
  error?: string;
}> {
  if (!/^\d{6,8}$/.test(pin)) {
    return { valid: false, error: "PIN harus berupa 6-8 digit angka" };
  }

  if (!storeId || !storeId.trim()) {
    return { valid: false, error: "Tenant tidak valid untuk verifikasi PIN" };
  }

  // A07: Rate limit PIN attempts — per IP dan per (tenant, actor) agar rotasi X-Forwarded-For tidak bisa bypass
  const ipLimitKey = `pin:${clientIp || "unknown"}`;
  const ipRateLimit = checkRateLimit(ipLimitKey, 10, 10 * 60 * 1000, 30 * 60 * 1000);
  if (!ipRateLimit.allowed) {
    return {
      valid: false,
      error: ipRateLimit.locked
        ? `Terlalu banyak percobaan PIN. Coba lagi dalam ${Math.ceil(ipRateLimit.retryAfterSeconds / 60)} menit.`
        : "Terlalu banyak percobaan PIN.",
    };
  }
  if (actorUserId) {
    const userLimitKey = `pin:user:${storeId}:${actorUserId}`;
    const userRateLimit = checkRateLimit(userLimitKey, 10, 10 * 60 * 1000, 30 * 60 * 1000);
    if (!userRateLimit.allowed) {
      return {
        valid: false,
        error: userRateLimit.locked
          ? `Terlalu banyak percobaan PIN. Coba lagi dalam ${Math.ceil(userRateLimit.retryAfterSeconds / 60)} menit.`
          : "Terlalu banyak percobaan PIN.",
      };
    }
  }

  // Find all active managers and admins strictly within the caller's tenant
  const supervisors = await prisma.user.findMany({
    where: {
      role: { in: ["ADMIN", "MANAGER"] },
      isActive: true,
      storeId,
    },
    select: {
      id: true,
      name: true,
      role: true,
      supervisorPin: true,
    },
  });

  if (supervisors.length === 0) {
    return { valid: false, error: "Tidak ada Supervisor / Admin yang aktif" };
  }

  // A07: Removed default PIN "123456" fallback — supervisors MUST set a PIN
  // Check each supervisor's PIN
  for (const s of supervisors) {
    if (s.supervisorPin) {
      const match = await bcrypt.compare(pin, s.supervisorPin);
      if (match) {
        return {
          valid: true,
          supervisor: { id: s.id, name: s.name, role: s.role },
        };
      }
    }
  }

  // A09: Log failed PIN attempt
  console.warn(`[SECURITY] Failed supervisor PIN attempt: ip=${clientIp || "unknown"}`);

  return { valid: false, error: "PIN Supervisor salah atau belum disetel" };
}
