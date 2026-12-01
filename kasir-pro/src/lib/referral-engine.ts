import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * MESIN KOMISI REFERRAL KADAI
 * Alur: Invoice lunas -> atribusi ke ReferralLead -> komisi terakumulasi ->
 *       generatePayoutBatch (bulanan) -> ReferralPayout PENDING -> dicairkan admin.
 * Semua operasi idempotent agar cron/webhook aman dijalankan berulang.
 */

export function monthlyPeriod(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/** Atribusi komisi pada invoice yang lunas — idempotent per invoice. */
export async function attributeInvoiceToReferral(
  tx: Prisma.TransactionClient,
  args: { invoiceId: string; amount: Prisma.Decimal; storeId: string; storePhone: string | null }
): Promise<void> {
  const invoice = await tx.paymentInvoice.findUnique({
    where: { id: args.invoiceId },
    select: { referralLeadId: true, commissionEarned: true },
  });
  if (!invoice || invoice.referralLeadId) return; // sudah diatribusikan

  // Prioritas 1: lead yang sudah eksplisit terhubung ke storeId ini.
  let lead = await tx.referralLead.findFirst({
    where: { linkedStoreId: args.storeId },
    orderBy: { createdAt: "asc" },
    include: { partner: { select: { status: true, commissionRate: true } } },
  });

  // Prioritas 2: fallback nomor telepon (wajib >= 9 digit agar tidak salah cocokkan).
  if (!lead) {
    const rawDigits = args.storePhone?.replace(/[^0-9]/g, "") ?? "";
    const normalizedDigits = rawDigits.startsWith("62") ? `0${rawDigits.slice(2)}` : rawDigits;
    if (normalizedDigits.length >= 9) {
      const tail = normalizedDigits.slice(-9);
      lead = await tx.referralLead.findFirst({
        where: { phone: { contains: tail } },
        orderBy: { createdAt: "asc" },
        include: { partner: { select: { status: true, commissionRate: true } } },
      });
    }
  }
  if (!lead || lead.partner.status !== "ACTIVE") return;

  const rate = lead.partner.commissionRate.toNumber();
  const commission = args.amount.mul(rate).div(100);

  await tx.referralLead.update({
    where: { id: lead.id },
    data: {
      status: "SUBSCRIBED",
      linkedStoreId: lead.linkedStoreId ?? args.storeId,
      subscriptionAmount: { increment: args.amount },
      commissionEarned: { increment: commission },
    },
  });

  await tx.paymentInvoice.update({
    where: { id: args.invoiceId },
    data: { referralLeadId: lead.id, commissionEarned: commission },
  });
}

/**
 * Balikkan komisi mitra atas tagihan yang di-refund (KD-3).
 *
 * Jejak audit dijaga: baris komisi asli (PaymentInvoice.commissionEarned +
 * ReferralLead) TIDAK dihapus. Nilai komisi berjalan pada lead dikoreksi
 * (decrement, lantai 0), dan sebagai entri lawan dicatat ENTRI KOMPENSASI pada
 * buku payout mitra (nominal negatif) sehingga komisi awalnya ternetralkan.
 * Idempotensi dijaga pemanggil lewat klaim atomik refund tagihan.
 */
export async function reverseInvoiceReferral(
  tx: Prisma.TransactionClient,
  args: {
    invoiceId: string;
    leadId: string;
    commissionAmount: Prisma.Decimal;
    subscriptionAmount: Prisma.Decimal;
    invoiceNumber: string;
  }
): Promise<void> {
  const lead = await tx.referralLead.findUnique({
    where: { id: args.leadId },
    select: { partnerId: true, commissionEarned: true, subscriptionAmount: true },
  });
  if (!lead) return;

  const earnedAfter = Math.max(0, round2(Number(lead.commissionEarned) - Number(args.commissionAmount)));
  const subscriptionAfter = Math.max(
    0,
    round2(Number(lead.subscriptionAmount) - Number(args.subscriptionAmount))
  );

  await tx.referralLead.update({
    where: { id: args.leadId },
    data: { commissionEarned: earnedAfter, subscriptionAmount: subscriptionAfter },
  });

  // Entri kompensasi (bukan hapus baris): menetralkan komisi yang tercatat.
  await tx.referralPayout.create({
    data: {
      partnerId: lead.partnerId,
      amount: Number(args.commissionAmount) * -1,
      period: `KOMPENSASI-${args.invoiceNumber}`,
      status: "PENDING",
      notes: `Kompensasi pembalikan komisi atas refund tagihan ${args.invoiceNumber}`,
    },
  });
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Hitung nilai payout periode ini setelah tambahan komisi baru.
 *
 * Payout bulanan bersifat akumulatif: komisi mitra yang sudah menunggu dibayar
 * tidak boleh hilang hanya karena ada komisi baru di periode yang sama. Nilai
 * lama dipakai kembali, bukan ditimpa.
 */
export function akumulasiPayout(amountSebelumnya: number | null | undefined, tambahan: number): number {
  const lama = Number(amountSebelumnya ?? 0);
  return Math.round((Math.max(0, lama) + Math.max(0, tambahan)) * 100) / 100;
}

/** Buat batch payout bulanan per mitra aktif — idempotent (unik partner+period). */
export async function generatePayoutBatch(period: string = monthlyPeriod()): Promise<{
  generated: number;
  totalAmount: number;
  partners: number;
}> {
  const leads = await prisma.referralLead.findMany({
    where: { status: { not: "CHURNED" } },
    select: {
      id: true,
      partnerId: true,
      commissionEarned: true,
      commissionPaid: true,
      partner: { select: { status: true } },
    },
  });

  const byPartner = new Map<string, { pending: number; leadIds: { id: string; earned: number }[] }>();
  for (const lead of leads) {
    if (lead.partner.status !== "ACTIVE") continue;
    const diff = lead.commissionEarned.toNumber() - lead.commissionPaid.toNumber();
    if (diff <= 0) continue;
    const group = byPartner.get(lead.partnerId) ?? { pending: 0, leadIds: [] };
    group.pending += diff;
    group.leadIds.push({ id: lead.id, earned: lead.commissionEarned.toNumber() });
    byPartner.set(lead.partnerId, group);
  }

  let generated = 0;
  let totalAmount = 0;
  for (const [partnerId, group] of byPartner) {
    // Cek awal agar payout periode yang sudah final (PAID/REJECTED) langsung dilewati.
    const existing = await prisma.referralPayout.findUnique({
      where: { partnerId_period: { partnerId, period } },
    });
    if (existing && existing.status !== "PENDING") continue;

    // Transaksi atomik per mitra: dua panggilan cron/admin berbarengan tidak
    // boleh menggandakan payout atas komisi yang sama.
    const committed = await prisma.$transaction(async (tx) => {
      const existingInTx = await tx.referralPayout.findUnique({
        where: { partnerId_period: { partnerId, period } },
      });
      if (existingInTx && existingInTx.status !== "PENDING") return 0; // payout periode tsb sudah final

      let claimedPending = 0;
      for (const { id } of group.leadIds) {
        const fresh = await tx.referralLead.findUnique({
          where: { id },
          select: { commissionEarned: true, commissionPaid: true },
        });
        if (!fresh) continue;
        const diff = fresh.commissionEarned.toNumber() - fresh.commissionPaid.toNumber();
        if (diff <= 0) continue;

        const claim = await tx.referralLead.updateMany({
          where: { id, commissionPaid: fresh.commissionPaid },
          data: { commissionPaid: fresh.commissionEarned },
        });
        if (claim.count === 1) {
          claimedPending += diff;
        }
      }

      if (claimedPending <= 0) return 0;

      // Payout periode ini akumulatif: tambahan komisi baru menambah nilai yang
      // masih menunggu dibayar, bukan menggantikannya.
      const nilaiPeriode = akumulasiPayout(
        existingInTx?.amount ? Number(existingInTx.amount) : 0,
        claimedPending
      );

      await tx.referralPayout.upsert({
        where: { partnerId_period: { partnerId, period } },
        create: { partnerId, amount: nilaiPeriode, period, status: "PENDING" },
        update: { amount: nilaiPeriode, status: "PENDING" },
      });

      return claimedPending;
    });

    if (committed > 0) {
      generated += 1;
      totalAmount += committed;
    }
  }

  return { generated, totalAmount, partners: byPartner.size };
}
