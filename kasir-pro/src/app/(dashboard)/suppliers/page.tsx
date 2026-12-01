"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Truck,
  Plus,
  Phone,
  Mail,
  MapPin,
  PackageCheck,
  Edit2,
  Building2,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { paginateItems } from "@/lib/pagination";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { CardGridSkeleton } from "@/components/shared/loading-skeleton";

interface SupplierItem {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  isActive: boolean;
  _count?: {
    batches: number;
  };
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierItem | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
  });

  const fetchSuppliers = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      // includeInactive=1: pemasok nonaktif tetap tampil (dengan badge) supaya
      // bisa diaktifkan kembali; tanpa ini barisnya hilang dari layar selamanya.
      const data = await apiFetch<{ data: any[] }>(
        `/api/suppliers?search=${encodeURIComponent(search)}&includeInactive=1`
      );
      setSuppliers(data.data || []);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal memuat data pemasok";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      if (statusFilter === "ACTIVE" && !s.isActive) return false;
      if (statusFilter === "INACTIVE" && s.isActive) return false;
      return true;
    });
  }, [suppliers, statusFilter]);

  const paginatedSuppliers = useMemo(
    () => paginateItems(filteredSuppliers, page, pageSize),
    [filteredSuppliers, page, pageSize]
  );

  const handleOpenAdd = () => {
    setEditingSupplier(null);
    setFormData({ name: "", phone: "", email: "", address: "" });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (sup: SupplierItem) => {
    setEditingSupplier(sup);
    setFormData({
      name: sup.name,
      phone: sup.phone || "",
      email: sup.email || "",
      address: sup.address || "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      toast.error("Nama pemasok wajib diisi");
      return;
    }

    try {
      const url = "/api/suppliers";
      const method = editingSupplier ? "PUT" : "POST";
      const body = editingSupplier
        ? { id: editingSupplier.id, ...formData }
        : formData;

      await apiFetch(url, { method, body });

      toast.success(editingSupplier ? "Data pemasok berhasil diperbarui" : "Pemasok baru berhasil ditambahkan");
      setIsDialogOpen(false);
      fetchSuppliers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan pemasok");
    }
  };

  const handleToggleStatus = async (sup: SupplierItem) => {
    try {
      await apiFetch("/api/suppliers", {
        method: "PUT",
        body: { id: sup.id, isActive: !sup.isActive },
      });
      toast.success(`Status pemasok berhasil diubah`);
      fetchSuppliers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengubah status");
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Katalog & Rantai Pasok"
        title="Manajemen Pemasok & Vendor"
        description="Kelola data vendor, histori pengiriman batch persediaan, dan kontak pembelian."
        icon={Truck}
      >
        <Button onClick={handleOpenAdd} className="shadow-sm">
          <Plus className="size-4 mr-2" /> Tambah Pemasok
        </Button>
      </PageHeader>

      {/* Filter & Search */}
      <TableToolbar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Cari pemasok, telepon, email..."
        activeFilterCount={statusFilter !== "ALL" ? 1 : 0}
        onResetFilters={() => {
          setSearch("");
          setStatusFilter("ALL");
          setPage(1);
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "ACTIVE", "INACTIVE"] as const).map((st) => (
            <Button
              key={st}
              type="button"
              size="sm"
              variant={statusFilter === st ? "default" : "outline"}
              className="min-h-9 text-xs"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
            >
              {st === "ALL" ? "Semua" : st === "ACTIVE" ? "Aktif" : "Nonaktif"}
            </Button>
          ))}
        </div>
      </TableToolbar>

      {/* Supplier Grid / List */}
      {loading ? (
        <CardGridSkeleton count={3} />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={fetchSuppliers} />
      ) : filteredSuppliers.length === 0 ? (
        <Card className="bg-card border-border">
          <EmptyState
            icon={Building2}
            title={
              search.trim() || statusFilter !== "ALL"
                ? "Tidak Ada Pemasok yang Cocok"
                : "Belum Ada Pemasok Terdaftar"
            }
            description={
              search.trim() || statusFilter !== "ALL"
                ? "Coba ubah kata kunci pencarian atau reset filter status."
                : "Daftarkan vendor bahan baku atau distributor barang ritel Anda untuk memudahkan pelacakan batch FIFO."
            }
            actionLabel={
              search.trim() || statusFilter !== "ALL" ? "Reset Filter" : "Tambah Sekarang"
            }
            onAction={
              search.trim() || statusFilter !== "ALL"
                ? () => {
                    setSearch("");
                    setStatusFilter("ALL");
                    setPage(1);
                  }
                : handleOpenAdd
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedSuppliers.data.map((sup) => (
              <Card key={sup.id} className="border border-border bg-card hover:shadow-sm transition-shadow">
                <CardHeader className="pb-3 flex flex-row items-start justify-between space-y-0 gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base font-bold text-foreground truncate">{sup.name}</CardTitle>
                    <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <PackageCheck className="size-3.5 text-emerald-600 shrink-0" />
                      {sup._count?.batches || 0} Batch Pasokan Tercatat
                    </span>
                  </div>
                  <Badge variant={sup.isActive ? "success" : "muted"} className="shrink-0">
                    {sup.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-3 text-xs text-muted-foreground">
                  {sup.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="size-3.5 shrink-0" />
                      <span>{sup.phone}</span>
                    </div>
                  )}
                  {sup.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="size-3.5 shrink-0" />
                      <span className="truncate">{sup.email}</span>
                    </div>
                  )}
                  {sup.address && (
                    <div className="flex items-center gap-2">
                      <MapPin className="size-3.5 shrink-0" />
                      <span className="line-clamp-2">{sup.address}</span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs min-h-9"
                      onClick={() => handleOpenEdit(sup)}
                    >
                      <Edit2 className="size-3.5" /> Ubah Data
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className={`text-xs min-h-9 ${
                        sup.isActive
                          ? "text-rose-600 border-rose-200 hover:bg-rose-50"
                          : "text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                      }`}
                      onClick={() => handleToggleStatus(sup)}
                    >
                      {sup.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <TablePagination
            page={paginatedSuppliers.pagination.page}
            pageSize={paginatedSuppliers.pagination.limit}
            totalItems={paginatedSuppliers.pagination.total}
            totalPages={paginatedSuppliers.pagination.totalPages}
            itemLabel="pemasok"
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* Modal Dialog Form */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingSupplier ? "Perbarui Data Pemasok" : "Tambah Pemasok Baru"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
            <DialogBody className="space-y-4">
              <div className="space-y-1.5">
                <Label>Nama Pemasok / Perusahaan *</Label>
                <Input
                  placeholder="Contoh: PT Sumber Pangan Makmur"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Nomor Telepon / WA</Label>
                  <Input
                    placeholder="08123456789"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    placeholder="order@supplier.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Alamat Lengkap</Label>
                <Input
                  placeholder="Jl. Pergudangan No. 8, Jakarta Barat"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit">
                {editingSupplier ? "Simpan Perubahan" : "Tambahkan Pemasok"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
