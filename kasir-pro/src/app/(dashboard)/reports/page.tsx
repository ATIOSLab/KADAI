"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ErrorState } from "@/components/shared/error-state";
import { ChartDateRangeFilter, ChartWeekFilter } from "@/components/dashboard/chart-date-filter";
import { ChartFrame } from "@/components/dashboard/chart-frame";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils";
import { apiFetch, ApiError } from "@/lib/api";
import {
  createDateRange,
  formatDashboardDateRange,
  getCurrentWeekRange,
  getDefaultDashboardRange,
  getWeekAnchorDate,
  getWeekRangeFromDate,
  type DashboardDateRange,
} from "@/lib/dashboard-periods";
import { BarChart3 } from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import { KADAI_CHART_THEME } from "@/lib/chart-theme";

const tooltipStyle = KADAI_CHART_THEME.tooltipStyle;

interface ReportData {
  meta: {
    range: DashboardDateRange;
    week: DashboardDateRange;
  };
  kpi: {
    totalRevenue: number;
    taxCollected: number;
    serviceChargeCollected: number;
    netRevenue: number;
    totalHpp: number;
    totalProfit: number;
    margin: string;
  };
  revenueTrend: { date: string; revenue: number; profit: number; hpp: number }[];
  categoryDistribution: { name: string; value: number; color: string }[];
  topProducts: { name: string; qty: number; revenue: number }[];
  paymentDistribution: { name: string; value: number; color: string }[];
  hourlyDistribution: { hour: string; transactions: number }[];
}

function KPILoading() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index}>
            <CardContent className="p-5 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={`sub-${index}`}>
            <CardContent className="p-5 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function ChartLoading({ tall = false }: { tall?: boolean }) {
  return (
    <ChartFrame
      title=""
      description=""
      filter={null}
    >
      <Skeleton className={tall ? "h-[350px] w-full" : "h-[300px] w-full"} />
    </ChartFrame>
  );
}

function updateOpenRange(
  currentRange: DashboardDateRange,
  field: "startDate" | "endDate",
  value: string
) {
  const nextRange =
    field === "startDate"
      ? createDateRange(value, currentRange.endDate)
      : createDateRange(currentRange.startDate, value);

  if (nextRange.startDate > nextRange.endDate) {
    return createDateRange(value, value);
  }

  return nextRange;
}

export default function ReportsPage() {
  const [reportRange, setReportRange] = useState<DashboardDateRange>(
    getDefaultDashboardRange()
  );
  const [weekRange, setWeekRange] = useState<DashboardDateRange>(
    getCurrentWeekRange()
  );
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>("ALL");
  const [report, setReport] = useState<ReportData | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [outletsError, setOutletsError] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    // Filter cabang bersifat opsional; gagal memuatnya tidak boleh senyap,
    // tetapi laporan tetap tampil sebagai konsolidasi semua cabang.
    fetch("/api/outlets")
      .then((r) => {
        // Balasan HTTP gagal (mis. 500 JSON) juga harus dianggap gagal, bukan
        // "tidak ada cabang" - jika tidak, filter kosong tanpa penjelasan.
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (d.data) setOutlets(d.data);
        setOutletsError(false);
      })
      .catch((error) => {
        setOutletsError(true);
        console.warn("[laporan] gagal memuat daftar cabang untuk filter", error);
      });
  }, []);

  useEffect(() => {
    let cancelled = false;

    startTransition(async () => {
      try {
        const params = new URLSearchParams();
        params.set("startDate", reportRange.startDate);
        params.set("endDate", reportRange.endDate);
        params.set("weekDate", weekRange.startDate);
        if (selectedOutletId && selectedOutletId !== "ALL") {
          params.set("outletId", selectedOutletId);
        }

        const response = await apiFetch<{ data: ReportData }>(
          `/api/reports?${params.toString()}`
        );

        if (!cancelled) {
          setReport(response.data);
          setReportRange(response.data.meta.range);
          setWeekRange(response.data.meta.week);
        }
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof ApiError ? error.message : "Gagal memuat data laporan";
          toast.error(message);
          setReport(null);
        }
      } finally {
        if (!cancelled) {
          setHasLoaded(true);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [reportRange.endDate, reportRange.startDate, weekRange.startDate, selectedOutletId]);

  const loading = isPending || !hasLoaded;
  const rangeLabel = useMemo(
    () => formatDashboardDateRange(report?.meta.range ?? reportRange),
    [report?.meta.range, reportRange]
  );
  const weekLabel = useMemo(
    () => formatDashboardDateRange(report?.meta.week ?? weekRange),
    [report?.meta.week, weekRange]
  );

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        title="Laporan Bisnis & Analisis"
        eyebrow="Finansial & Akuntansi"
        description="Analisis performa penjualan, margin profitabilitas, dan pola transaksi usaha"
        icon={BarChart3}
      />

      {outletsError && (
        <Card className="border border-amber-300 bg-amber-50 p-3 text-[11px] font-bold text-amber-700">
          Daftar cabang gagal dimuat — laporan ditampilkan sebagai konsolidasi semua cabang.
        </Card>
      )}

      {outlets.length > 0 && (
        <Card className="border border-border p-3.5 bg-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div>
            <span className="text-xs font-bold text-foreground block">Penyaringan Laporan Cabang</span>
            <span className="text-[11px] text-muted-foreground">Pilih cabang gerai/booth untuk membedah omzet & HPP spesifik atau pantau seluruh jaringan</span>
          </div>
          <div className="w-full sm:w-64">
            <Select value={selectedOutletId} onValueChange={setSelectedOutletId}>
              <SelectTrigger className="h-9 text-xs font-bold">
                <SelectValue placeholder="Pilih Cabang" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Konsolidasi Semua Cabang</SelectItem>
                {outlets.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name} {o.isMain ? "(Pusat)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-text-muted">
              Periode Laporan
            </p>
            <p className="mt-1 text-sm font-medium text-text-muted">
              Mengatur KPI, distribusi kategori, top produk, metode pembayaran, dan pola jam sibuk.
            </p>
            <div className="mt-4">
              <ChartDateRangeFilter
                startDate={reportRange.startDate}
                endDate={reportRange.endDate}
                onStartDateChange={(value) =>
                  setReportRange(updateOpenRange(reportRange, "startDate", value))
                }
                onEndDateChange={(value) =>
                  setReportRange(updateOpenRange(reportRange, "endDate", value))
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-text-muted">
              Periode Mingguan
            </p>
            <p className="mt-1 text-sm font-medium text-text-muted">
              Mengatur chart mingguan Revenue vs HPP vs Profit dengan rentang otomatis Senin-Minggu.
            </p>
            <div className="mt-4">
              <ChartWeekFilter
                anchorDate={getWeekAnchorDate(weekRange)}
                startDate={weekRange.startDate}
                endDate={weekRange.endDate}
                onAnchorDateChange={(value) => setWeekRange(getWeekRangeFromDate(value))}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <>
          <KPILoading />
          <ChartLoading />
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
            <ChartLoading tall />
            <ChartLoading tall />
          </div>
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
            <ChartLoading />
            <ChartLoading />
          </div>
        </>
      ) : !report ? (
        <ErrorState
          title="Gagal memuat laporan"
          message="Tidak dapat mengambil data laporan bisnis untuk periode yang dipilih."
          onRetry={() => setReportRange((prev) => ({ ...prev }))}
        />
      ) : (
        <>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Omzet (Kas Masuk)"
                value={formatCurrency(report.kpi.totalRevenue)}
                description="Total penerimaan transaksi periode ini"
                badge="Bruto"
                badgeVariant="default"
              />
              <StatCard
                title="Omzet Neto"
                value={formatCurrency(report.kpi.netRevenue)}
                description="Omzet setelah pajak & service charge"
                badge="Neto"
                badgeVariant="neutral"
              />
              <StatCard
                title="Total HPP"
                value={formatCurrency(report.kpi.totalHpp)}
                description="Harga pokok penjualan tercatat"
                badge="Modal"
                badgeVariant="danger"
              />
              <StatCard
                title="Laba Kotor"
                value={formatCurrency(report.kpi.totalProfit)}
                description={`Margin ${report.kpi.margin}% dari omzet neto`}
                badge="Profit"
                badgeVariant="success"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                title="Pajak PB1 / PPN"
                value={formatCurrency(report.kpi.taxCollected)}
                description="Titipan pajak terpungut pada periode"
                badge="Fiskal"
                badgeVariant="neutral"
              />
              <StatCard
                title="Service Charge"
                value={formatCurrency(report.kpi.serviceChargeCollected)}
                description="Biaya layanan terkumpul"
                badge="Layanan"
                badgeVariant="neutral"
              />
              <StatCard
                title="Margin Laba Kotor"
                value={`${report.kpi.margin}%`}
                description="Rasio laba kotor terhadap omzet neto"
                badge="Efisiensi"
                badgeVariant={Number(report.kpi.margin) >= 20 ? "success" : "warning"}
              />
            </div>
          </div>

          <ChartFrame
            title="Revenue vs HPP vs Profit"
            description={`Trend mingguan untuk periode ${weekLabel}. Pilihan tanggal minggu otomatis mengikuti rentang Senin-Minggu.`}
          >
            <div className="h-[300px] w-full min-w-0">
              {report.revenueTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300} minWidth={0}>
                  <AreaChart data={report.revenueTrend}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E2E8F0"
                      strokeWidth={1}
                    />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fontWeight: 600, fill: "#64748B" }}
                      stroke="#CBD5E1"
                      strokeWidth={1}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fontWeight: 600, fill: "#64748B" }}
                      stroke="#CBD5E1"
                      strokeWidth={1}
                      tickFormatter={(value) =>
                        KADAI_CHART_THEME.formatAxisCurrency(Number(value ?? 0))
                      }
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => [formatCurrency(Number(value ?? 0))]}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#EA580C"
                      strokeWidth={2.5}
                      fill="#EA580C20"
                    />
                    <Area
                      type="monotone"
                      dataKey="hpp"
                      name="HPP"
                      stroke="#94A3B8"
                      strokeWidth={2}
                      fill="#94A3B815"
                    />
                    <Area
                      type="monotone"
                      dataKey="profit"
                      name="Profit"
                      stroke="#FB923C"
                      strokeWidth={2}
                      fill="#FB923C20"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-text-muted">
                  <p className="font-bold">Tidak ada data penjualan dalam minggu ini</p>
                </div>
              )}
            </div>
          </ChartFrame>

          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
            <ChartFrame
              title="Distribusi Kategori"
              description={`Distribusi penjualan kategori berdasarkan data ${rangeLabel}.`}
            >
              <div className="h-[300px] w-full min-w-0">
                {report.categoryDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300} minWidth={0}>
                    <PieChart>
                      <Pie
                        data={report.categoryDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={3}
                        dataKey="value"
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      >
                        {report.categoryDistribution.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) => [formatCurrency(Number(value ?? 0))]}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 12, fontWeight: 700 }}
                        iconType="circle"
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-text-muted">
                    <p className="font-bold">Tidak ada data</p>
                  </div>
                )}
              </div>
            </ChartFrame>

            <ChartFrame
              title="Top 5 Produk"
              description={`Produk terlaris berdasarkan performa penjualan pada periode ${rangeLabel}.`}
            >
              <div className="h-[300px] w-full min-w-0">
                {report.topProducts.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300} minWidth={0}>
                    <BarChart
                      data={report.topProducts}
                      layout="vertical"
                      margin={{ left: 8, right: 16 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#E2E8F0"
                        strokeWidth={1}
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fontWeight: 600, fill: "#64748B" }}
                        stroke="#CBD5E1"
                        strokeWidth={1}
                        tickFormatter={(value) =>
                          KADAI_CHART_THEME.formatAxisCurrency(Number(value ?? 0))
                        }
                      />
                      <YAxis
                        dataKey="name"
                        type="category"
                        tick={{ fontSize: 11, fontWeight: 600, fill: "#334155" }}
                        stroke="#CBD5E1"
                        strokeWidth={1}
                        width={150}
                        tickFormatter={(value: string) =>
                          value.length > 22 ? `${value.slice(0, 22)}...` : value
                        }
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) => [formatCurrency(Number(value ?? 0))]}
                      />
                      <Bar
                        dataKey="revenue"
                        fill="#EA580C"
                        radius={[0, 6, 6, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-text-muted">
                    <p className="font-bold">Tidak ada data</p>
                  </div>
                )}
              </div>
            </ChartFrame>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
            <ChartFrame
              title="Metode Pembayaran"
              description={`Distribusi metode pembayaran berdasarkan transaksi dari ${rangeLabel}.`}
            >
              <div className="h-[300px] w-full min-w-0">
                {report.paymentDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300} minWidth={0}>
                    <PieChart>
                      <Pie
                        data={report.paymentDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={3}
                        dataKey="value"
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      >
                        {report.paymentDistribution.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) => [formatCurrency(Number(value ?? 0))]}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 12, fontWeight: 600 }}
                        iconType="circle"
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-text-muted">
                    <p className="font-bold">Tidak ada data</p>
                  </div>
                )}
              </div>
            </ChartFrame>

            <ChartFrame
              title="Distribusi Per Jam"
              description={`Sebaran transaksi per jam berdasarkan data ${rangeLabel}.`}
            >
              <div className="h-[300px] w-full min-w-0">
                {report.hourlyDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300} minWidth={0}>
                    <BarChart data={report.hourlyDistribution}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#E2E8F0"
                        strokeWidth={1}
                      />
                      <XAxis
                        dataKey="hour"
                        tick={{ fontSize: 10, fontWeight: 600, fill: "#64748B" }}
                        stroke="#CBD5E1"
                        strokeWidth={1}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fontWeight: 600, fill: "#64748B" }}
                        stroke="#CBD5E1"
                        strokeWidth={1}
                        allowDecimals={false}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) => [`${Number(value ?? 0)} transaksi`]}
                      />
                      <Bar
                        dataKey="transactions"
                        fill="#020617"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-text-muted">
                    <p className="font-bold">Tidak ada data</p>
                  </div>
                )}
              </div>
            </ChartFrame>
          </div>
        </>
      )}
    </div>
  );
}
