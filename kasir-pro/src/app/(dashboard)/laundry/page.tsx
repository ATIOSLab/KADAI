"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Shirt,
  Sparkles,
  Wind,
  Flame,
  CheckCircle2,
  CheckCheck,
  Search,
  RefreshCw,
  Phone,
  Clock,
  ExternalLink,
  Loader2,
  QrCode,
  Tag,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import Link from "next/link";

interface LaundryJob {
  id: string;
  jobCode: string;
  trackingToken: string;
  serviceType: string;
  status: string;
  paymentStatus: string;
  weightKg: number | null;
  itemCount: number | null;
  fragrance: string | null;
  rackLocation: string | null;
  specialNotes: string | null;
  estimatedDoneAt: string;
  receivedAt: string;
  totalAmount: number;
  downPayment: number;
  remainingAmount: number;
  customerName: string;
  customerPhone: string | null;
  outlet: { name: string } | null;
  handledBy: { name: string } | null;
}

const STAGES = [
  { id: "ALL", label: "Semua Order" },
  { id: "RECEIVED", label: "Diterima", icon: Shirt },
  { id: "WASHING", label: "Cuci", icon: Sparkles },
  { id: "DRYING", label: "Pengering", icon: Wind },
  { id: "IRONING", label: "Setrika", icon: Flame },
  { id: "READY_FOR_PICKUP", label: "Siap Ambil", icon: CheckCircle2 },
  { id: "COMPLETED", label: "Selesai", icon: CheckCheck },
];

function formatRp(val: number): string {
  return "Rp" + Math.round(val).toLocaleString("id-ID");
}

function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export default function LaundryDashboardPage() {
  const [jobs, setJobs] = useState<LaundryJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStage, setSelectedStage] = useState("ALL");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Rack dialog state (IRONING -> READY_FOR_PICKUP)
  const [rackTarget, setRackTarget] = useState<LaundryJob | null>(null);
  const [rackLocationInput, setRackLocationInput] = useState("");

  // Pickup settlement dialog state (READY_FOR_PICKUP -> COMPLETED when remainingAmount > 0)
  const [pickupTarget, setPickupTarget] = useState<LaundryJob | null>(null);
  const [pickupPaymentMethod, setPickupPaymentMethod] = useState<"CASH" | "QRIS" | "BANK_TRANSFER" | "E_WALLET">("CASH");
  const [pickupPaymentRef, setPickupPaymentRef] = useState("");

  const fetchJobs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const url = new URL("/api/laundry/jobs", window.location.origin);
      if (selectedStage !== "ALL") url.searchParams.set("status", selectedStage);
      if (appliedSearch) url.searchParams.set("search", appliedSearch);

      const json = await apiFetch<{ success?: boolean; data: any[] }>(url.toString());
      if (json.success === false) {
        // Amplop balasan menandai kegagalan walau HTTP 200 - jangan tampilkan
        // daftar usang/kosong seolah tidak ada masalah.
        throw new ApiError("Gagal memuat antrean laundry", 200);
      }
      setJobs(json.data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat antrean laundry";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [selectedStage, appliedSearch]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleSearchSubmit = () => {
    const trimmed = search.trim();
    if (trimmed === appliedSearch) {
      void fetchJobs();
    } else {
      setAppliedSearch(trimmed);
    }
  };

  const handleUpdateStatus = async (
    id: string,
    nextStatus: string,
    options?: {
      rackLocation?: string;
      pickupPaymentMethod?: "CASH" | "QRIS" | "BANK_TRANSFER" | "E_WALLET";
      pickupPaymentRef?: string;
    }
  ) => {
    try {
      setUpdatingId(id);
      await apiFetch("/api/laundry/jobs", {
        method: "PATCH",
        body: {
          id,
          status: nextStatus,
          ...(options?.rackLocation ? { rackLocation: options.rackLocation } : {}),
          ...(options?.pickupPaymentMethod ? { pickupPaymentMethod: options.pickupPaymentMethod } : {}),
          ...(options?.pickupPaymentRef ? { pickupPaymentRef: options.pickupPaymentRef } : {}),
        },
      });

      toast.success(`Status berhasil diperbarui: ${nextStatus}`);
      await fetchJobs();
      return true;
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Terjadi kesalahan");
      return false;
    } finally {
      setUpdatingId(null);
    }
  };

  const activeProcessCount = jobs.filter((j) =>
    ["RECEIVED", "WASHING", "DRYING", "IRONING"].includes(j.status)
  ).length;
  const readyPickupCount = jobs.filter((j) => j.status === "READY_FOR_PICKUP").length;
  const unpaidCount = jobs.filter((j) => Number(j.remainingAmount) > 0).length;

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        title="Antrean & Stasiun Laundry"
        eyebrow="Operasional & Transaksi"
        description="Monitor status pencucian, dryer, setrika uap, dan rak siap ambil secara terintegrasi."
        icon={Shirt}
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5"
          onClick={fetchJobs}
          disabled={loading}
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Segarkan Data</span>
        </Button>
      </PageHeader>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Work Order"
          value={loading ? "—" : jobs.length}
          description="Order sesuai filter aktif"
          icon={Shirt}
          badge="Antrean"
          badgeVariant="neutral"
        />
        <StatCard
          title="Dalam Proses"
          value={loading ? "—" : activeProcessCount}
          description="Diterima, cuci, pengering, setrika"
          icon={Sparkles}
          badge="Produksi"
          badgeVariant="default"
        />
        <StatCard
          title="Siap Ambil"
          value={loading ? "—" : readyPickupCount}
          description="Tersimpan di rak pengambilan"
          icon={CheckCircle2}
          badge="Rak Siap"
          badgeVariant="success"
        />
        <StatCard
          title="Belum Lunas"
          value={loading ? "—" : unpaidCount}
          description="Menunggu pelunasan saat ambil"
          icon={Clock}
          badge={unpaidCount > 0 ? "Tagihan" : "Lunas"}
          badgeVariant={unpaidCount > 0 ? "warning" : "success"}
        />
      </div>

      {/* Filter Stages Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none flex-nowrap">
          {STAGES.map((st) => (
            <Button
              key={st.id}
              type="button"
              size="sm"
              variant={selectedStage === st.id ? "default" : "outline"}
              onClick={() => setSelectedStage(st.id)}
              className="min-h-9 text-xs whitespace-nowrap shrink-0"
            >
              {st.label}
            </Button>
          ))}
        </div>

        {/* Search */}
        <div className="flex items-center gap-1.5 w-full md:w-80 shrink-0">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearchSubmit()}
              placeholder="Cari resi / nama / nomor WA..."
              aria-label="Cari resi, nama pelanggan, atau nomor WhatsApp"
              className="pl-9 h-10 text-xs w-full"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSearchSubmit}
            disabled={loading}
            className="h-10 px-3.5 text-xs font-semibold shrink-0"
          >
            Cari
          </Button>
        </div>
      </div>

      {error && (
        <ErrorState compact message={error} onRetry={fetchJobs} />
      )}

      {/* Grid of Job Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-4 space-y-3 rounded-2xl">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-9 w-full rounded-xl" />
            </Card>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <Card className="rounded-2xl border border-border bg-card">
          <EmptyState
            icon={Shirt}
            title="Belum Ada Pekerjaan Laundry"
            description="Order laundry yang dibuat melalui kasir POS akan otomatis muncul di stasiun pengerjaan ini."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {jobs.map((job) => {
            const isUpdating = updatingId === job.id;
            const remaining = Number(job.remainingAmount ?? 0);

            return (
              <Card
                key={job.id}
                className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar Card */}
                  <div className="p-4 pb-3 border-b border-border flex items-center justify-between bg-muted/40">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs text-foreground">
                          {job.jobCode}
                        </span>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-bold"
                        >
                          {job.serviceType === "KILOAN" ? "Kiloan" : "Satuan"}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Diterima: {new Date(job.receivedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>

                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      className="size-9 rounded-lg text-muted-foreground hover:text-foreground"
                      title="Buka Halaman Lacak Mandiri Pelanggan"
                    >
                      <Link
                        href={`/lacak/${job.trackingToken}`}
                        target="_blank"
                        aria-label={`Buka halaman lacak order ${job.jobCode}`}
                      >
                        <ExternalLink className="size-4" />
                      </Link>
                    </Button>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-3 text-xs">
                    {/* Customer Info */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-foreground">{job.customerName}</p>
                        {job.customerPhone && (
                          <a
                            href={`https://wa.me/${normalizeWhatsAppPhone(job.customerPhone)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 mt-0.5"
                          >
                            <Phone className="size-3" />
                            <span>{job.customerPhone}</span>
                          </a>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="font-black text-sm text-foreground tabular-nums">
                          {formatRp(Number(job.totalAmount))}
                        </span>
                        <p className={`text-[11px] font-bold tabular-nums ${remaining <= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}>
                          {remaining <= 0 ? "Lunas" : `Sisa ${formatRp(remaining)}`}
                        </p>
                      </div>
                    </div>

                    {/* Operational Details */}
                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-muted/50 border border-border text-[11px]">
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Berat / Item:</span>
                        <strong className="font-bold text-foreground tabular-nums">
                          {job.weightKg ? `${job.weightKg} kg` : job.itemCount ? `${job.itemCount} potong` : "-"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Lokasi Rak:</span>
                        <strong className="font-bold text-primary">
                          {job.rackLocation || "Belum dialokasikan"}
                        </strong>
                      </div>
                    </div>

                    {job.specialNotes && (
                      <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-500/30 text-[11px] text-amber-900 dark:text-amber-200">
                        <strong>Catatan:</strong> {job.specialNotes}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Action Per Status */}
                <div className="p-3 bg-muted/30 border-t border-border">
                  {job.status === "RECEIVED" && (
                    <Button
                      size="sm"
                      className="w-full h-9 rounded-lg font-bold text-xs"
                      onClick={() => handleUpdateStatus(job.id, "WASHING")}
                      disabled={isUpdating}
                    >
                      <Sparkles className="size-3.5" /> Masukkan ke Mesin Cuci
                    </Button>
                  )}

                  {job.status === "WASHING" && (
                    <Button
                      size="sm"
                      className="w-full h-9 rounded-lg font-bold text-xs bg-sky-600 hover:bg-sky-700 text-white"
                      onClick={() => handleUpdateStatus(job.id, "DRYING")}
                      disabled={isUpdating}
                    >
                      <Wind className="size-3.5" /> Pindahkan ke Dryer
                    </Button>
                  )}

                  {job.status === "DRYING" && (
                    <Button
                      size="sm"
                      variant="warning"
                      className="w-full h-9 rounded-lg font-bold text-xs"
                      onClick={() => handleUpdateStatus(job.id, "IRONING")}
                      disabled={isUpdating}
                    >
                      <Flame className="size-3.5" /> Mulai Setrika Uap
                    </Button>
                  )}

                  {job.status === "IRONING" && (
                    <Button
                      size="sm"
                      variant="success"
                      className="w-full h-9 rounded-lg font-bold text-xs"
                      onClick={() => {
                        setRackTarget(job);
                        setRackLocationInput(job.rackLocation || "");
                      }}
                      disabled={isUpdating}
                    >
                      <CheckCircle2 className="size-3.5" /> Siap Ambil (Simpan di Rak)
                    </Button>
                  )}

                  {job.status === "READY_FOR_PICKUP" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full h-9 rounded-lg font-bold text-xs"
                      onClick={() => {
                        if (remaining > 0) {
                          setPickupTarget(job);
                          setPickupPaymentMethod("CASH");
                          setPickupPaymentRef("");
                        } else {
                          void handleUpdateStatus(job.id, "COMPLETED");
                        }
                      }}
                      disabled={isUpdating}
                    >
                      <CheckCheck className="size-3.5" />
                      {remaining > 0
                        ? `Lunasi ${formatRp(remaining)} & Serahkan`
                        : "Serahkan ke Pelanggan (Selesai)"}
                    </Button>
                  )}

                  {job.status === "COMPLETED" && (
                    <div className="text-center py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center justify-center gap-1">
                      <CheckCheck className="size-3.5" /> Pakaian Telah Diambil
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Rack Allocation Dialog */}
      <Dialog open={Boolean(rackTarget)} onOpenChange={(next) => !next && setRackTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Simpan di Rak Siap Ambil</DialogTitle>
            <DialogDescription>
              Masukkan lokasi rak penyimpanan untuk order{" "}
              <span className="font-mono font-bold">{rackTarget?.jobCode}</span> ({rackTarget?.customerName}).
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-2">
            <Label htmlFor="rack-location">Lokasi Rak *</Label>
            <Input
              id="rack-location"
              value={rackLocationInput}
              onChange={(e) => setRackLocationInput(e.target.value)}
              placeholder="Contoh: Rak B-04, Gantungan 2"
              autoFocus
            />
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRackTarget(null)}>
              Batal
            </Button>
            <Button
              disabled={!rackTarget || !rackLocationInput.trim() || updatingId === rackTarget?.id}
              onClick={async () => {
                if (!rackTarget) return;
                const ok = await handleUpdateStatus(rackTarget.id, "READY_FOR_PICKUP", {
                  rackLocation: rackLocationInput.trim(),
                });
                if (ok) setRackTarget(null);
              }}
            >
              Simpan & Tandai Siap Ambil
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pickup Settlement Dialog */}
      <Dialog open={Boolean(pickupTarget)} onOpenChange={(next) => !next && setPickupTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Pelunasan & Penyerahan Cucian</DialogTitle>
            <DialogDescription>
              Order <span className="font-mono font-bold">{pickupTarget?.jobCode}</span> masih memiliki
              sisa tagihan{" "}
              <strong className="text-foreground">
                {formatRp(Number(pickupTarget?.remainingAmount ?? 0))}
              </strong>
              . Pilih metode pelunasan sebelum menyerahkan pakaian.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pickup-method">Metode Pelunasan *</Label>
              <Select
                value={pickupPaymentMethod}
                onValueChange={(val) =>
                  setPickupPaymentMethod(
                    val as "CASH" | "QRIS" | "BANK_TRANSFER" | "E_WALLET"
                  )
                }
              >
                <SelectTrigger id="pickup-method" aria-label="Metode pelunasan">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Tunai (Cash)</SelectItem>
                  <SelectItem value="QRIS">QRIS</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Transfer Bank</SelectItem>
                  <SelectItem value="E_WALLET">E-Wallet</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {pickupPaymentMethod !== "CASH" && (
              <div className="space-y-1.5">
                <Label htmlFor="pickup-ref">Referensi Pembayaran (Opsional)</Label>
                <Input
                  id="pickup-ref"
                  value={pickupPaymentRef}
                  onChange={(e) => setPickupPaymentRef(e.target.value)}
                  placeholder="No. referensi QRIS / bukti transfer"
                />
              </div>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPickupTarget(null)}>
              Batal
            </Button>
            <Button
              disabled={!pickupTarget || updatingId === pickupTarget?.id}
              onClick={async () => {
                if (!pickupTarget) return;
                const ok = await handleUpdateStatus(pickupTarget.id, "COMPLETED", {
                  pickupPaymentMethod,
                  pickupPaymentRef: pickupPaymentRef.trim() || undefined,
                });
                if (ok) setPickupTarget(null);
              }}
            >
              Konfirmasi Lunas & Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
