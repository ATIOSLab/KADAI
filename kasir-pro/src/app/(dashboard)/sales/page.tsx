"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { toLocalIsoDate } from "@/lib/business-day";
import { EmptyState } from "@/components/shared/empty-state";
import { TablePagination } from "@/components/shared/table-pagination";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import { apiFetch, ApiError } from "@/lib/api";
import { useSessionUser } from "@/hooks/use-session-user";
import {
  Receipt,
  Search,
  Eye,
  Download,
  Calendar,
  Filter,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";

const paymentLabels: Record<string, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer",
  E_WALLET: "E-Wallet",
  TEMPO: "Tempo / Bon Mandor",
};

interface SaleItem {
  id: string;
  invoiceNumber: string;
  customerName: string | null;
  totalAmount: number;
  paymentType: string;
  isVoided: boolean;
  createdAt: string;
  cashier: { name: string } | null;
  items: { id: string }[];
}

interface PaginatedSales {
  data: SaleItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export default function SalesPage() {
  const { user } = useSessionUser();
  const [sales, setSales] = useState<SaleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: pageSize,
    total: 0,
    totalPages: 0,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;

    async function loadSales() {
      if (!cancelled) {
        setLoading(true);
      }

      try {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (paymentFilter !== "ALL") params.set("paymentType", paymentFilter);

        if (dateFilter !== "ALL") {
          const now = new Date();
          // Tanggal kalender lokal, bukan UTC (lihat toLocalIsoDate)
          const todayStr = toLocalIsoDate(now);
          if (dateFilter === "TODAY") {
            params.set("startDate", todayStr);
            params.set("endDate", todayStr);
          } else if (dateFilter === "WEEK") {
            // 7 hari terakhir inklusif (hari ini + 6 hari sebelumnya)
            const past6 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
            params.set("startDate", toLocalIsoDate(past6));
            params.set("endDate", todayStr);
          } else if (dateFilter === "MONTH") {
            const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            params.set("startDate", toLocalIsoDate(startMonth));
            params.set("endDate", todayStr);
          }
        }

        params.set("page", String(page));
        params.set("limit", String(pageSize));

        const res = await apiFetch<PaginatedSales>(
          `/api/sales?${params.toString()}`
        );

        if (!cancelled) {
          setSales(res.data);
          setPagination(res.pagination);
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof ApiError ? err.message : "Gagal memuat data penjualan";
          toast.error(message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadSales();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, paymentFilter, dateFilter, page, pageSize]);

  const handleExportCSV = () => {
    if (sales.length === 0) {
      toast.error("Tidak ada data transaksi untuk diekspor");
      return;
    }
    const csvCell = (val: unknown) => {
      const raw = String(val ?? "");
      // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const headers = ["Invoice", "Pelanggan", "Kasir", "Total", "Metode", "Status", "Waktu"];
    const rows = sales.map((s) => [
      csvCell(s.invoiceNumber),
      csvCell(s.customerName || "-"),
      csvCell(s.cashier?.name || "-"),
      csvCell(s.totalAmount),
      csvCell(paymentLabels[s.paymentType] || s.paymentType),
      csvCell(s.isVoided ? "Batal (Void)" : "Berhasil"),
      csvCell(new Date(s.createdAt).toLocaleString("id-ID")),
    ]);
    const csvText = "\uFEFF" + [headers.map(csvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kadai-sales-${toLocalIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("File CSV transaksi berhasil diunduh");
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        title="Penjualan"
        eyebrow="Operasional & Transaksi"
        description={
          user?.role === "CASHIER"
            ? "Riwayat transaksi Anda"
            : "Riwayat semua transaksi"
        }
        icon={Receipt}
      >
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCSV}
          className="gap-1.5 shadow-2xs font-semibold"
        >
          <Download className="w-4 h-4 text-muted-foreground" />
          Ekspor CSV
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Cari invoice atau pelanggan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10"
          />
        </div>

        <div className="w-[170px]">
          <Select
            value={paymentFilter}
            onValueChange={(val) => {
              setPaymentFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter metode pembayaran" className="h-10 text-xs">
              <SelectValue placeholder="Metode Pembayaran" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Metode</SelectItem>
              <SelectItem value="CASH">Tunai (Cash)</SelectItem>
              <SelectItem value="QRIS">QRIS</SelectItem>
              <SelectItem value="BANK_TRANSFER">Transfer Bank</SelectItem>
              <SelectItem value="E_WALLET">E-Wallet</SelectItem>
              <SelectItem value="TEMPO">Tempo / Bon Mandor</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-[160px]">
          <Select
            value={dateFilter}
            onValueChange={(val) => {
              setDateFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter rentang waktu" className="h-10 text-xs">
              <SelectValue placeholder="Rentang Tanggal" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Periode</SelectItem>
              <SelectItem value="TODAY">Hari Ini</SelectItem>
              <SelectItem value="WEEK">7 Hari Terakhir</SelectItem>
              <SelectItem value="MONTH">Bulan Ini</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(search.trim() || paymentFilter !== "ALL" || dateFilter !== "ALL") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-10 text-xs text-muted-foreground"
            onClick={() => {
              setSearch("");
              setPaymentFilter("ALL");
              setDateFilter("ALL");
              setPage(1);
            }}
          >
            Reset Filter
          </Button>
        )}
      </div>

      <Card>
        <div className="neo-table overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left p-3">Invoice</th>
                <th className="text-left p-3">Pelanggan</th>
                <th className="text-right p-3">Total</th>
                <th className="text-center p-3">Item</th>
                <th className="text-center p-3">Pembayaran</th>
                <th className="text-center p-3">Status</th>
                <th className="text-left p-3">Waktu</th>
                <th className="text-center p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`skel-${i}`}>
                    <td className="p-3"><Skeleton className="h-4 w-36" /></td>
                    <td className="p-3"><Skeleton className="h-4 w-20" /></td>
                    <td className="p-3 text-right"><Skeleton className="h-4 w-24 ml-auto" /></td>
                    <td className="p-3 text-center"><Skeleton className="h-4 w-8 mx-auto" /></td>
                    <td className="p-3 text-center"><Skeleton className="h-5 w-16 mx-auto rounded-md" /></td>
                    <td className="p-3 text-center"><Skeleton className="h-5 w-16 mx-auto rounded-md" /></td>
                    <td className="p-3"><Skeleton className="h-4 w-28" /></td>
                    <td className="p-3 text-center"><Skeleton className="h-8 w-8 mx-auto" /></td>
                  </tr>
                ))
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={Receipt}
                      title="Belum Ada Transaksi"
                      description="Buat transaksi pertama melalui menu Kasir"
                    />
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-bg-main/50 transition-colors">
                    <td className="p-3 font-mono text-xs font-bold">
                      {sale.invoiceNumber}
                    </td>
                    <td className="p-3">
                      {sale.customerName || (
                        <span className="text-text-muted">Umum</span>
                      )}
                    </td>
                    <td className="p-3 text-right font-bold">
                      {formatCurrency(Number(sale.totalAmount))}
                    </td>
                    <td className="p-3 text-center">{sale.items.length}</td>
                    <td className="p-3 text-center">
                      <Badge variant="outline">
                        {paymentLabels[sale.paymentType] || sale.paymentType}
                      </Badge>
                    </td>
                    <td className="p-3 text-center">
                      {sale.isVoided ? (
                        <Badge variant="danger">Dibatalkan</Badge>
                      ) : (
                        <Badge variant="success">Selesai</Badge>
                      )}
                    </td>
                    <td className="p-3 text-xs text-text-muted">
                      {new Date(sale.createdAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="p-3 text-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
                        asChild
                      >
                        <Link
                          href={`/sales/${sale.id}`}
                          aria-label={`Detail transaksi ${sale.invoiceNumber}`}
                          title="Detail & Cetak Ulang"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Pagination */}
      {!loading && pagination.total > 0 && (
        <TablePagination
          page={page}
          pageSize={pagination.limit}
          totalItems={pagination.total}
          totalPages={pagination.totalPages}
          itemLabel="transaksi"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
        />
      )}
    </div>
  );
}
