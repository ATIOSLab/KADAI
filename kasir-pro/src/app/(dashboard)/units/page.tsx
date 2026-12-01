"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Ruler, Plus, Edit2, Trash2, Info } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { paginateItems } from "@/lib/pagination";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";

interface UnitItem {
  id: string;
  name: string;
  normalizedName: string;
  storeId: string | null;
  dipakai: number;
  bisaDiubah: boolean;
}

/**
 * Halaman Satuan.
 *
 * Satuan adalah data induk yang dipakai setiap produk, tetapi sebelumnya hanya
 * bisa ditambah - tidak ada tempat untuk mengganti nama atau menghapusnya, dan
 * tidak ada satu pun layar yang menampilkan satuan mana yang sudah dipakai
 * berapa produk. Akibatnya salah tulis ("pcs" vs "Pcs" vs "buah") menumpuk dan
 * laporan stok terpecah.
 */
export default function UnitsPage() {
  const confirm = useConfirm();
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "PLATFORM" | "CUSTOM">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<UnitItem | null>(null);
  const [nama, setNama] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const fetchUnits = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await apiFetch<{ data: any[] }>("/api/units", { cache: "no-store" });
      setUnits(data.data || []);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal memuat daftar satuan";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUnits();
  }, [fetchUnits]);

  const bukaTambah = () => {
    setEditing(null);
    setNama("");
    setDialogOpen(true);
  };

  const bukaUbah = (unit: UnitItem) => {
    setEditing(unit);
    setNama(unit.name);
    setDialogOpen(true);
  };

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const bersih = nama.trim();
    if (!bersih) {
      toast.error("Nama satuan wajib diisi");
      return;
    }

    try {
      setMenyimpan(true);
      const data = await apiFetch<{ message?: string }>(
        "/api/units",
        editing
          ? { method: "PUT", body: { id: editing.id, name: bersih } }
          : { method: "POST", body: { name: bersih } }
      );
      toast.success(data.message || (editing ? "Satuan diperbarui" : "Satuan ditambahkan"));
      setDialogOpen(false);
      fetchUnits();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan satuan");
    } finally {
      setMenyimpan(false);
    }
  };

  const hapus = async (unit: UnitItem) => {
    if (unit.dipakai > 0) {
      toast.error(`Satuan "${unit.name}" masih dipakai ${unit.dipakai} produk`);
      return;
    }
    const setuju = await confirm(
      `Satuan "${unit.name}" akan dihapus dari daftar. Produk tidak terpengaruh karena tidak ada yang memakainya.`,
      { title: "Hapus satuan?", confirmLabel: "Ya, hapus", variant: "danger" }
    );
    if (!setuju) return;

    try {
      const data = await apiFetch<{ message?: string }>(
        `/api/units?id=${encodeURIComponent(unit.id)}`,
        { method: "DELETE" }
      );
      toast.success(data.message || "Satuan dihapus");
      fetchUnits();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menghapus satuan");
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Katalog & Rantai Pasok"
        title="Satuan & Kemasan"
        description="Daftar satuan yang bisa dipilih saat membuat produk. Ganti nama di sini dan semua produk yang memakainya ikut berubah."
        icon={Ruler}
      >
        <Button onClick={bukaTambah} className="shadow-sm">
          <Plus className="size-4" /> Tambah Satuan
        </Button>
      </PageHeader>

      <Card className="p-4 border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-950/25">
        <div className="flex gap-2 text-xs text-amber-900 dark:text-amber-200">
          <Info className="size-4 shrink-0 mt-0.5" />
          <p>
            Satuan <strong>bawaan platform</strong> hanya bisa dipakai, tidak bisa diubah atau dihapus. Satuan yang
            masih dipakai produk tidak bisa dihapus - pindahkan produknya ke satuan lain terlebih dahulu.
          </p>
        </div>
      </Card>

      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <TableToolbar
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            searchPlaceholder="Cari nama satuan (pcs, kg, botol)..."
            activeFilterCount={sourceFilter !== "ALL" ? 1 : 0}
            onResetFilters={() => {
              setSearch("");
              setSourceFilter("ALL");
              setPage(1);
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {(["ALL", "CUSTOM", "PLATFORM"] as const).map((src) => (
                <Button
                  key={src}
                  type="button"
                  size="sm"
                  variant={sourceFilter === src ? "default" : "outline"}
                  className="h-9"
                  onClick={() => {
                    setSourceFilter(src);
                    setPage(1);
                  }}
                >
                  {src === "ALL" ? "Semua" : src === "CUSTOM" ? "Milik Anda" : "Bawaan Platform"}
                </Button>
              ))}
            </div>
          </TableToolbar>

          {(() => {
            const q = search.trim().toLowerCase();
            const filtered = units.filter((u) => {
              if (sourceFilter === "CUSTOM" && !u.bisaDiubah) return false;
              if (sourceFilter === "PLATFORM" && u.bisaDiubah) return false;
              if (!q) return true;
              return u.name.toLowerCase().includes(q);
            });
            const paged = paginateItems(filtered, page, pageSize);
            const columns: DataTableColumn<UnitItem>[] = [
              {
                id: "name",
                header: "Nama Satuan",
                sortable: true,
                sortValue: (u) => u.name,
                cell: (u) => <span className="font-semibold text-foreground">{u.name}</span>,
              },
              {
                id: "dipakai",
                header: "Dipakai Produk",
                align: "center",
                sortable: true,
                sortValue: (u) => u.dipakai,
                cell: (u) => (
                  <span className="font-mono tabular-nums text-sm">
                    {u.dipakai > 0 ? (
                      `${u.dipakai} produk`
                    ) : (
                      <span className="text-muted-foreground">belum dipakai</span>
                    )}
                  </span>
                ),
              },
              {
                id: "source",
                header: "Sumber",
                align: "center",
                sortable: true,
                sortValue: (u) => (u.bisaDiubah ? 1 : 0),
                cell: (u) => (
                  <Badge variant={u.bisaDiubah ? "ember" : "muted"} className="text-[11px]">
                    {u.bisaDiubah ? "Milik Anda" : "Bawaan Platform"}
                  </Badge>
                ),
              },
              {
                id: "actions",
                header: "Aksi",
                align: "right",
                cell: (u) => (
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-9 text-xs"
                      disabled={!u.bisaDiubah}
                      title={u.bisaDiubah ? "Ubah nama satuan" : "Satuan bawaan platform tidak bisa diubah"}
                      onClick={() => bukaUbah(u)}
                    >
                      <Edit2 className="size-3.5" /> Ubah
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-9 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                      disabled={!u.bisaDiubah}
                      title={
                        u.bisaDiubah
                          ? u.dipakai > 0
                            ? `Masih dipakai ${u.dipakai} produk`
                            : "Hapus satuan"
                          : "Satuan bawaan platform tidak bisa dihapus"
                      }
                      onClick={() => hapus(u)}
                    >
                      <Trash2 className="size-3.5" /> Hapus
                    </Button>
                  </div>
                ),
              },
            ];
            return (
              <DataTable
                data={paged.data}
                columns={columns}
                rowKey={(u) => u.id}
                loading={loading}
                skeletonRows={6}
                error={loadError}
                onRetry={fetchUnits}
                emptyIcon={Ruler}
                emptyTitle="Belum ada satuan"
                emptyDescription="Tambahkan satuan pertama, misalnya pcs, kg, atau gelas."
                emptyActionLabel="Tambah Satuan"
                onEmptyAction={bukaTambah}
                isFiltered={Boolean(q) || sourceFilter !== "ALL"}
                onResetFilters={() => {
                  setSearch("");
                  setSourceFilter("ALL");
                  setPage(1);
                }}
                minWidthClassName="min-w-[540px]"
                pagination={{
                  page: paged.pagination.page,
                  pageSize: paged.pagination.limit,
                  totalItems: paged.pagination.total,
                  totalPages: paged.pagination.totalPages,
                  itemLabel: "satuan",
                  onPageChange: setPage,
                  onPageSizeChange: (nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  },
                }}
              />
            );
          })()}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <form onSubmit={simpan} className="flex flex-col overflow-hidden">
            <DialogHeader>
              <DialogTitle>{editing ? "Ubah Nama Satuan" : "Tambah Satuan"}</DialogTitle>
              <DialogDescription>
                {editing
                  ? "Semua produk yang memakai satuan ini akan ikut memakai nama baru."
                  : "Nama pendek yang dikenali kasir, misalnya pcs, kg, atau gelas."}
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-2">
              <Label htmlFor="nama-satuan">Nama Satuan *</Label>
              <Input
                id="nama-satuan"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="pcs"
                maxLength={50}
                autoFocus
              />
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={menyimpan}>
                {menyimpan ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}