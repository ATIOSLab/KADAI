import { NextRequest, NextResponse } from "next/server";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { resolveBusinessTimezone } from "@/lib/business-timezone";
import { getServerSessionUser } from "@/lib/session";
import { resolveTenantScope } from "@/lib/tenant-scope";
import { FINANCE_ROLES, hasRequiredRole } from "@/lib/rbac";
import { describeEffectiveTaxProfile } from "@/lib/tax-labels";
import { calculateGrossProfit, calculateNetRevenue } from "@/lib/pricing-rates";
import { requireTenantCapability } from "@/lib/tenant-capabilities";

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getServerSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasRequiredRole(sessionUser.role, FINANCE_ROLES)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const scope = await resolveTenantScope(sessionUser);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.message }, { status: scope.status });
    }

    const capCheck = await requireTenantCapability(scope.storeId, "taxReport");
    if (!capCheck.allowed) {
      return NextResponse.json(
        { error: capCheck.message, code: capCheck.code },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    // Zona waktu toko: tahun buku & bulan penjualan tidak boleh mengikuti jam
    // server (UTC) - penjualan 01:00 WIB tanggal 1 akan jatuh ke bulan sebelumnya.
    const timezone = await resolveBusinessTimezone();
    const rawYear = searchParams.get("year");
    const year = rawYear
      ? Number(rawYear)
      : Number(formatInTimeZone(new Date(), timezone, "yyyy"));
    if (!Number.isSafeInteger(year) || year < 2000 || year > 2100) {
      return NextResponse.json(
        { error: "Tahun pajak tidak valid (2000–2100)" },
        { status: 400 }
      );
    }
    const outletId = searchParams.get("outletId");

    const startOfYear = fromZonedTime(`${year}-01-01T00:00:00.000`, timezone);
    const endOfYear = new Date(
      fromZonedTime(`${year + 1}-01-01T00:00:00.000`, timezone).getTime() - 1
    );

    // Fetch all sales for this year (termasuk tenant tanpa cabang yang hanya punya storeId)
    const sales = await prisma.sale.findMany({
      where: {
        isVoided: false,
        OR: [{ storeId: scope.storeId }, { outlet: { storeId: scope.storeId } }],
        ...(outletId && outletId !== "ALL" ? { outletId } : {}),
        createdAt: { gte: startOfYear, lte: endOfYear },
      },
      select: {
        id: true,
        subtotal: true,
        serviceCharge: true,
        taxAmount: true,
        totalAmount: true,
        totalCost: true,
        grossProfit: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    });

    // Tarif yang benar-benar ditagih kasir disimpan di Outlet (halaman Cabang),
    // bukan di Store. Rekap pajak dulu membaca Store (default NONE) sehingga
    // menampilkan "Pajak Terpungut (NONE)" padahal struk memungut PB1 10%.
    const outlets = await prisma.outlet.findMany({
      where: {
        storeId: scope.storeId,
        ...(outletId && outletId !== "ALL" ? { id: outletId } : {}),
      },
      select: { taxType: true, taxRate: true, serviceChargeRate: true },
    });
    const taxProfile = describeEffectiveTaxProfile(
      outlets.map((o) => ({ taxType: o.taxType, taxRate: Number(o.taxRate) }))
    );

    // Fetch store tax profile (tenant pemanggil) - fallback bila belum ada cabang
    const store = await prisma.store.findUnique({
      where: { id: scope.storeId },
    });

    // Group by month (0-11)
    const monthlySummary = Array.from({ length: 12 }, (_, i) => {
      const monthNames = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
      ];

      return {
        monthIndex: i + 1,
        monthName: monthNames[i],
        transactionCount: 0,
        grossRevenue: 0, // Omzet Bruto
        serviceCharge: 0,
        taxCollected: 0, // PB1 / PPN
        totalHPP: 0,
        grossProfit: 0,
        pphFinal: 0, // 0.5% PP 55/2022
      };
    });

    let cumulativeGrossRevenue = 0;
    const WP_OP_EXEMPTION_THRESHOLD = 500_000_000; // Rp 500 Juta khusus WP Orang Pribadi (PP 55/2022 Pasal 60)
    const legalEntityType = store?.legalEntityType ?? "PERORANGAN";
    const ptkpEligible = legalEntityType === "PERORANGAN";
    // PP 20/2026 (revisi PP 55/2022): PPh Final 0,5% difokuskan ke WP Orang Pribadi,
    // PT Perorangan, dan Koperasi; CV/Firma/PT umum memerlukan verifikasi ahli pajak.
    const pphFinalAutoEligible =
      legalEntityType === "PERORANGAN" ||
      legalEntityType === "PT_PERORANGAN" ||
      legalEntityType === "KOPERASI";
    const pphSchemeNote = ptkpEligible
      ? "Estimasi indikatif WP Orang Pribadi: bagian omzet sampai Rp500 juta/tahun tidak dikenai PPh Final 0,5% (PP 55/2022 & PP 20/2026). Hanya berdasarkan data POS KADAI."
      : pphFinalAutoEligible
        ? `Estimasi indikatif badan usaha (${legalEntityType}): tidak memperoleh pembebasan omzet Rp500 juta (tarif 0,5% dihitung sejak rupiah pertama bila memenuhi syarat omzet ≤ Rp4,8M & masa berlaku).`
        : `Badan usaha (${legalEntityType}) tidak memperoleh pembebasan Rp500 juta dan kelayakan PPh Final 0,5% dapat dibatasi (PP 20/2026). Gunakan angka ini sebatas simulasi dan verifikasi dengan konsultan pajak/KPP.`;

    for (const sale of sales) {
      const monthIdx = Number(formatInTimeZone(sale.createdAt, timezone, "M")) - 1;
      const srv = Number(sale.serviceCharge);
      const tax = Number(sale.taxAmount);
      const hpp = Number(sale.totalCost);
      // Peredaran bruto & laba kotor kanonik (KD-1/KD-2) memakai helper yang
      // sama dengan penyimpanan, KPI, dan grafik. Mode pajak inklusif: PB1 yang
      // terkandung di dalam harga ikut dikeluarkan dari peredaran bruto; service
      // charge tetap termasuk karena pendapatan jasa. Pembulatan tunai sudah
      // termuat di totalAmount (uang yang diterima).
      const gross = Number(calculateNetRevenue(sale));
      const profit = Number(calculateGrossProfit(sale, hpp));

      monthlySummary[monthIdx].transactionCount += 1;
      monthlySummary[monthIdx].grossRevenue += gross;
      monthlySummary[monthIdx].serviceCharge += srv;
      monthlySummary[monthIdx].taxCollected += tax;
      monthlySummary[monthIdx].totalHPP += hpp;
      monthlySummary[monthIdx].grossProfit += profit;
    }

    // Hitung estimasi indikatif PPh Final 0,5% sesuai bentuk badan usaha:
    // - PERORANGAN (WP OP): pembebasan Rp500 juta/tahun kumulatif.
    // - Badan Usaha (PT/CV/Koperasi/PT Perorangan/dll): TANPA pembebasan Rp500 juta.
    for (const m of monthlySummary) {
      cumulativeGrossRevenue += m.grossRevenue;
      if (ptkpEligible) {
        if (cumulativeGrossRevenue > WP_OP_EXEMPTION_THRESHOLD) {
          const taxableAmount = Math.min(
            m.grossRevenue,
            cumulativeGrossRevenue - WP_OP_EXEMPTION_THRESHOLD
          );
          m.pphFinal = Math.round(taxableAmount * 0.005);
        } else {
          m.pphFinal = 0;
        }
      } else {
        m.pphFinal = Math.round(m.grossRevenue * 0.005);
      }
    }

    const totals = monthlySummary.reduce(
      (acc, m) => {
        acc.totalGrossRevenue += m.grossRevenue;
        acc.totalTaxCollected += m.taxCollected;
        acc.totalServiceCharge += m.serviceCharge;
        acc.totalHPP += m.totalHPP;
        acc.totalGrossProfit += m.grossProfit;
        acc.totalPphFinal += m.pphFinal;
        return acc;
      },
      {
        totalGrossRevenue: 0,
        totalTaxCollected: 0,
        totalServiceCharge: 0,
        totalHPP: 0,
        totalGrossProfit: 0,
        totalPphFinal: 0,
      }
    );

    return NextResponse.json({
      year,
      store: {
        name: store?.name || "KADAI Indonesia",
        taxType: taxProfile.taxType,
        taxRate: taxProfile.rate,
        taxLabel: taxProfile.label,
        taxProfileMixed: taxProfile.mixed,
        taxStatus: store?.taxStatus ?? "NON_PKP",
        legalEntityType,
        ptkpEligible,
        pphFinalAutoEligible,
        pphSchemeNote,
        isEstimateOnly: true,
      },
      summary: monthlySummary,
      totals,
    });
  } catch (error) {
    console.error("GET /api/finance/tax-summary error:", error);
    return NextResponse.json(
      { error: "Gagal memuat rekapitulasi pajak & SAK EMKM" },
      { status: 500 }
    );
  }
}
