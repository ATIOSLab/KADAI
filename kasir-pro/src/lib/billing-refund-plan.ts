import { CYCLE_MONTHS } from "@/lib/pricing";
import type {
  BillingCycle,
  SubscriptionStatus,
  SubscriptionTier,
} from "@prisma/client";

/**
 * PEMBALIKAN EFEK SETTLE (KD-3) — logika perencanaan MURNI.
 *
 * Modul ini sengaja bebas dari Prisma/Next agar perencanaan pembalikan dapat
 * diuji sebagai perilaku (tanpa DB). Eksekusi di DB ada di `billing-refund.ts`.
 *
 * Refund tagihan WAJIB membalik seluruh efek pelunasan:
 *   (a) langganan/store subscription yang dibuat/diperpanjang SETTLE dikembalikan
 *       ke keadaan semula + periode langganan dikoreksi;
 *   (b) komisi mitra yang tercatat dibalik lewat ENTRI KOMPENSASI (bukan
 *       menghapus baris komisi asli).
 */

/** Snapshot keadaan sebelum SETTLE, ditulis di activity log saat pelunasan. */
export type SettleReversalSnapshot = {
  storeTierBefore: SubscriptionTier | null;
  subscriptionBefore: {
    id: string;
    tier: SubscriptionTier;
    cycle: BillingCycle;
    status: SubscriptionStatus;
    startedAt: string;
    expiresAt: string | null;
  } | null;
};

/** Rencana pembalikan langganan (pure — tanpa efek samping agar mudah diuji). */
export type SubscriptionRevertPlan =
  | { kind: "none" }
  | { kind: "cancel-created"; subscriptionId: string; startedAt: Date }
  | {
      kind: "restore";
      subscriptionId: string;
      tier: SubscriptionTier;
      cycle: BillingCycle;
      status: SubscriptionStatus;
      expiresAt: Date | null;
    }
  | { kind: "rollback-period"; subscriptionId: string; expiresAt: Date };

// Toleransi deteksi "langganan dibuat oleh SETTLE ini": SETTLE menulis
// startedAt dan paidAt pada saat yang (hampir) sama.
const CREATED_TOLERANCE_MS = 5000;

/** Sama dengan billing-service.addMonths (tanggal digeser sejumlah bulan). */
export function shiftMonths(date: Date, months: number): Date {
  const next = new Date(date.getTime());
  next.setMonth(next.getMonth() + months);
  return next;
}

/**
 * Tentukan cara membalikkan langganan akibat SETTLE.
 * - snapshot ada & dulu tidak ada langganan aktif  -> batalkan langganan baru
 * - snapshot ada & dulu ada langganan aktif        -> pulihkan tier/cycle/status/periode persis
 * - snapshot tidak ada (fallback)                  -> deteksi created vs extend,
 *   lalu koreksi periode dengan mengurangi siklus tagihan.
 */
export function planSubscriptionRevert(
  snapshot: SettleReversalSnapshot | null,
  linked: { id: string; startedAt: Date; expiresAt: Date | null } | null,
  paidAt: Date | null,
  cycle: BillingCycle
): SubscriptionRevertPlan {
  if (!linked) return { kind: "none" };

  if (snapshot) {
    const before = snapshot.subscriptionBefore;
    if (!before) {
      // SETTLE menciptakan langganan — kembalikan ke "tidak ada langganan aktif".
      return { kind: "cancel-created", subscriptionId: linked.id, startedAt: linked.startedAt };
    }
    return {
      kind: "restore",
      subscriptionId: linked.id,
      tier: before.tier,
      cycle: before.cycle,
      status: before.status,
      expiresAt: before.expiresAt ? new Date(before.expiresAt) : null,
    };
  }

  const createdBySettle =
    paidAt != null &&
    Math.abs(linked.startedAt.getTime() - paidAt.getTime()) < CREATED_TOLERANCE_MS;
  if (createdBySettle) {
    return { kind: "cancel-created", subscriptionId: linked.id, startedAt: linked.startedAt };
  }

  const base = linked.expiresAt ?? linked.startedAt;
  return {
    kind: "rollback-period",
    subscriptionId: linked.id,
    expiresAt: shiftMonths(base, -CYCLE_MONTHS[cycle]),
  };
}

/** Rencana pembalikan komisi mitra (pure). */
export type CommissionRevertPlan =
  | { applies: false }
  | {
      applies: true;
      leadId: string;
      earnedAfter: number;
      subscriptionAfter: number;
      compensation: number;
    };

export function planCommissionRevert(args: {
  referralLeadId: string | null;
  commissionEarned: number;
  invoiceAmount: number;
  lead: { commissionEarned: number; subscriptionAmount: number } | null;
}): CommissionRevertPlan {
  if (!args.referralLeadId || !args.lead || args.commissionEarned <= 0) {
    return { applies: false };
  }
  return {
    applies: true,
    leadId: args.referralLeadId,
    earnedAfter: Math.max(0, round2(args.lead.commissionEarned - args.commissionEarned)),
    subscriptionAfter: Math.max(0, round2(args.lead.subscriptionAmount - args.invoiceAmount)),
    compensation: round2(args.commissionEarned),
  };
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
