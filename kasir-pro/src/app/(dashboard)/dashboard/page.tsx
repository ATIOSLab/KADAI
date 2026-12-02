"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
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
import { CategoryChart } from "@/components/dashboard/category-chart";
import {
  ChartDateRangeFilter,
  ChartWeekFilter,
} from "@/components/dashboard/chart-date-filter";
import { HourlyChart } from "@/components/dashboard/hourly-chart";
import { HppRevenueChart } from "@/components/dashboard/hpp-revenue-chart";
import { PaymentChart } from "@/components/dashboard/payment-chart";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { TopProductsChart } from "@/components/dashboard/top-products-chart";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { useSessionUser } from "@/hooks/use-session-user";
import { LayoutDashboard, PackagePlus, ScanLine, Warehouse, Info } from "lucide-react";
import type { DashboardOverview, DashboardSummary } from "@/types";

type OverviewCharts = DashboardOverview["charts"];
type ChartKey = keyof OverviewCharts;

function useDashboardChart<K extends ChartKey>(
  chartKey: K,
  range: DashboardDateRange
) {
  const [data, setData] = useState<OverviewCharts[K]>([] as OverviewCharts[K]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadChart() {
      if (!range.startDate || !range.endDate) {
        setData([] as OverviewCharts[K]);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const params = new URLSearchParams({
          startDate: range.startDate,
          endDate: range.endDate,
        });

        const response = await apiFetch<{ data: DashboardOverview }>(
          `/api/dashboard/overview?${params.toString()}`
        );

        if (!cancelled) {
          setData(response.data.charts[chartKey]);
        }
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof ApiError
              ? error.message
              : "Gagal memuat chart dashboard";
          toast.error(message);
          setData([] as OverviewCharts[K]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadChart();

    return () => {
      cancelled = true;
    };
  }, [chartKey, range.endDate, range.startDate]);

  return { data, loading };
}

export default function DashboardPage() {
  const { user: currentUser } = useSessionUser();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryReloadKey, setSummaryReloadKey] = useState(0);
  // Banner saat middleware mengarahkan ke sini karena modul tidak tersedia
  // untuk jenis usaha toko (?modul=tidak-tersedia). Tanpa useSearchParams agar
  // halaman tetap bebas dari kewajiban Suspense boundary.
  const [modulBlocked, setModulBlocked] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("modul") === "tidak-tersedia") {
      setModulBlocked(true);
    }
  }, []);

  const [revenueRange, setRevenueRange] = useState<DashboardDateRange>(
    getCurrentWeekRange()
  );
  const [paymentRange, setPaymentRange] = useState<DashboardDateRange>(
    getDefaultDashboardRange()
  );
  const [topProductsRange, setTopProductsRange] = useState<DashboardDateRange>(
    getDefaultDashboardRange()
  );
  const [categoryRange, setCategoryRange] = useState<DashboardDateRange>(
    getDefaultDashboardRange()
  );
  const [hppRange, setHppRange] = useState<DashboardDateRange>(
    getCurrentWeekRange()
  );
  const [hourlyRange, setHourlyRange] = useState<DashboardDateRange>(
    getDefaultDashboardRange()
  );

  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      setSummaryLoading(true);
      setSummaryError(null);

      try {
        const response = await apiFetch<{ data: DashboardSummary }>(
          "/api/dashboard/summary"
        );

        if (!cancelled) {
          setSummary(response.data);
        }
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof ApiError
              ? error.message
              : "Gagal memuat ringkasan dashboard";
          toast.error(message);
          setSummaryError(message);
          setSummary(null);
        }
      } finally {
        if (!cancelled) {
          setSummaryLoading(false);
        }
      }
    }

    void loadSummary();

    return () => {
      cancelled = true;
    };
  }, [summaryReloadKey]);

  const revenueChart = useDashboardChart("revenueTrend", revenueRange);
  const paymentChart = useDashboardChart("paymentDistribution", paymentRange);
  const topProductsChart = useDashboardChart("topProducts", topProductsRange);
  const categoryChart = useDashboardChart("categorySales", categoryRange);
  const hppChart = useDashboardChart("hppVsRevenue", hppRange);
  const hourlyChart = useDashboardChart("hourlySales", hourlyRange);

  const updateOpenRange = (
    currentRange: DashboardDateRange,
    field: "startDate" | "endDate",
    value: string,
    setter: (value: DashboardDateRange) => void
  ) => {
    const nextRange =
      field === "startDate"
        ? createDateRange(value, currentRange.endDate)
        : createDateRange(currentRange.startDate, value);

    if (nextRange.startDate > nextRange.endDate) {
      setter(
        field === "startDate"
          ? createDateRange(value, value)
          : createDateRange(value, value)
      );
      return;
    }

    setter(nextRange);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operasional & Transaksi"
        title="Dashboard Eksekutif"
        description="Ringkasan konsolidasi transaksi, pergerakan persediaan, dan performa omzet real-time."
        icon={LayoutDashboard}
        className="mb-0"
      >
        <span className="mr-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
          <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Sistem Aktif
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="min-h-10 text-xs font-semibold">
            <Link href="/products/new">
              <PackagePlus className="mr-1 size-3.5 text-muted-foreground" />
              Produk Baru
            </Link>
          </Button>
          {currentUser?.capabilities?.inventoryTracking !== false && (
            <Button variant="outline" size="sm" asChild className="min-h-10 text-xs font-semibold">
              <Link href="/inventory/restock">
                <Warehouse className="mr-1 size-3.5 text-muted-foreground" />
                Restock Stok
              </Link>
            </Button>
          )}
          <Button size="sm" asChild className="min-h-10 text-xs font-bold bg-accent-primary hover:brightness-110">
            <Link href="/pos">
              <ScanLine className="mr-1 size-3.5" />
              Buka Kasir POS
            </Link>
          </Button>
        </div>
      </PageHeader>

      {modulBlocked && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
          <Info className="mt-0.5 size-4 shrink-0" />
          <div className="flex-1">
            <p className="font-bold">Modul tidak tersedia</p>
            <p className="mt-0.5 leading-snug">
              Menu yang Anda buka bukan bagian dari paket jenis usaha toko ini.
              Modul otomatis menyesuaikan jenis usaha saat pendaftaran
              {currentUser?.role === "ADMIN" ? (
                <>
                  {" "}— ubah lewat{" "}
                  <Link href="/settings" className="font-semibold underline">Pengaturan</Link>{" "}
                  atau hubungi platform bila perlu penyesuaian paket.
                </>
              ) : (
                " — hubungi Pemilik Toko (Admin) bila perlu penyesuaian paket."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModulBlocked(false)}
            aria-label="Tutup notifikasi"
            className="ml-2 inline-flex min-h-10 min-w-10 items-center justify-center rounded-md px-1.5 py-0.5 font-bold text-amber-700 hover:bg-amber-100"
          >
            ✕
          </button>
        </div>
      )}

      {summaryError && !summaryLoading ? (
        <ErrorState
          compact
          title="Ringkasan dashboard gagal dimuat"
          message={summaryError}
          onRetry={() => setSummaryReloadKey((k) => k + 1)}
        />
      ) : null}

      <SummaryCards data={summary ?? undefined} loading={summaryLoading} />

      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <RevenueChart
            data={revenueChart.data}
            description={`Trend penjualan mingguan untuk periode ${formatDashboardDateRange(
              revenueRange
            )}. Pilihan tanggal otomatis mengikuti minggu Senin-Minggu.`}
            filter={
              <ChartWeekFilter
                anchorDate={getWeekAnchorDate(revenueRange)}
                startDate={revenueRange.startDate}
                endDate={revenueRange.endDate}
                onAnchorDateChange={(value) => setRevenueRange(getWeekRangeFromDate(value))}
              />
            }
            loading={revenueChart.loading}
          />
        </div>
        <div className="xl:col-span-4">
          <PaymentChart
            data={paymentChart.data}
            description={`Distribusi metode pembayaran berdasarkan transaksi dari ${formatDashboardDateRange(
              paymentRange
            )}.`}
            filter={
              <ChartDateRangeFilter
                startDate={paymentRange.startDate}
                endDate={paymentRange.endDate}
                onStartDateChange={(value) =>
                  updateOpenRange(paymentRange, "startDate", value, setPaymentRange)
                }
                onEndDateChange={(value) =>
                  updateOpenRange(paymentRange, "endDate", value, setPaymentRange)
                }
              />
            }
            loading={paymentChart.loading}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-2">
        <TopProductsChart
          data={topProductsChart.data}
          description={`Top 10 produk berdasarkan jumlah unit terjual pada periode ${formatDashboardDateRange(
            topProductsRange
          )}.`}
          filter={
            <ChartDateRangeFilter
              startDate={topProductsRange.startDate}
              endDate={topProductsRange.endDate}
              onStartDateChange={(value) =>
                updateOpenRange(
                  topProductsRange,
                  "startDate",
                  value,
                  setTopProductsRange
                )
              }
              onEndDateChange={(value) =>
                updateOpenRange(
                  topProductsRange,
                  "endDate",
                  value,
                  setTopProductsRange
                )
              }
            />
          }
          loading={topProductsChart.loading}
        />
        <CategoryChart
          data={categoryChart.data}
          description={`Akumulasi penjualan per kategori berdasarkan data ${formatDashboardDateRange(
            categoryRange
          )}.`}
          filter={
            <ChartDateRangeFilter
              startDate={categoryRange.startDate}
              endDate={categoryRange.endDate}
              onStartDateChange={(value) =>
                updateOpenRange(categoryRange, "startDate", value, setCategoryRange)
              }
              onEndDateChange={(value) =>
                updateOpenRange(categoryRange, "endDate", value, setCategoryRange)
              }
            />
          }
          loading={categoryChart.loading}
        />
      </div>

      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <HppRevenueChart
            data={hppChart.data}
            description={`Perbandingan HPP dan revenue mingguan untuk periode ${formatDashboardDateRange(
              hppRange
            )}. Pilihan tanggal otomatis mengikuti minggu Senin-Minggu.`}
            filter={
              <ChartWeekFilter
                anchorDate={getWeekAnchorDate(hppRange)}
                startDate={hppRange.startDate}
                endDate={hppRange.endDate}
                onAnchorDateChange={(value) => setHppRange(getWeekRangeFromDate(value))}
              />
            }
            loading={hppChart.loading}
          />
        </div>
        <div className="xl:col-span-4">
          <HourlyChart
            data={hourlyChart.data}
            description={`Sebaran transaksi per jam berdasarkan data ${formatDashboardDateRange(
              hourlyRange
            )}.`}
            filter={
              <ChartDateRangeFilter
                startDate={hourlyRange.startDate}
                endDate={hourlyRange.endDate}
                onStartDateChange={(value) =>
                  updateOpenRange(hourlyRange, "startDate", value, setHourlyRange)
                }
                onEndDateChange={(value) =>
                  updateOpenRange(hourlyRange, "endDate", value, setHourlyRange)
                }
              />
            }
            loading={hourlyChart.loading}
          />
        </div>
      </div>
    </div>
  );
}
