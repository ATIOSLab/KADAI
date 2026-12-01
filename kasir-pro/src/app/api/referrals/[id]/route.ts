import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { SUPER_ADMIN_ROLES, hasRequiredRole } from "@/lib/rbac";
import { getSessionUserFromRequest } from "@/lib/session";
import { handleApiError } from "@/lib/api-response";

const updatePartnerSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  commissionRate: z.number().min(5).max(50).optional(),
  payoutAmount: z.number().min(10000).optional(),
  payoutNotes: z.string().max(255).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = getSessionUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasRequiredRole(sessionUser.role, SUPER_ADMIN_ROLES)) {
      return NextResponse.json(
        { error: "Hanya Super Admin yang dapat mengelola mitra referral" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const validated = updatePartnerSchema.parse(body);

    // Jika ada perintah payout komisi manual: catat payout DAN majukan
    // commissionPaid pada lead terkait dalam satu transaksi agar batch bulanan
    // tidak mencairkan komisi yang sama dua kali.
    if (validated.payoutAmount) {
      const payout = await prisma.$transaction(async (tx) => {
        const partnerLeads = await tx.referralLead.findMany({
          where: { partnerId: id, status: { not: "CHURNED" } },
          orderBy: { createdAt: "asc" },
          select: { id: true, commissionEarned: true, commissionPaid: true },
        });
        const totalUnpaid = partnerLeads.reduce(
          (sum, lead) => sum + Math.max(0, Number(lead.commissionEarned) - Number(lead.commissionPaid)),
          0
        );
        if (validated.payoutAmount! > totalUnpaid + 0.01) {
          throw new Error(`PAYOUT_EXCEEDS_UNPAID:${Math.floor(totalUnpaid)}`);
        }

        let remainingToAllocate = validated.payoutAmount!;
        for (const lead of partnerLeads) {
          if (remainingToAllocate <= 0) break;
          const unpaid = Math.max(0, Number(lead.commissionEarned) - Number(lead.commissionPaid));
          if (unpaid <= 0) continue;
          const apply = Math.min(remainingToAllocate, unpaid);
          await tx.referralLead.update({
            where: { id: lead.id },
            data: { commissionPaid: Number(lead.commissionPaid) + apply },
          });
          remainingToAllocate = Math.round((remainingToAllocate - apply) * 100) / 100;
        }

        return tx.referralPayout.create({
          data: {
            partnerId: id,
            amount: validated.payoutAmount!,
            status: "PAID",
            paidAt: new Date(),
            notes: validated.payoutNotes || "Transfer komisi referral",
          },
        });
      });

      return NextResponse.json({
        success: true,
        data: payout,
        message: "Pencairan komisi referral berhasil dicatat",
      });
    }

    // Update profil mitra
    const updated = await prisma.referralPartner.update({
      where: { id },
      data: {
        status: validated.status,
        commissionRate: validated.commissionRate,
      },
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Data mitra berhasil diperbarui",
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("PAYOUT_EXCEEDS_UNPAID:")) {
      const maxUnpaid = Number(error.message.split(":")[1] || 0);
      return NextResponse.json(
        {
          error: `Nominal pencairan melebihi komisi yang belum dibayar (maks Rp ${maxUnpaid.toLocaleString("id-ID")})`,
        },
        { status: 400 }
      );
    }
    return handleApiError(error, "PATCH /api/referrals/[id]", "Gagal memperbarui mitra referral");
  }
}
