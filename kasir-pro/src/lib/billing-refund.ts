import { prisma } from "@/lib/prisma";
import { reverseInvoiceReferral } from "@/lib/referral-engine";
import { ApiBusinessError } from "@/lib/api-response";
import { logger } from "@/lib/logger";
import { Prisma } from "@prisma/client";
import {
  planCommissionRevert,
  planSubscriptionRevert,
  type SettleReversalSnapshot,
} from "@/lib/billing-refund-plan";

// Logika perencanaan murni hidup di billing-refund-plan (bisa diuji tanpa DB).
export type {
  SettleReversalSnapshot,
  SubscriptionRevertPlan,
  CommissionRevertPlan,
} from "@/lib/billing-refund-plan";

/**
 * PEMBALIKAN EFEK SETTLE (KD-3)
 *
 * Refund tagihan WAJIB membalik seluruh efek pelunasan:
 *   (a) langganan/store subscription yang dibuat/diperpanjang SETTLE dikembalikan
 *       ke keadaan semula + periode langganan dikoreksi;
 *   (b) komisi mitra yang tercatat dibalik lewat ENTRI KOMPENSASI (bukan
 *       menghapus baris komisi asli);
 *   (c) aksi tercatat di activity log.
 * Idempoten: refund kedua atas tagihan yang sama tidak membalik dua kali.
 *
 * Perubahan efek SETTLE dilacak lewat snapshot yang dicatat di activity log saat
 * SETTLE (`details.reversal`). Snapshot dipakai untuk memulihkan angka secara
 * PERSIS; bila snapshot tidak ada (tagihan lama / pelunasan via webhook tanpa
 * aktor) dipakai pembalikan deterministik sebagai jaring pengaman.
 */

async function readSettleSnapshot(
  tx: Prisma.TransactionClient,
  invoiceId: string
): Promise<SettleReversalSnapshot | null> {
  const log = await tx.activityLog.findFirst({
    where: { action: "INVOICE_SETTLED", entity: "PaymentInvoice", entityId: invoiceId },
    orderBy: { createdAt: "desc" },
    select: { details: true },
  });
  const details = log?.details as { reversal?: SettleReversalSnapshot } | null;
  return details?.reversal ?? null;
}

export type RefundResult = {
  invoiceId: string;
  invoiceNumber: string;
  alreadyRefunded: boolean;
  reversal?: {
    subscription: Record<string, unknown>;
    commission: Record<string, unknown>;
  };
};

/**
 * Refund tagihan: balik seluruh efek SETTLE secara idempoten.
 * - Tagihan belum pernah SETTLE  -> 409 fail-aman (tidak ada yang dibalik).
 * - Tagihan sudah REFUNDED        -> sukses idempoten (tidak membalik dua kali).
 */
export async function refundInvoice(opts: {
  invoiceId: string;
  actorUserId?: string | null;
  notes?: string | null;
}): Promise<RefundResult> {
  const invoice = await prisma.paymentInvoice.findUnique({ where: { id: opts.invoiceId } });
  if (!invoice) throw new ApiBusinessError("Tagihan tidak ditemukan", 404, "NOT_FOUND");

  if (invoice.status === "REFUNDED") {
    return { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, alreadyRefunded: true };
  }
  if (invoice.status !== "SETTLED") {
    throw new ApiBusinessError(
      "Tagihan belum pernah dilunasi — tidak ada efek yang perlu dibalik",
      409,
      "INVOICE_NOT_SETTLED"
    );
  }

  const outcome = await prisma.$transaction(async (tx) => {
    // Klaim atomik: hanya satu pemanggil yang boleh membalik. Refund ganda
    // (berurutan maupun berbarengan) tidak boleh membalik dua kali.
    const claimed = await tx.paymentInvoice.updateMany({
      where: { id: invoice.id, status: "SETTLED" },
      data: { status: "REFUNDED", notes: opts.notes ?? invoice.notes },
    });
    if (claimed.count !== 1) return { claimed: false as const };

    const snapshot = await readSettleSnapshot(tx, invoice.id);

    const linked = invoice.subscriptionId
      ? await tx.storeSubscription.findUnique({ where: { id: invoice.subscriptionId } })
      : null;

    const plan = planSubscriptionRevert(snapshot, linked, invoice.paidAt, invoice.cycle);
    let subscriptionResult: Record<string, unknown> = { action: plan.kind };
    if (plan.kind === "cancel-created") {
      await tx.storeSubscription.update({
        where: { id: plan.subscriptionId },
        data: { status: "CANCELLED", expiresAt: plan.startedAt },
      });
      subscriptionResult = {
        action: plan.kind,
        subscriptionId: plan.subscriptionId,
        status: "CANCELLED",
      };
    } else if (plan.kind === "restore") {
      await tx.storeSubscription.update({
        where: { id: plan.subscriptionId },
        data: {
          tier: plan.tier,
          cycle: plan.cycle,
          status: plan.status,
          expiresAt: plan.expiresAt,
        },
      });
      subscriptionResult = {
        action: plan.kind,
        subscriptionId: plan.subscriptionId,
        tier: plan.tier,
        cycle: plan.cycle,
        status: plan.status,
        expiresAt: plan.expiresAt?.toISOString() ?? null,
      };
    } else if (plan.kind === "rollback-period") {
      await tx.storeSubscription.update({
        where: { id: plan.subscriptionId },
        data: { expiresAt: plan.expiresAt },
      });
      subscriptionResult = {
        action: plan.kind,
        subscriptionId: plan.subscriptionId,
        expiresAt: plan.expiresAt.toISOString(),
      };
    }

    // Pulihkan tier Store yang diubah SETTLE (bila snapshot tersedia).
    if (snapshot?.storeTierBefore) {
      await tx.store.update({
        where: { id: invoice.storeId },
        data: { tier: snapshot.storeTierBefore },
      });
    }

    // Balikkan komisi mitra lewat entri kompensasi (baris komisi asli tetap ada).
    const lead = invoice.referralLeadId
      ? await tx.referralLead.findUnique({
          where: { id: invoice.referralLeadId },
          select: { commissionEarned: true, subscriptionAmount: true },
        })
      : null;
    const commissionPlan = planCommissionRevert({
      referralLeadId: invoice.referralLeadId,
      commissionEarned: Number(invoice.commissionEarned),
      invoiceAmount: Number(invoice.amount),
      lead: lead
        ? {
            commissionEarned: Number(lead.commissionEarned),
            subscriptionAmount: Number(lead.subscriptionAmount),
          }
        : null,
    });
    let commissionResult: Record<string, unknown> = { applied: false };
    if (commissionPlan.applies) {
      await reverseInvoiceReferral(tx, {
        invoiceId: invoice.id,
        leadId: commissionPlan.leadId,
        commissionAmount: invoice.commissionEarned,
        subscriptionAmount: invoice.amount,
        invoiceNumber: invoice.invoiceNumber,
      });
      commissionResult = {
        applied: true,
        leadId: commissionPlan.leadId,
        compensation: commissionPlan.compensation,
        earnedAfter: commissionPlan.earnedAfter,
        subscriptionAfter: commissionPlan.subscriptionAfter,
      };
    }

    // (c) Catat aksi refund di activity log.
    if (opts.actorUserId) {
      await tx.activityLog.create({
        data: {
          userId: opts.actorUserId,
          action: "SUBSCRIPTION_UPDATED",
          entity: "PaymentInvoice",
          entityId: invoice.id,
          details: {
            event: "INVOICE_REFUNDED",
            invoiceNumber: invoice.invoiceNumber,
            storeId: invoice.storeId,
            amount: Number(invoice.amount),
            subscription: subscriptionResult,
            commission: commissionResult,
          } as Prisma.InputJsonValue,
        },
      });
    }

    return {
      claimed: true as const,
      subscription: subscriptionResult,
      commission: commissionResult,
    };
  });

  if (!outcome.claimed) {
    logger.warn("Refund tagihan: sudah dibalik oleh pemanggil lain", "billing", {
      invoiceNumber: invoice.invoiceNumber,
    });
    return { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, alreadyRefunded: true };
  }

  return {
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    alreadyRefunded: false,
    reversal: { subscription: outcome.subscription, commission: outcome.commission },
  };
}
