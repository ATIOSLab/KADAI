"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { TablePagination } from "@/components/shared/table-pagination";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { statusColorClasses } from "@/lib/status-colors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { apiFetch, ApiError } from "@/lib/api";
import { paginateItems } from "@/lib/pagination";
import { useSessionUser } from "@/hooks/use-session-user";
import { Warehouse, Search, AlertTriangle, Plus, Package, Clock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";

interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  unit: string;
  lowStockThreshold: number;
  category: { id: string; name: string; color: string | null };
  totalStock: number;
  currentPrice: number;
  totalValue: number;
  isLowStock: boolean;
  batchCount: number;
  hasExpiringBatch?: boolean;
  criticalExpiringCount?: number;
  warningExpiringCount?: number;
  nearestExpiryDate?: string | null;
}

export default function InventoryPage() {
  const { user } = useSessionUser();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showLowOnly, setShowLowOnly] = useState(false);
  const [showExpiringOnly, setShowExpiringOnly] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await apiFetch<{ data: { id: string; name: string }[] }>("/api/categories");
        setCategories(res.data);
      } catch {
        // Fallback silently if categories fail to load
      }
    }
    void loadCategories();
  }, []);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;

    async function loadInventory() {
      if (!cancelled) {
        setLoading(true);
      }

      try {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (categoryFilter !== "ALL") params.set("categoryId", categoryFilter);
        if (showLowOnly) params.set("lowStock", "true");
        if (showExpiringOnly) params.set("expiring", "true");

        const res = await apiFetch<{ data: InventoryItem[] }>(
          `/api/inventory?${params.toString()}`
        );

        if (!cancelled) {
          setInventory(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof ApiError ? err.message : "Gagal memuat data inventori";
          toast.error(message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInventory();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, categoryFilter, showLowOnly, showExpiringOnly]);

  const paginatedInventory = useMemo(
    () => paginateItems(inventory, page, pageSize),
    [inventory, page, pageSize]
  );

  useEffect(() => {
    setPage((current) =>
      Math.min(current, paginatedInventory.pagination.totalPages)
    );
  }, [paginatedInventory.pagination.totalPages]);

  // Compute summaries from actual data
  const totalProducts = inventory.length;
  const totalValue = inventory.reduce((sum, p) => sum + p.totalValue, 0);
  const lowStockCount = inventory.filter((p) => p.isLowStock).length;
  const expiringCount = inventory.filter((p) => p.hasExpiringBatch).length;

  const canManageInventory =
    user?.role === "ADMIN" ||
    user?.role === "MANAGER" ||
    user?.role === "INVENTORY";
  const batchExpiryEnabled = Boolean(user?.capabilities?.batchExpiry);

  return (
    <div className="space-y-6 animate-slide-up pb-24 lg:pb-8">
      <PageHeader
        title="Persediaan"
        eyebrow="Katalog & Rantai Pasok"
        description="Pelacakan stok multi-batch (FIFO), nilai valuasi persediaan, dan deteksi kadaluwarsa"
        icon={Warehouse}
      >
        {canManageInventory && (
          <div className="flex items-center gap-2">
            <Button asChild size="sm">
              <Link href="/inventory/restock">
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" /> Restock
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/inventory/adjustments">
                <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" /> Penyesuaian
              </Link>
            </Button>
          </div>
        )}
      </PageHeader>

      {/* Summary Cards */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          batchExpiryEnabled ? "lg:grid-cols-4" : "lg:grid-cols-3"
        } gap-3 sm:gap-4`}
      >
        <StatCard
          title="Total Produk"
          value={loading ? "—" : totalProducts}
          description="SKU aktif terdaftar"
          icon={Package}
          badge="Katalog"
        />
        <StatCard
          title="Nilai Stok"
          value={loading ? "—" : formatCurrency(totalValue)}
          description="Valuasi persediaan saat ini"
          icon={Warehouse}
          badgeVariant="default"
          badge="FIFO / Modal"
        />
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            setShowLowOnly(!showLowOnly);
            setShowExpiringOnly(false);
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setShowLowOnly(!showLowOnly);
              setShowExpiringOnly(false);
              setPage(1);
            }
          }}
          className={`rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
            showLowOnly ? "ring-2 ring-rose-500/60" : ""
          }`}
        >
          <StatCard
            title="Low Stock"
            value={loading ? "—" : lowStockCount}
            description={showLowOnly ? "Filter aktif — klik reset" : "Klik untuk filter stok tipis"}
            icon={AlertTriangle}
            badgeVariant={lowStockCount > 0 ? "danger" : "success"}
            badge={lowStockCount > 0 ? "Perlu Restock" : "Aman"}
          />
        </div>
        {batchExpiryEnabled && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              setShowExpiringOnly(!showExpiringOnly);
              setShowLowOnly(false);
              setPage(1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowExpiringOnly(!showExpiringOnly);
                setShowLowOnly(false);
                setPage(1);
              }
            }}
            className={`rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
              showExpiringOnly ? "ring-2 ring-amber-500/60" : ""
            }`}
          >
            <StatCard
              title="Mendekati Expired"
              value={loading ? "—" : expiringCount}
              description={showExpiringOnly ? "Filter aktif — klik reset" : "Batch <= 30 hari kedaluwarsa"}
              icon={Clock}
              badgeVariant={expiringCount > 0 ? "warning" : "success"}
              badge={expiringCount > 0 ? "Pantau FEFO" : "Bersih"}
            />
          </div>
        )}
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px] sm:min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
          <Input
            placeholder="Cari nama produk, SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 sm:pl-10 text-xs sm:text-sm h-9 sm:h-10"
          />
        </div>

        <div className="w-[160px]">
          <Select
            value={categoryFilter}
            onValueChange={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter kategori produk" className="h-9 sm:h-10 text-xs">
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kategori</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          size="sm"
          variant={showLowOnly ? "danger" : "outline"}
          onClick={() => {
            setShowLowOnly(!showLowOnly);
            setShowExpiringOnly(false);
            setPage(1);
          }}
          className="h-9 sm:h-10 text-xs"
        >
          <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" /> Low Stock
        </Button>
        {batchExpiryEnabled && (
          <Button
            size="sm"
            variant={showExpiringOnly ? "danger" : "outline"}
            onClick={() => {
              setShowExpiringOnly(!showExpiringOnly);
              setShowLowOnly(false);
              setPage(1);
            }}
            className="h-9 sm:h-10 text-xs"
          >
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" /> Mendekati Expired
          </Button>
        )}

        {(search.trim() || categoryFilter !== "ALL" || showLowOnly || showExpiringOnly) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 sm:h-10 text-xs text-muted-foreground"
            onClick={() => {
              setSearch("");
              setCategoryFilter("ALL");
              setShowLowOnly(false);
              setShowExpiringOnly(false);
              setPage(1);
            }}
          >
            Reset Filter
          </Button>
        )}
      </div>

      {/* Inventory Table */}
      <Card>
        <div className="neo-table overflow-x-auto">
          <table className="w-full min-w-[580px] sm:min-w-[640px] text-xs sm:text-sm">
            <thead>
              <tr>
                <th className="text-left p-2.5 sm:p-3 text-[11px] sm:text-xs min-w-[180px] sm:min-w-[220px]">Produk</th>
                <th className="text-left p-2.5 sm:p-3 text-[11px] sm:text-xs min-w-[130px]">Kategori</th>
                <th className="text-right p-2.5 sm:p-3 text-[11px] sm:text-xs">Stok</th>
                <th className="text-right p-2.5 sm:p-3 text-[11px] sm:text-xs">Nilai Stok</th>
                <th className="text-right p-2.5 sm:p-3 text-[11px] sm:text-xs">Batch</th>
                <th className="text-center p-2.5 sm:p-3 text-[11px] sm:text-xs">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`skel-${i}`}>
                    <td className="p-2.5 sm:p-3">
                      <Skeleton className="h-4 w-28 sm:w-36 mb-1" />
                      <Skeleton className="h-3 w-16 sm:w-20" />
                    </td>
                    <td className="p-2.5 sm:p-3">
                      <Skeleton className="h-5 w-16 sm:w-20 rounded-md" />
                    </td>
                    <td className="p-2.5 sm:p-3 text-right">
                      <Skeleton className="h-4 w-12 sm:w-16 ml-auto" />
                    </td>
                    <td className="p-2.5 sm:p-3 text-right">
                      <Skeleton className="h-4 w-20 sm:w-24 ml-auto" />
                    </td>
                    <td className="p-2.5 sm:p-3 text-right">
                      <Skeleton className="h-4 w-6 sm:w-8 ml-auto" />
                    </td>
                    <td className="p-2.5 sm:p-3 text-center">
                      <Skeleton className="h-5 w-16 sm:w-20 mx-auto rounded-md" />
                    </td>
                  </tr>
                ))
              ) : inventory.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={Package}
                      title={
                        showLowOnly
                          ? "Tidak ada produk low stock"
                          : "Belum Ada Data Inventori"
                      }
                      description={
                        showLowOnly
                          ? "Semua produk memiliki stok yang cukup"
                          : "Tambahkan produk dan lakukan restock untuk memulai"
                      }
                    />
                  </td>
                </tr>
              ) : (
                paginatedInventory.data.map((item) => (
                  <tr key={item.id} className="hover:bg-bg-main/50 transition-colors">
                    <td className="p-2.5 sm:p-3">
                      {canManageInventory ? (
                        <Link
                          href={`/products/${item.id}`}
                          className="hover:underline"
                        >
                          <p className="font-bold text-xs sm:text-sm text-text-primary">{item.name}</p>
                        </Link>
                      ) : (
                        <p className="font-bold text-xs sm:text-sm text-text-primary">{item.name}</p>
                      )}
                      <p className="text-[10px] sm:text-xs text-text-muted font-mono">
                        {item.sku}
                      </p>
                    </td>
                    <td className="p-2.5 sm:p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] sm:text-xs px-2 sm:px-2.5 py-0.5 rounded-lg font-medium"
                        style={{
                          borderColor: item.category?.color || undefined,
                          color: item.category?.color || undefined,
                        }}
                      >
                        {item.category?.name || "-"}
                      </Badge>
                    </td>
                    <td className="p-2.5 sm:p-3 text-right font-bold text-xs sm:text-sm tabular-nums">
                      {formatNumber(item.totalStock)} <span className="text-[10px] sm:text-xs font-normal text-text-muted">{item.unit}</span>
                    </td>
                    <td className="p-2.5 sm:p-3 text-right font-bold text-xs sm:text-sm tabular-nums">
                      {formatCurrency(item.totalValue)}
                    </td>
                    <td className="p-2.5 sm:p-3 text-right text-xs sm:text-sm tabular-nums text-text-secondary">{item.batchCount}</td>
                    <td className="p-2.5 sm:p-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {item.isLowStock ? (
                          <Badge variant="danger" className="text-[10px] sm:text-xs px-2.5 py-0.5 rounded-lg font-semibold">
                            Low Stock
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-[10px] sm:text-xs px-2.5 py-0.5 rounded-lg font-semibold">
                            Aman
                          </Badge>
                        )}
                        {batchExpiryEnabled &&
                        item.criticalExpiringCount &&
                        item.criticalExpiringCount > 0 ? (
                          <Badge variant="danger" className="text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-lg">
                            Exp &lt; 7 Hari ({item.criticalExpiringCount})
                          </Badge>
                        ) : batchExpiryEnabled &&
                          item.warningExpiringCount &&
                          item.warningExpiringCount > 0 ? (
                          <Badge className={`${statusColorClasses("warningStrong")} text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-lg`}>
                            Exp &lt; 30 Hari ({item.warningExpiringCount})
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && inventory.length > 0 && (
          <CardContent>
            <TablePagination
              page={paginatedInventory.pagination.page}
              pageSize={paginatedInventory.pagination.limit}
              totalItems={paginatedInventory.pagination.total}
              totalPages={paginatedInventory.pagination.totalPages}
              itemLabel="produk"
              onPageChange={setPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                setPage(1);
              }}
            />
          </CardContent>
        )}
      </Card>
    </div>
  );
}
