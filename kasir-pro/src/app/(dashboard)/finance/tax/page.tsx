"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Scale,
  Download,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { ErrorState } from "@/components/shared/error-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";

interface MonthlyData {
  monthIndex: number;
  monthName: string;
  transactionCount: number;
  grossRevenue: number;
  serviceCharge: number;
  taxCollected: number;
  totalHPP: number;
  grossProfit: number;
  pphFinal: number;
}

export default function TaxSummaryPage() {
  const currentYear = new Date().getFullYear();
  const availableYears = [currentYear + 1, currentYear, currentYear - 1, currentYear - 2, currentYear - 3];
  const [year, setYear] = useState(currentYear);
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>("ALL");
  const [outletsError, setOutletsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<{
    summary: MonthlyData[];
    totals: any;
    store: any;
  } | null>(null);

  useEffect(() => {
    // Daftar cabang untuk filter; bila gagal, jangan biarkan dropdown hilang
    // tanpa penjelasan - tandai di UI + catat di log.
    // apiFetch sudah melempar ApiError untuk balasan HTTP gagal (mis. 500 JSON),
    // jadi kegagalan tidak pernah disamarkan sebagai "tidak ada cabang".
    apiFetch<{ data: any[] }>("/api/outlets")
      .then((d) => {
        if (d.data) setOutlets(d.data);
        setOutletsError(false);
      })
      .catch((error) => {
        setOutletsError(true);
        console.warn("[pajak] gagal memuat daftar cabang untuk filter", error);
      });
  }, []);

  const fetchTaxData = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const outletParam = selectedOutletId !== "ALL" ? `&outletId=${selectedOutletId}` : "";
      const json = await apiFetch<any>(`/api/finance/tax-summary?year=${year}${outletParam}`);
      setData(json);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Terjadi kesalahan jaringan";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [year, selectedOutletId]);

  useEffect(() => {
    fetchTaxData();
  }, [fetchTaxData]);

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Keuangan & Analitik"
        title="Rekap Pajak Transaksi & Estimasi PPh"
        description="Ringkasan peredaran bruto POS, titipan pajak transaksi (PBJT/PPN), dan simulasi indikatif PPh UMKM."
        icon={Scale}
      >
        <div className="flex flex-wrap items-center gap-2">
          {outlets.length > 0 && (
            <div className="w-44 sm:w-52">
              <Select value={selectedOutletId} onValueChange={setSelectedOutletId}>
                <SelectTrigger aria-label="Pilih cabang laporan pajak" className="h-10 text-xs font-semibold">
                  <SelectValue placeholder="Pilih Cabang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Cabang (Konsolidasi)</SelectItem>
                  {outlets.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name} {o.isMain ? "(Pusat)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {outletsError && (
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
              Daftar cabang gagal dimuat — rekap ditampilkan untuk seluruh cabang
            </span>
          )}

          <div className="w-40">
            <Select
              value={String(year)}
              onValueChange={(val) => setYear(Number(val))}
            >
              <SelectTrigger aria-label="Pilih tahun pajak" className="h-10 text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map((yr) => (
                  <SelectItem key={yr} value={String(yr)}>
                    Tahun Pajak {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={() => window.print()}
            variant="outline"
            className="h-10 font-semibold text-xs whitespace-nowrap"
          >
            <Download className="size-3.5" /> Cetak Rekap Pajak
          </Button>
        </div>
      </PageHeader>

      {loadError && !loading && (
        <ErrorState compact message={loadError} onRetry={fetchTaxData} retryLabel="Muat Ulang" />
      )}

      {/* KPI Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title={`Peredaran Bruto / DPP (${year})`}
            value={`Rp ${data.totals.totalGrossRevenue.toLocaleString("id-ID")}`}
            description="Subtotal + service charge; PB1 dikecualikan"
            badge="DPP"
            badgeVariant="default"
          />

          <StatCard
            title={`Pajak Terpungut (${data.store.taxLabel ?? data.store.taxType})`}
            value={`Rp ${data.totals.totalTaxCollected.toLocaleString("id-ID")}`}
            description={
              data.store.taxProfileMixed
                ? "Titipan pajak — tarif cabang berbeda, periksa pengaturan"
                : "Titipan Pajak Terhitung"
            }
            badge="Pajak"
            badgeVariant="neutral"
          />

          <StatCard
            title="Total HPP FIFO Persediaan"
            value={`Rp ${data.totals.totalHPP.toLocaleString("id-ID")}`}
            description="Biaya Pokok Riil Bahan/Barang"
            badge="HPP"
            badgeVariant="danger"
          />

          <StatCard
            title="Estimasi PPh Final 0,5%"
            value={`Rp ${data.totals.totalPphFinal.toLocaleString("id-ID")}`}
            description={
              data.store.ptkpEligible
                ? data.totals.totalGrossRevenue <= 500_000_000
                  ? "WP OP: di bawah batas Rp500 juta/tahun (estimasi)"
                  : "WP OP: 0,5% atas omzet di atas Rp500 juta (estimasi)"
                : `Badan Usaha (${data.store.legalEntityType}): tanpa batas Rp500 juta — verifikasi konsultan pajak`
            }
            badge="Simulasi"
            badgeVariant="warning"
          />
        </div>
      )}

      {/* Disclaimer Regulasi Transparan */}
      {data && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
          <p className="font-bold">Catatan Kepatuhan & Batasan Data POS</p>
          <p className="leading-relaxed">
            {data.store.pphSchemeNote} Rekap ini hanya merangkum transaksi pada KADAI dan{" "}
            <strong>bukan laporan keuangan resmi SAK EMKM</strong> (yang memerlukan Neraca, Laba Rugi komprehensif, dan CALK)
            maupun ketetapan pajak resmi DJP/Pemda.
          </p>
        </div>
      )}

      {/* Monthly Breakdown Table */}
      <Card className="border border-border shadow-sm bg-card overflow-hidden">
        <CardHeader className="border-b border-border/60 pb-3">
          <CardTitle className="text-base font-bold flex items-center justify-between">
            <span>Ringkasan Peredaran Bruto Bulanan (Januari - Desember {year})</span>
            <Badge variant="outline" className="font-bold text-xs">
              Estimasi Data POS
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4">
              <TableSkeleton rows={6} cols={7} />
            </div>
          ) : (
            <div className="neo-table overflow-x-auto">
              <table className="w-full text-xs text-left">
              <thead className="bg-muted/50 border-b border-border font-black text-muted-foreground uppercase text-[10px]">
                <tr>
                  <th className="p-3">Bulan</th>
                  <th className="p-3 text-center">Transaksi</th>
                  <th className="p-3 text-right">Omzet Bruto</th>
                  <th className="p-3 text-right">Pajak (PB1/PPN)</th>
                  <th className="p-3 text-right">HPP FIFO</th>
                  <th className="p-3 text-right">Laba Kotor</th>
                  <th className="p-3 text-right">PPh Final 0.5%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-medium">
                {data?.summary.map((m) => (
                  <tr key={m.monthIndex} className="hover:bg-muted/20">
                    <td className="p-3 font-bold">{m.monthName}</td>
                    <td className="p-3 text-center tabular-nums">{m.transactionCount}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">
                      Rp {m.grossRevenue.toLocaleString("id-ID")}
                    </td>
                    <td className="p-3 text-right text-foreground font-semibold tabular-nums">
                      Rp {m.taxCollected.toLocaleString("id-ID")}
                    </td>
                    <td className="p-3 text-right text-destructive tabular-nums">
                      Rp {m.totalHPP.toLocaleString("id-ID")}
                    </td>
                    <td className="p-3 text-right text-accent-success font-bold tabular-nums">
                      Rp {m.grossProfit.toLocaleString("id-ID")}
                    </td>
                    <td className="p-3 text-right text-primary font-bold tabular-nums">
                      Rp {m.pphFinal.toLocaleString("id-ID")}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-muted/80 border-t-2 border-border font-black text-xs">
                <tr>
                  <td className="p-3">TOTAL {year}</td>
                  <td className="p-3 text-center tabular-nums">
                    {data?.summary.reduce((s: number, m: any) => s + m.transactionCount, 0)}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    Rp {data?.totals.totalGrossRevenue.toLocaleString("id-ID")}
                  </td>
                  <td className="p-3 text-right text-foreground tabular-nums">
                    Rp {data?.totals.totalTaxCollected.toLocaleString("id-ID")}
                  </td>
                  <td className="p-3 text-right text-destructive tabular-nums">
                    Rp {data?.totals.totalHPP.toLocaleString("id-ID")}
                  </td>
                  <td className="p-3 text-right text-accent-success tabular-nums">
                    Rp {data?.totals.totalGrossProfit.toLocaleString("id-ID")}
                  </td>
                  <td className="p-3 text-right text-primary tabular-nums">
                    Rp {data?.totals.totalPphFinal.toLocaleString("id-ID")}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </CardContent>
      </Card>
    </div>
  );
}
