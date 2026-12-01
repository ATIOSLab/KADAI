"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Plus,
  Edit2,
  UserMinus,
  UserCheck,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { paginateItems } from "@/lib/pagination";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { statusColorClasses } from "@/lib/status-colors";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { useSessionUser } from "@/hooks/use-session-user";
import { formatCurrency } from "@/lib/utils";
import { apiFetch, ApiError } from "@/lib/api";

interface CustomerItem {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  memberTier: string;
  loyaltyPoints: number;
  totalSpent: number | string;
  visitCount: number;
  lastVisitAt: string | null;
  notes: string | null;
  isActive: boolean;
}

export default function CustomersPage() {
  const { user: currentUser } = useSessionUser();
  const canManageStatus =
    currentUser?.role === "ADMIN" || currentUser?.role === "MANAGER";
  const loyaltyEnabled = Boolean(currentUser?.capabilities?.customerLoyalty);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    memberTier: "BRONZE",
    notes: "",
  });

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      // includeInactive=1: pelanggan nonaktif tetap tampil agar bisa diaktifkan lagi.
      let url = `/api/customers?search=${encodeURIComponent(search)}&includeInactive=1`;
      if (tierFilter !== "ALL") {
        url += `&tier=${tierFilter}`;
      }
      const data = await apiFetch<{ data: any[] }>(url);
      setCustomers(data.data || []);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal memuat data pelanggan";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [search, tierFilter]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleOpenAdd = () => {
    setEditingCustomer(null);
    setFormData({
      name: "",
      phone: "",
      email: "",
      address: "",
      memberTier: "BRONZE",
      notes: "",
    });
    setIsDialogOpen(true);
  };

  const confirm = useConfirm();

  /**
   * Menonaktifkan pelanggan. Barisnya tidak dihapus karena nota tempo lama
   * menyimpan nama penanggung utang; yang berhenti hanyalah kemunculannya di
   * pemilih kasir.
   */
  const handleActivate = async (cust: CustomerItem) => {
    try {
      const data = await apiFetch<{ message?: string }>("/api/customers", {
        method: "PUT",
        body: { id: cust.id, isActive: true },
      });
      toast.success(data.message || "Pelanggan diaktifkan kembali");
      fetchCustomers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengaktifkan pelanggan");
    }
  };

  const handleDeactivate = async (cust: CustomerItem) => {
    const setuju = await confirm(
      `Pelanggan "${cust.name}" akan dinonaktifkan dan tidak lagi muncul di pemilih kasir. Riwayat transaksinya tetap tersimpan.`,
      { title: "Nonaktifkan pelanggan?", confirmLabel: "Ya, nonaktifkan", variant: "danger" }
    );
    if (!setuju) return;

    try {
      const data = await apiFetch<{ message?: string }>(
        `/api/customers?id=${encodeURIComponent(cust.id)}`,
        { method: "DELETE" }
      );
      toast.success(data.message || "Pelanggan dinonaktifkan");
      fetchCustomers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menonaktifkan pelanggan");
    }
  };

  const handleOpenEdit = (cust: CustomerItem) => {
    setEditingCustomer(cust);
    setFormData({
      name: cust.name,
      phone: cust.phone || "",
      email: cust.email || "",
      address: cust.address || "",
      memberTier: cust.memberTier || "BRONZE",
      notes: cust.notes || "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      toast.error("Nama pelanggan wajib diisi");
      return;
    }

    try {
      const url = "/api/customers";
      const method = editingCustomer ? "PUT" : "POST";
      const body = editingCustomer
        ? { id: editingCustomer.id, ...formData }
        : formData;

      await apiFetch(url, { method, body });

      toast.success(editingCustomer ? "Data pelanggan diperbarui" : "Pelanggan baru terdaftar");
      setIsDialogOpen(false);
      fetchCustomers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan pelanggan");
    }
  };

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case "PLATINUM":
        return <Badge className={`${statusColorClasses("slateDeep")} font-bold`}>PLATINUM</Badge>;
      case "GOLD":
        return <Badge className={`${statusColorClasses("warningStrong")} font-bold`}>GOLD</Badge>;
      case "SILVER":
        return <Badge className={`${statusColorClasses("slateLight")} font-bold`}>SILVER</Badge>;
      default:
        return <Badge variant="outline" className="font-bold">BRONZE</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pelanggan"
        title="Direktori Pelanggan & Loyalitas"
        description={
          loyaltyEnabled
            ? "Kelola data pelanggan, riwayat belanja, level keanggotaan, dan poin loyalitas."
            : "Kelola data pelanggan dan riwayat transaksi. Program poin & tier dapat diaktifkan opsional di Pengaturan."
        }
        icon={Users}
      >
        <Button onClick={handleOpenAdd} className="shadow-sm">
          <Plus className="size-4 mr-2" /> Daftarkan Pelanggan
        </Button>
      </PageHeader>

      {/* Filter & Table */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <TableToolbar
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            searchPlaceholder="Cari nama, no. HP, atau email..."
            activeFilterCount={loyaltyEnabled && tierFilter !== "ALL" ? 1 : 0}
            onResetFilters={() => {
              setSearch("");
              setTierFilter("ALL");
              setPage(1);
            }}
          >
            {loyaltyEnabled && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground mr-1">Tier:</span>
                {["ALL", "BRONZE", "SILVER", "GOLD", "PLATINUM"].map((tier) => (
                  <Button
                    key={tier}
                    type="button"
                    variant={tierFilter === tier ? "default" : "outline"}
                    size="sm"
                    className="text-xs min-h-9"
                    onClick={() => {
                      setTierFilter(tier);
                      setPage(1);
                    }}
                  >
                    {tier === "ALL" ? "Semua" : tier}
                  </Button>
                ))}
              </div>
            )}
          </TableToolbar>

          {(() => {
            const paged = paginateItems(customers, page, pageSize);
            const columns: DataTableColumn<CustomerItem>[] = [
              {
                id: "name",
                header: "Nama Pelanggan",
                sortable: true,
                sortValue: (c) => c.name,
                cell: (cust) => (
                  <div>
                    <div className="font-semibold text-foreground">{cust.name}</div>
                    {cust.notes && (
                      <div className="text-[11px] text-muted-foreground font-normal mt-0.5 line-clamp-1">
                        {cust.notes}
                      </div>
                    )}
                  </div>
                ),
              },
              {
                id: "contact",
                header: "Kontak (HP/Email)",
                cell: (cust) => (
                  <div className="text-muted-foreground text-xs">
                    <div className="text-foreground font-medium">{cust.phone || "-"}</div>
                    {cust.email && <div className="text-[11px]">{cust.email}</div>}
                  </div>
                ),
              },
              ...(loyaltyEnabled
                ? ([
                    {
                      id: "memberTier",
                      header: "Tier Member",
                      align: "center",
                      sortable: true,
                      sortValue: (c: CustomerItem) => c.memberTier,
                      cell: (cust: CustomerItem) => (
                        <div className="flex flex-col items-center gap-1">
                          {getTierBadge(cust.memberTier)}
                          {!cust.isActive && (
                            <Badge variant="secondary" className="text-[10px]">
                              Nonaktif
                            </Badge>
                          )}
                        </div>
                      ),
                    },
                    {
                      id: "loyaltyPoints",
                      header: "Poin Loyalitas",
                      align: "right",
                      sortable: true,
                      sortValue: (c: CustomerItem) => c.loyaltyPoints,
                      cell: (cust: CustomerItem) => (
                        <span className="font-mono font-bold text-amber-600 tabular-nums">
                          {cust.loyaltyPoints.toLocaleString("id-ID")} Pts
                        </span>
                      ),
                    },
                  ] as DataTableColumn<CustomerItem>[])
                : ([
                    {
                      id: "status",
                      header: "Status",
                      align: "center",
                      cell: (cust: CustomerItem) => (
                        <Badge variant={cust.isActive ? "success" : "muted"}>
                          {cust.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      ),
                    },
                  ] as DataTableColumn<CustomerItem>[])),
              {
                id: "totalSpent",
                header: "Total Belanja",
                align: "right",
                sortable: true,
                sortValue: (c) => Number(c.totalSpent),
                cell: (cust) => (
                  <span className="font-mono font-bold text-foreground tabular-nums">
                    {formatCurrency(Number(cust.totalSpent))}
                  </span>
                ),
              },
              {
                id: "visitCount",
                header: "Kunjungan",
                align: "center",
                sortable: true,
                sortValue: (c) => c.visitCount,
                cell: (cust) => <span className="font-mono tabular-nums">{cust.visitCount}x</span>,
              },
              {
                id: "actions",
                header: "Aksi",
                align: "right",
                cell: (cust) => (
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs min-h-9"
                      onClick={() => handleOpenEdit(cust)}
                    >
                      <Edit2 className="size-3.5" /> Ubah
                    </Button>
                    {canManageStatus &&
                      (cust.isActive ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs min-h-9 text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => handleDeactivate(cust)}
                        >
                          <UserMinus className="size-3.5" /> Nonaktifkan
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs min-h-9 text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                          onClick={() => handleActivate(cust)}
                        >
                          <UserCheck className="size-3.5" /> Aktifkan
                        </Button>
                      ))}
                  </div>
                ),
              },
            ];

            return (
              <DataTable
                data={paged.data}
                columns={columns}
                rowKey={(c) => c.id}
                loading={loading}
                skeletonRows={5}
                error={loadError}
                onRetry={fetchCustomers}
                emptyIcon={Users}
                emptyTitle="Belum ada pelanggan"
                emptyDescription="Tambahkan data pelanggan untuk mencatat poin loyalitas dan tempo."
                emptyActionLabel="Tambah Pelanggan"
                onEmptyAction={handleOpenAdd}
                isFiltered={Boolean(search.trim()) || tierFilter !== "ALL"}
                onResetFilters={() => {
                  setSearch("");
                  setTierFilter("ALL");
                  setPage(1);
                }}
                minWidthClassName="min-w-[780px]"
                pagination={{
                  page: paged.pagination.page,
                  pageSize: paged.pagination.limit,
                  totalItems: paged.pagination.total,
                  totalPages: paged.pagination.totalPages,
                  itemLabel: "pelanggan",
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

      {/* Modal Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCustomer ? "Perbarui Profil Pelanggan" : "Daftarkan Pelanggan Baru"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
            <DialogBody className="space-y-4">
              <div className="space-y-1.5">
                <Label>Nama Lengkap *</Label>
                <Input
                  placeholder="Contoh: Budi Santoso"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className={loyaltyEnabled ? "grid grid-cols-2 gap-3" : "space-y-1.5"}>
                <div className="space-y-1.5">
                  <Label>Nomor WhatsApp / HP</Label>
                  <Input
                    placeholder="081298765432"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                {loyaltyEnabled && (
                  <div className="space-y-1.5">
                    <Label>Tier Keanggotaan</Label>
                    <Select
                      value={formData.memberTier}
                      onValueChange={(val) => setFormData({ ...formData, memberTier: val })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BRONZE">BRONZE (Dasar)</SelectItem>
                        <SelectItem value="SILVER">SILVER (Silver)</SelectItem>
                        <SelectItem value="GOLD">GOLD (Gold VIP)</SelectItem>
                        <SelectItem value="PLATINUM">PLATINUM (Prioritas)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Alamat Email</Label>
                <Input
                  type="email"
                  placeholder="budi@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Catatan Preferensi / Alamat</Label>
                <Input
                  placeholder="Preferensi meja atau alergi tertentu..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit">
                {editingCustomer ? "Simpan Perubahan" : "Simpan Pelanggan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
