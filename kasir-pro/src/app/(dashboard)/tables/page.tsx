"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  QrCode,
  Plus,
  Users,
  Utensils,
  ExternalLink,
  Trash2,
  Copy,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/shared/confirm-dialog";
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
import { SearchableSelect } from "@/components/shared/searchable-select";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";

interface TableItem {
  id: string;
  tableNo: string;
  section: string;
  capacity: number;
  qrToken: string;
  isOccupied: boolean;
  outlet?: { id: string; code: string; name: string } | null;
  sales?: Array<{
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    customerName: string | null;
  }>;
}

export default function TablesPage() {
  const confirmAction = useConfirm();
  const [tables, setTables] = useState<TableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedQR, setSelectedQR] = useState<TableItem | null>(null);

  // Form State
  const [tableNo, setTableNo] = useState("");
  const [section, setSection] = useState("Lantai 1");
  const [capacity, setCapacity] = useState("4");
  const [submitting, setSubmitting] = useState(false);
  // Meja tanpa cabang membuat QR-nya menampilkan harga & stok cabang lain,
  // jadi cabang wajib dipilih saat meja dibuat.
  const [outlets, setOutlets] = useState<{ id: string; code: string; name: string }[]>([]);
  const [outletId, setOutletId] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch<{ data: any[] }>("/api/outlets");
        const list = data.data || [];
        setOutlets(list);
        const preferred = list.find((o) => o.isMain) ?? list[0];
        if (preferred) setOutletId((current) => current || preferred.id);
      } catch {
        // biarkan kosong; API akan memakai cabang utama sebagai default
      }
    })();
  }, []);

  const fetchTables = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await apiFetch<{ data: any[] }>("/api/tables");
      setTables(data.data || []);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal memuat data meja";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTables();
  }, []);

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNo.trim()) {
      toast.error("Nomor meja wajib diisi");
      return;
    }

    try {
      setSubmitting(true);
      await apiFetch("/api/tables", {
        method: "POST",
        body: {
          tableNo,
          section,
          capacity: Number(capacity) || 4,
          ...(outletId ? { outletId } : {}),
        },
      });

      toast.success(`Meja ${tableNo} berhasil ditambahkan`);
      setIsAddOpen(false);
      setTableNo("");
      fetchTables();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Terjadi kesalahan sistem");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (
      !(await confirmAction(`Hapus ${name}? Tindakan ini tidak dapat dibatalkan.`, {
        title: "Hapus Meja",
        confirmLabel: "Ya, Hapus",
        variant: "danger",
      }))
    )
      return;
    try {
      await apiFetch(`/api/tables?id=${id}`, { method: "DELETE" });
      toast.success(`${name} berhasil dihapus`);
      fetchTables();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Terjadi kesalahan sistem");
    }
  };

  const copyOrderLink = (token: string) => {
    const url = `${window.location.origin}/order/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link QR Order berhasil disalin ke clipboard!");
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Operasional & Transaksi"
        title="Meja & QR Code Order"
        description="Kelola denah meja kafe/restoran dan sediakan pemesanan mandiri via scan QR code."
        icon={QrCode}
      >
        <Button
          onClick={() => setIsAddOpen(true)}
          className="font-bold shadow-sm"
        >
          <Plus className="size-4" />
          Tambah Meja Baru
        </Button>
      </PageHeader>

      {/* Grid of Tables */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-xl border border-border bg-card animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={fetchTables} />
      ) : tables.length === 0 ? (
        <Card className="border border-border bg-card">
          <EmptyState
            icon={Utensils}
            title="Belum Ada Meja Terdaftar"
            description="Tambahkan nomor meja pertama untuk mulai menggunakan fitur Dining dan Self-Order QR."
            actionLabel="Tambah Meja Pertama"
            onAction={() => setIsAddOpen(true)}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {tables.map((t) => (
            <Card
              key={t.id}
              className="border border-border bg-card hover:shadow-md transition-shadow duration-200"
            >
                <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-black">{t.tableNo}</CardTitle>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {t.section}
                      {t.outlet ? ` · ${t.outlet.code}` : " · tanpa cabang"}
                    </span>
                  </div>
                  <Badge
                    variant={t.isOccupied ? "danger" : "secondary"}
                    className="font-bold"
                  >
                    {t.isOccupied ? "Terisi" : "Tersedia"}
                  </Badge>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Users className="size-3.5" /> Kapasitas: {t.capacity} Orang
                    </span>
                    <span className="font-mono text-[11px] bg-muted px-2 py-0.5 rounded border border-border">
                      {t.qrToken}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedQR(t)}
                      className="text-xs font-bold"
                    >
                      <QrCode className="size-3.5 mr-1.5" />
                      Lihat QR
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyOrderLink(t.qrToken)}
                      className="neo-border text-xs font-bold"
                    >
                      <Copy className="size-3.5 mr-1.5" />
                      Salin Link
                    </Button>
                  </div>

                  <div className="flex justify-between items-center pt-1 border-t border-border/40">
                    <a
                      href={`/order/${t.qrToken}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                    >
                      Buka Menu Mandiri <ExternalLink className="size-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id, t.tableNo)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      aria-label={`Hapus ${t.tableNo}`}
                      title="Hapus Meja"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
          ))}
        </div>
      )}

      {/* Add Table Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Meja Baru</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTable} className="flex flex-col overflow-hidden">
            <DialogBody className="space-y-4">
              <div className="space-y-2">
                <Label className="font-bold">Cabang *</Label>
                <SearchableSelect
                  options={outlets.map((o) => ({
                    value: o.id,
                    label: `${o.code} - ${o.name}`,
                  }))}
                  value={outletId}
                  onValueChange={setOutletId}
                  placeholder="Pilih cabang meja ini"
                />
                <p className="text-xs text-text-muted">
                  QR meja menampilkan menu, harga, dan stok dari cabang ini.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tableNo" className="font-bold">Nomor / Nama Meja</Label>
                <Input
                  id="tableNo"
                  placeholder="Contoh: Meja 05, VIP-1, Bar-2"
                  value={tableNo}
                  onChange={(e) => setTableNo(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="section" className="font-bold">Area / Lantai</Label>
                <Input
                  id="section"
                  placeholder="Contoh: Lantai 1, Outdoor, Rooftop"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="capacity" className="font-bold">Kapasitas Tamu (Kursi)</Label>
                <Input
                  id="capacity"
                  type="number"
                  min="1"
                  max="50"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={submitting}
              >
                {submitting ? "Menyimpan..." : "Simpan Meja"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* QR Code Preview Modal */}
      {selectedQR && (
        <Dialog open={!!selectedQR} onOpenChange={() => setSelectedQR(null)}>
          <DialogContent className="sm:max-w-md text-center">
            <DialogHeader>
              <DialogTitle>
                QR Code Self-Order: {selectedQR.tableNo}
              </DialogTitle>
            </DialogHeader>
            <DialogBody className="flex flex-col items-center justify-center space-y-4">
              <div className="p-4 bg-white rounded-2xl border border-border shadow-sm">
                <Image
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                    typeof window !== "undefined"
                      ? `${window.location.origin}/order/${selectedQR.qrToken}`
                      : ""
                  )}`}
                  alt={`QR Code ${selectedQR.tableNo}`}
                  width={208}
                  height={208}
                  unoptimized
                  className="size-52"
                />
              </div>
              <div className="text-center">
                <p className="font-bold text-lg text-foreground">{selectedQR.tableNo}</p>
                <p className="text-xs text-muted-foreground">{selectedQR.section} • Kapasitas {selectedQR.capacity} Tamu</p>
                <p className="text-xs font-mono text-muted-foreground mt-2 bg-muted p-2 rounded-lg border border-border break-all">
                  {typeof window !== "undefined" ? `${window.location.origin}/order/${selectedQR.qrToken}` : ""}
                </p>
              </div>
            </DialogBody>
            <DialogFooter className="flex flex-col sm:flex-row gap-2">
              <Button
                onClick={() => copyOrderLink(selectedQR.qrToken)}
                className="w-full"
              >
                <Copy className="size-4 mr-2" /> Salin Link
              </Button>
              <Button
                onClick={() => window.print()}
                variant="outline"
                className="w-full"
              >
                Cetak Lembar Meja
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
