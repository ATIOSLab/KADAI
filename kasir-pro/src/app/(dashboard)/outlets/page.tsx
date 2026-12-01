"use client";

import { useEffect, useState } from "react";
import {
  Building,
  Plus,
  MapPin,
  Phone,
  ShieldCheck,
  Receipt,
  Percent,
  Edit2,
  CheckCircle2,
  Star,
  PowerOff,
  Power,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { apiFetch, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { statusColorClasses } from "@/lib/status-colors";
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
import { CardGridSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { describeTaxType } from "@/lib/tax-labels";

const TAX_TYPE_DEFAULT_RATE: Record<string, number> = {
  PB1_10: 10,
  PPN_11: 11,
  PPN_12: 12,
  NONE: 0,
};

interface OutletItem {
  id: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  isMain: boolean;
  taxType: string;
  taxRate: number | string;
  serviceChargeRate: number | string;
  outletType?: string;
  kitchenWorkflow?: string;
  costingMethod?: string;
  isActive: boolean;
}

export default function OutletsPage() {
  const [outlets, setOutlets] = useState<OutletItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOutlet, setEditingOutlet] = useState<OutletItem | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    address: "",
    phone: "",
    isMain: false,
    taxType: "PB1_10",
    taxRate: 10,
    serviceChargeRate: 5,
    outletType: "RETAIL_BOOTH",
    kitchenWorkflow: "DIRECT_SERVE",
    costingMethod: "FIFO",
  });

  const fetchOutlets = async () => {
    try {
      setLoading(true);
      const data = await apiFetch<{ data: any[] }>("/api/outlets");
      setOutlets(data.data || []);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal memuat data cabang");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOutlets();
  }, []);

  const handleOpenAdd = () => {
    setEditingOutlet(null);
    setFormData({
      name: "",
      code: "",
      address: "",
      phone: "",
      isMain: outlets.length === 0,
      taxType: "PB1_10",
      taxRate: 10,
      serviceChargeRate: 5,
      outletType: "RETAIL_BOOTH",
      kitchenWorkflow: "DIRECT_SERVE",
      costingMethod: "FIFO",
    });
    setIsDialogOpen(true);
  };

  const confirm = useConfirm();

  /**
   * Mengaktifkan / menonaktifkan cabang. Server tetap memegang aturan: cabang
   * utama, cabang aktif terakhir, dan cabang yang lacinya masih terbuka akan
   * ditolak dengan pesan yang menjelaskan sebabnya.
   */
  const handleToggleOutlet = async (outlet: OutletItem) => {
    const akanNonaktif = outlet.isActive;
    const setuju = await confirm(
      akanNonaktif
        ? `Cabang "${outlet.name}" akan dinonaktifkan dan tidak lagi muncul di pemilih cabang. Transaksi lama tetap tersimpan.`
        : `Aktifkan kembali cabang "${outlet.name}"?`,
      akanNonaktif
        ? { title: "Nonaktifkan cabang?", confirmLabel: "Ya, nonaktifkan", variant: "danger" }
        : { title: "Aktifkan cabang?", confirmLabel: "Ya, aktifkan" }
    );
    if (!setuju) return;

    try {
      const data = akanNonaktif
        ? await apiFetch<{ message?: string }>(
            `/api/outlets?id=${encodeURIComponent(outlet.id)}`,
            { method: "DELETE" }
          )
        : await apiFetch<{ message?: string }>("/api/outlets", {
            method: "PUT",
            body: { id: outlet.id, isActive: true },
          });
      toast.success(data.message || "Status cabang diperbarui");
      fetchOutlets();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengubah status cabang");
    }
  };

  const handleOpenEdit = (outlet: OutletItem) => {
    setEditingOutlet(outlet);
    setFormData({
      name: outlet.name,
      code: outlet.code,
      address: outlet.address || "",
      phone: outlet.phone || "",
      isMain: outlet.isMain,
      taxType: outlet.taxType,
      taxRate: Number(outlet.taxRate),
      serviceChargeRate: Number(outlet.serviceChargeRate),
      outletType: outlet.outletType || "RETAIL_BOOTH",
      kitchenWorkflow: outlet.kitchenWorkflow || "DIRECT_SERVE",
      costingMethod: outlet.costingMethod || "FIFO",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.code) {
      toast.error("Nama dan kode cabang wajib diisi");
      return;
    }

    try {
      const url = "/api/outlets";
      const method = editingOutlet ? "PUT" : "POST";
      const body = editingOutlet
        ? { id: editingOutlet.id, ...formData }
        : formData;

      await apiFetch(url, { method, body });

      toast.success(editingOutlet ? "Data cabang diperbarui" : "Cabang baru berhasil dibuat");
      setIsDialogOpen(false);
      fetchOutlets();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan cabang");
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Sistem & Multi-Cabang"
        title="Manajemen Multi-Cabang & Outlet"
        description="Kelola profil outlet, kode fiskal operasional, tarif pajak lokal, dan service charge per unit bisnis."
        icon={Building}
      >
        <Button onClick={handleOpenAdd} className="shadow-sm">
          <Plus className="size-4" /> Tambah Cabang
        </Button>
      </PageHeader>

      {/* Outlet Cards */}
      {loading ? (
        <CardGridSkeleton count={3} />
      ) : outlets.length === 0 ? (
        <EmptyState
          icon={Building}
          title="Belum ada cabang terdaftar"
          description="Tambahkan gerai toko, booth kaki lima, atau dapur pusat untuk mulai mengelola operasional multi-cabang."
          actionLabel="Tambah Cabang Pertama"
          onAction={handleOpenAdd}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {outlets.map((outlet) => (
            <Card key={outlet.id} className="border border-border bg-card shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2 space-y-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-base font-bold text-foreground">{outlet.name}</CardTitle>
                    {outlet.isMain && (
                      <Badge className={`${statusColorClasses("warningStrong")} font-bold text-[10px] flex items-center gap-1`}>
                        <Star className="size-3 fill-amber-500 text-amber-500" /> Pusat (HQ)
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs font-mono font-bold text-muted-foreground">
                    KODE: {outlet.code}
                  </span>
                </div>
                <Badge variant={outlet.isActive ? "success" : "muted"} className="shrink-0">
                  {outlet.isActive ? "Aktif" : "Nonaktif"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-muted-foreground flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  {outlet.address && (
                    <div className="flex items-center gap-2">
                      <MapPin className="size-3.5 text-muted-foreground shrink-0" />
                      <span className="line-clamp-2">{outlet.address}</span>
                    </div>
                  )}
                  {outlet.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="size-3.5 text-muted-foreground shrink-0" />
                      <span>{outlet.phone}</span>
                    </div>
                  )}

                  <div className="p-2.5 rounded-lg bg-muted/50 border border-border space-y-1.5 text-[11px]">
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-muted-foreground">Regulasi Pajak:</span>
                      <span className="font-semibold text-foreground">
                        {describeTaxType(outlet.taxType, outlet.taxRate)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-muted-foreground">Service Charge:</span>
                      <span className="font-semibold text-foreground tabular-nums">{outlet.serviceChargeRate}%</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-border">
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {outlet.outletType === "CENTRAL_WAREHOUSE" ? "Gudang Pusat" :
                         outlet.outletType === "CENTRAL_KITCHEN" ? "Dapur Pusat" :
                         outlet.outletType === "FULL_SERVICE_STORE" ? "Full Service Resto" : "Booth / Kios"}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {outlet.kitchenWorkflow === "DIRECT_SERVE" ? "Langsung Saji" :
                         outlet.kitchenWorkflow === "KITCHEN_DISPATCH" ? "Tiket KDS" : "Hybrid"}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        HPP: {outlet.costingMethod || "FIFO"}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="pt-3 mt-1 border-t border-border flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`text-xs h-8 ${outlet.isActive ? "text-rose-600 hover:text-rose-700" : "text-emerald-600 hover:text-emerald-700"}`}
                    onClick={() => handleToggleOutlet(outlet)}
                  >
                    {outlet.isActive ? (
                      <>
                        <PowerOff className="size-3.5 mr-1" /> Nonaktifkan
                      </>
                    ) : (
                      <>
                        <Power className="size-3.5 mr-1" /> Aktifkan
                      </>
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-8"
                    onClick={() => handleOpenEdit(outlet)}
                  >
                    <Edit2 className="size-3.5 mr-1" /> Konfigurasi Cabang
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Dialog Form */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingOutlet ? "Konfigurasi Cabang" : "Tambah Cabang Baru"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
            <DialogBody className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Nama Cabang *</Label>
                  <Input
                    placeholder="Contoh: Outlet Senopati"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Kode Cabang *</Label>
                  <Input
                    placeholder="JKT-01"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Alamat Lengkap</Label>
                <Input
                  placeholder="Jl. Senopati No. 45, Jakarta Selatan"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Nomor Telepon Outlet</Label>
                <Input
                  placeholder="021-5551234"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border">
                <div className="space-y-1.5">
                  <Label>Tipe Cabang</Label>
                  <Select
                    value={formData.outletType}
                    onValueChange={(val) => setFormData({ ...formData, outletType: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="RETAIL_BOOTH">Booth / Kaki Lima / Pop-up</SelectItem>
                      <SelectItem value="FULL_SERVICE_STORE">Restoran / Toko Full Service</SelectItem>
                      <SelectItem value="CENTRAL_KITCHEN">Dapur Pusat (Central Kitchen)</SelectItem>
                      <SelectItem value="CENTRAL_WAREHOUSE">Gudang Pusat (Warehouse)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Alur Operasional Dapur</Label>
                  <Select
                    value={formData.kitchenWorkflow}
                    onValueChange={(val) => setFormData({ ...formData, kitchenWorkflow: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DIRECT_SERVE">Langsung Saji (Bypass KDS)</SelectItem>
                      <SelectItem value="KITCHEN_DISPATCH">Kirim ke Layar Dapur (KDS)</SelectItem>
                      <SelectItem value="HYBRID">Hybrid (Sesuai Kategori)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Metode Perhitungan HPP</Label>
                  <Select
                    value={formData.costingMethod}
                    onValueChange={(val) => setFormData({ ...formData, costingMethod: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FIFO">FIFO (First-In, First-Out)</SelectItem>
                      <SelectItem value="FEFO">FEFO (First-Expired, First-Out)</SelectItem>
                      <SelectItem value="AVERAGE">Weighted Average (Rata-rata)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Service Charge (%)</Label>
                  <Input
                    type="number"
                    min="0"
                    max="50"
                    value={formData.serviceChargeRate}
                    onChange={(e) => setFormData({ ...formData, serviceChargeRate: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Tipe Pajak</Label>
                <Select
                  value={formData.taxType}
                  onValueChange={(val) =>
                    setFormData({
                      ...formData,
                      taxType: val,
                      taxRate: TAX_TYPE_DEFAULT_RATE[val] ?? formData.taxRate,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PB1_10">PB1 Pajak Resto (10%)</SelectItem>
                    <SelectItem value="PPN_11">PPN 11% (Ritel)</SelectItem>
                    <SelectItem value="PPN_12">PPN 12% (Barang Mewah / PMK)</SelectItem>
                    <SelectItem value="NONE">Tanpa Pajak (0%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isMainCheckbox"
                  checked={formData.isMain}
                  onChange={(e) => setFormData({ ...formData, isMain: e.target.checked })}
                  className="size-4 rounded border-border"
                />
                <Label htmlFor="isMainCheckbox" className="text-xs cursor-pointer">
                  Jadikan sebagai Cabang Utama (Pusat / HQ)
                </Label>
              </div>
            </DialogBody>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit">
                {editingOutlet ? "Simpan Perubahan" : "Buat Cabang"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
