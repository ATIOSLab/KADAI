import type { CateringStatus, PaymentType } from "@prisma/client";
import { statusColorClasses } from "@/lib/status-colors";

/**
 * Domain booking catering — fungsi murni tanpa I/O, agar aturan bisnis bisa
 * diuji langsung dan dipakai konsisten oleh route handler.
 */

export const CATERING_STATUSES = [
  "BOOKED",
  "CONFIRMED",
  "IN_PRODUCTION",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly CateringStatus[];

export const CATERING_STATUS_LABELS: Record<CateringStatus, string> = {
  BOOKED: "Dipesan",
  CONFIRMED: "Disetujui",
  IN_PRODUCTION: "Diproduksi",
  DELIVERED: "Terkirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

/**
 * Warna chip status — DITURUNKAN dari modul kanonik `@/lib/status-colors`
 * (R-070). Tidak ada lagi peta warna ke-4 di sini; tiap status hanya menunjuk
 * varian kanonik sehingga tidak mungkin menyimpang dari badge lain.
 */
export const CATERING_STATUS_STYLES: Record<CateringStatus, string> = {
  BOOKED: statusColorClasses("slateStrong"),
  CONFIRMED: statusColorClasses("info"),
  IN_PRODUCTION: statusColorClasses("warning"),
  DELIVERED: statusColorClasses("indigo"),
  COMPLETED: statusColorClasses("success"),
  CANCELLED: `${statusColorClasses("roseSoft")} line-through`,
};

/** Matriks transisi sah. Komplit/selesai dan batal adalah terminal. */
const CATERING_TRANSITIONS: Record<CateringStatus, readonly CateringStatus[]> = {
  BOOKED: ["CONFIRMED", "IN_PRODUCTION", "CANCELLED"],
  CONFIRMED: ["IN_PRODUCTION", "CANCELLED"],
  IN_PRODUCTION: ["DELIVERED", "CANCELLED"],
  DELIVERED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionCateringStatus(
  from: CateringStatus,
  to: CateringStatus
): boolean {
  if (from === to) return true;
  return CATERING_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Sisa tagihan = total - akumulasi yang sudah diterima (DP + cicilan). */
export function cateringRemaining(
  total: number | string,
  paid: number | string | null | undefined
): number {
  const t = Number(total) || 0;
  const p = Number(paid) || 0;
  const sisa = t - p;
  return sisa < 0 ? 0 : sisa;
}

export function isCateringPaidInFull(
  total: number | string,
  paid: number | string | null | undefined
): boolean {
  return cateringRemaining(total, paid) <= 0;
}

/** Metode uang masuk yang sah untuk buku kas DP/cicilan (piutang tidak pernah sah). */
export const CATERING_PAYMENT_METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "QRIS",
  "E_WALLET",
] as const satisfies readonly PaymentType[];
