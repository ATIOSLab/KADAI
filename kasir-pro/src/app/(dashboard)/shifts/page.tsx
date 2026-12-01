"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { statusColorClasses } from "@/lib/status-colors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { AlertTriangle, Printer, RefreshCw, Wallet } from "lucide-react";

interface ShiftRow {
  id: string;
  number: string | null;
  lateVoidCount: number;
  lastLateVoidAt: string | null;
  reprintCount: number;
  cashier: { id: string; name: string } | null;
  openedAt: string;
  closedAt: string | null;
  openingCash: number;
  closingCash: number | null;
  expectedCash: number | null;
  variance: number | null;
  varianceStatus: "BALANCED" | "SHORT" | "OVER" | "OPEN";
  totalSales: number;
  totalVoided: number;
  totalRevenue: number;
  totalCashSales: number;
  totalRefunds: number;
  totalDiscount: number;
}

interface HistoryPayload {
  data: {
    shifts: ShiftRow[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
    summary: {
      shiftCount: number;
      varianceTotal: number;
      revenueTotal: number;
      cashSalesTotal: number;
      refundsTotal: number;
      discountTotal: number;
      transactionCount: number;
    };
  };
}

const STATUS_LABEL: Record<ShiftRow["varianceStatus"], string> = {
  BALANCED: "Kas sesuai",
  SHORT: "Kas kurang",
  OVER: "Kas lebih",
  OPEN: "Masih buka",
};

const STATUS_CLASS: Record<ShiftRow["varianceStatus"], string> = {
  BALANCED: `${statusColorClasses("successSoft")} border`,
  SHORT: `${statusColorClasses("dangerSoft")} border`,
  OVER: `${statusColorClasses("warningSoft")} border`,
  OPEN: `${statusColorClasses("slateStrong")} border`,
};

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer Bank",
  E_WALLET: "E-Wallet",
  TEMPO: "Tempo / Piutang",
};

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayIso() {
  return toLocalIsoDate(new Date());
}

function firstOfMonthIso() {
  const now = new Date();
  return toLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
}

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ShiftHistoryPage() {
  const [rows, setRows] = useState<ShiftRow[]>([]);
  const [summary, setSummary] = useState<HistoryPayload["data"]["summary"] | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [from, setFrom] = useState(firstOfMonthIso());
  const [to, setTo] = useState(todayIso());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchHistory = useCallback(
    async (page = 1, nextLimit = pageSize) => {
      setLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams({
          from,
          to,
          page: String(page),
          limit: String(nextLimit),
        });
        const res = await apiFetch<HistoryPayload>(`/api/pos/shifts/history?${params}`);
        setRows(res.data.shifts);
        setSummary(res.data.summary);
        setPagination(res.data.pagination);
      } catch {
        const msg = "Gagal memuat riwayat shift kasir";
        setLoadError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [from, to, pageSize]
  );

  useEffect(() => {
    void fetchHistory(1, pageSize);
    // Rentang tanggal atau ukuran halaman berubah → kembali ke halaman pertama.
  }, [from, to, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  const printReport = async (shiftId: string) => {
    try {
      const res = await apiFetch<{ data: Record<string, unknown> }>(`/api/pos/shifts/${shiftId}`);
      const report = res.data as {
        store?: { name?: string };
        cashier?: { name?: string };
        shift?: { openedAt?: string; closedAt?: string; number?: string | null; openingCash?: number; closingCash?: number; variance?: number; lateVoidCount?: number; lastLateVoidAt?: string | null; reprintCount?: number };
        expectedCash?: number;
        totalTransactions?: number;
        totalVoided?: number;
        totalRevenue?: number;
        totalTax?: number;
        totalServiceCharge?: number;
        totalCashSales?: number;
        totalCashRefunds?: number;
        totalDiscount?: number;
        salesByPayment?: Record<string, { count: number; total: number }>;
      };

      const win = window.open("", "_blank", "width=420,height=640");
      if (!win) {
        toast.error("Popup diblokir browser. Izinkan popup untuk mencetak.");
        return;
      }
      const line = (label: string, value: string) =>
        `<div class="row"><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`;
      const shiftNum = report.shift?.number ? ` — ${escapeHtml(String(report.shift.number))}` : "";
      const storeLabel = escapeHtml(String(report.store?.name ?? "KADAI"));
      const cashierLabel = escapeHtml(String(report.cashier?.name ?? "-"));
      win.document.write(`<!doctype html><html><head><meta charset="utf-8">
        <title>Z-Report</title>
        <style>
          body{font-family:ui-monospace,Menlo,monospace;font-size:12px;padding:16px;color:#111}
          h1{font-size:14px;text-align:center;margin:0 0 2px}
          .sub{text-align:center;font-size:11px;color:#555;margin-bottom:10px}
          .row{display:flex;justify-content:space-between;padding:2px 0}
          .sep{border-top:1px dashed #999;margin:8px 0}
          .total{font-weight:700}
        </style></head><body>
        <h1>Z-REPORT${shiftNum}</h1>
        <div class="sub">${storeLabel} · ${cashierLabel}</div>
        ${line("Buka shift", formatDateTime(report.shift?.openedAt ?? null))}
        ${line("Tutup shift", formatDateTime(report.shift?.closedAt ?? null))}
        <div class="sep"></div>
        ${line("Transaksi", String(report.totalTransactions ?? 0))}
        ${line("Dibatalkan", String(report.totalVoided ?? 0))}
        ${
          (report.shift?.lateVoidCount ?? 0) > 0
            ? line(
                "Koreksi susulan",
                `${report.shift?.lateVoidCount} transaksi dibatalkan setelah laporan ditutup`
              ) + line("Koreksi terakhir", formatDateTime(report.shift?.lastLateVoidAt ?? null))
            : ""
        }
        ${
          (report.shift?.reprintCount ?? 0) > 0
            ? line("Cetak ulang ke", String(report.shift?.reprintCount))
            : ""
        }
        ${line("Diskon", formatCurrency(Number(report.totalDiscount ?? 0)))}
        ${
          Number(report.totalTax ?? 0) > 0
            ? line("Pajak", formatCurrency(Number(report.totalTax ?? 0)))
            : ""
        }
        ${
          Number(report.totalServiceCharge ?? 0) > 0
            ? line("Service charge", formatCurrency(Number(report.totalServiceCharge ?? 0)))
            : ""
        }
        <div class="sep"></div>
        ${line("Omzet", formatCurrency(Number(report.totalRevenue ?? 0)))}
        ${line("Tunai masuk", formatCurrency(Number(report.totalCashSales ?? 0)))}
        ${line("Refund tunai", formatCurrency(Number(report.totalCashRefunds ?? 0)))}
        <div class="sep"></div>
        ${line("Modal awal", formatCurrency(Number(report.shift?.openingCash ?? 0)))}
        ${line("Kas diharapkan", formatCurrency(Number(report.expectedCash ?? 0)))}
        ${line("Kas fisik", formatCurrency(Number(report.shift?.closingCash ?? 0)))}
        ${line("Selisih", formatCurrency(Number(report.shift?.variance ?? 0)))}
        <div class="sep"></div>
        ${Object.entries(report.salesByPayment ?? {})
          .map(([type, value]) =>
            line(PAYMENT_LABELS[type] ?? type, `${value.count}x · ${formatCurrency(value.total)}`)
          )
          .join("")}
        <script>window.onload=()=>window.print()</script>
        </body></html>`);
      win.document.close();
    } catch {
      toast.error("Gagal memuat Z-Report");
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Keuangan & Analitik"
        title="Shift & Rekonsiliasi Kas"
        description="Riwayat laci kasir: modal awal, kas fisik saat tutup, selisih, dan Z-Report yang bisa dicetak ulang."
        icon={Wallet}
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9"
          onClick={() => void fetchHistory(pagination.page, pageSize)}
          disabled={loading}
        >
          <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
          Muat Ulang
        </Button>
      </PageHeader>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Shift Ditutup"
            value={summary.shiftCount}
            description="Jumlah shift kasir pada rentang"
            badge="Rekonsiliasi"
            badgeVariant="neutral"
          />
          <StatCard
            title="Total Transaksi"
            value={summary.transactionCount}
            description="Nota diproses seluruh shift"
            badge="Aktivitas"
            badgeVariant="default"
          />
          <StatCard
            title="Omzet Tercatat"
            value={formatCurrency(summary.revenueTotal)}
            description="Akumulasi penjualan shift"
            badge="Omzet"
            badgeVariant="success"
          />
          <StatCard
            title="Akumulasi Selisih Kas"
            value={`${summary.varianceTotal > 0 ? "+" : ""}${formatCurrency(summary.varianceTotal)}`}
            description="Selisih kas fisik vs kas sistem"
            badge={
              summary.varianceTotal === 0
                ? "Sesuai"
                : summary.varianceTotal < 0
                  ? "Kurang"
                  : "Lebih"
            }
            badgeVariant={
              summary.varianceTotal === 0
                ? "success"
                : summary.varianceTotal < 0
                  ? "danger"
                  : "warning"
            }
          />
        </div>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="shift-date-from" className="text-xs font-semibold">Dari Tanggal</Label>
            <Input
              id="shift-date-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="h-10 w-44"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shift-date-to" className="text-xs font-semibold">Sampai Tanggal</Label>
            <Input
              id="shift-date-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="h-10 w-44"
            />
          </div>
        </div>
      </Card>

      {loadError && !loading ? (
        <ErrorState
          message={loadError}
          onRetry={() => void fetchHistory(pagination.page, pageSize)}
        />
      ) : (
        <div className="space-y-4">
          <Table className="min-w-[960px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>No. Z</TableHead>
                <TableHead>Kasir</TableHead>
                <TableHead>Buka</TableHead>
                <TableHead>Tutup</TableHead>
                <TableHead className="text-right">Trx</TableHead>
                <TableHead className="text-right">Omzet</TableHead>
                <TableHead className="text-right">Modal</TableHead>
                <TableHead className="text-right">Diharapkan</TableHead>
                <TableHead className="text-right">Fisik</TableHead>
                <TableHead className="text-right">Selisih</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && rows.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={`skel-${idx}`}>
                    <TableCell colSpan={11}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={11} className="p-0">
                    <EmptyState
                      icon={Wallet}
                      title="Belum Ada Shift Tertutup"
                      description="Tidak ada riwayat penutupan shift kasir pada rentang tanggal yang dipilih."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs whitespace-nowrap">
                      {row.number ?? "—"}
                      {row.lateVoidCount > 0 && (
                        <span
                          className={`ml-2 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${statusColorClasses("amberTint")}`}
                          title={`${row.lateVoidCount} transaksi dibatalkan setelah laporan ditutup${
                            row.lastLateVoidAt ? ` (terakhir ${formatDateTime(row.lastLateVoidAt)})` : ""
                          }`}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {row.lateVoidCount} koreksi susulan
                        </span>
                      )}
                      {row.reprintCount > 0 && (
                        <span
                          className={`ml-2 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${statusColorClasses("slateTint")}`}
                          title={`Laporan laci ini sudah dibuka/dicetak ulang ${row.reprintCount} kali`}
                        >
                          <Printer className="h-3 w-3" />
                          {row.reprintCount}×
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-semibold">{row.cashier?.name ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground text-xs">
                      {formatDateTime(row.openedAt)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground text-xs">
                      {formatDateTime(row.closedAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.totalSales}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatCurrency(row.totalRevenue)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(row.openingCash)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(row.expectedCash ?? 0)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(row.closingCash ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline" className={STATUS_CLASS[row.varianceStatus]}>
                        {row.variance === null ? "—" : formatCurrency(row.variance)} ·{" "}
                        {STATUS_LABEL[row.varianceStatus]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
                        onClick={() => void printReport(row.id)}
                        aria-label={`Cetak ulang Z-Report ${row.number ?? row.id}`}
                        title="Cetak ulang Z-Report"
                      >
                        <Printer className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {!loading && pagination.total > 0 && (
            <TablePagination
              page={pagination.page}
              pageSize={pagination.limit}
              totalItems={pagination.total}
              totalPages={pagination.totalPages}
              itemLabel="shift"
              onPageChange={(nextPage) => void fetchHistory(nextPage, pageSize)}
              onPageSizeChange={(nextSize) => setPageSize(nextSize)}
            />
          )}
        </div>
      )}
    </div>
  );
}