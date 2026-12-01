"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { soundEffects } from "@/lib/audio-effects";
import {
  ChefHat,
  Coffee,
  Clock,
  CheckCircle2,
  Flame,
  RefreshCw,
  Volume2,
  VolumeX,
  UtensilsCrossed,
  Columns,
  LayoutGrid,
  AlertTriangle,
  Moon,
  Sun,
  Maximize2,
  Minimize2,
  Inbox,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";

interface KDSItemSnapshot {
  productId: string;
  name: string;
  quantity: number;
  unit: string;
  station: string;
  notes: string | null;
}

interface KDSOrder {
  id: string;
  saleId: string;
  station: string;
  status: "QUEUED" | "COOKING" | "READY" | "SERVED" | "CANCELED";
  itemsJson: KDSItemSnapshot[];
  notes: string | null;
  tableNo: string | null;
  orderType: string;
  queuedAt: string;
  startedAt: string | null;
  readyAt: string | null;
  sale: {
    invoiceNumber: string;
    customerName: string | null;
    outletId?: string | null;
    outlet?: {
      id: string;
      name: string;
      code: string;
    } | null;
  };
}

interface OutletOption {
  id: string;
  name: string;
  code: string;
}

const KDS_COCKPIT_STORAGE_KEY = "kadai-kds-dark-cockpit";
const KDS_SOUND_STORAGE_KEY = "kadai-kds-sound-enabled";

export default function KDSPage() {
  const [orders, setOrders] = useState<KDSOrder[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>("ALL");
  const [outletsError, setOutletsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [activeStation, setActiveStation] = useState<"ALL" | "KITCHEN" | "BAR">("ALL");
  // Default mengikuti tema global KADAI (terang). Dark Cockpit bersifat opsional.
  const [cockpitMode, setCockpitMode] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [viewMode, setViewMode] = useState<"kanban" | "grid">("kanban");
  const [currentTime, setCurrentTime] = useState<number>(0);
  const prevOrderCountRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    try {
      const savedCockpit = window.localStorage.getItem(KDS_COCKPIT_STORAGE_KEY);
      if (savedCockpit === "true") {
        setCockpitMode(true);
      }
      const savedSound = window.localStorage.getItem(KDS_SOUND_STORAGE_KEY);
      if (savedSound === "false") {
        setSoundEnabled(false);
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, []);

  useEffect(() => {
    setCurrentTime(Date.now());
    const timerInterval = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(timerInterval);
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setFullscreenMode(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && fullscreenMode && !document.fullscreenElement) {
        setFullscreenMode(false);
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [fullscreenMode]);

  const toggleCockpitMode = () => {
    setCockpitMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(KDS_COCKPIT_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(KDS_SOUND_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (next) {
        soundEffects.playKitchenChime();
        toast.info("Suara lonceng dapur aktif");
      } else {
        toast.info("Suara lonceng dapur dibisukan");
      }
      return next;
    });
  };

  const toggleFullscreen = async () => {
    const next = !fullscreenMode;
    setFullscreenMode(next);
    try {
      if (next && containerRef.current && document.fullscreenEnabled && !document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Tetap gunakan fallback overlay layar penuh tanpa mengganggu antrean
    }
  };

  useEffect(() => {
    // Daftar cabang hanya untuk filter papan; kegagalannya tidak menyesatkan
    // jumlah tiket, tetapi TIDAK boleh hilang senyap - ditandai di UI + log.
    // apiFetch sudah melempar ApiError untuk balasan HTTP gagal (mis. 500 JSON),
    // jadi dropdown tidak pernah kosong tanpa penjelasan.
    apiFetch<{ data: OutletOption[] }>("/api/outlets")
      .then((d) => {
        if (d.data) setOutlets(d.data);
        setOutletsError(false);
      })
      .catch((err) => {
        setOutletsError(true);
        console.warn("[kds] gagal memuat daftar cabang untuk filter", err);
      });
  }, []);

  const fetchOrders = useCallback(
    async (quiet = false) => {
      try {
        if (!quiet) setLoading(true);
        const outletParam = selectedOutletId !== "ALL" ? `&outletId=${selectedOutletId}` : "";
        const data = await apiFetch<{ data: KDSOrder[] }>(
          `/api/kds?station=${activeStation}${outletParam}`
        );
        const newOrders: KDSOrder[] = data.data || [];
        if (
          prevOrderCountRef.current !== null &&
          newOrders.length > prevOrderCountRef.current &&
          soundEnabledRef.current
        ) {
          soundEffects.playKitchenChime();
        }
        prevOrderCountRef.current = newOrders.length;
        setOrders(newOrders);
        setError(null);
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : "Gagal memperbarui antrean dapur";
        setError(msg);
        if (!quiet) toast.error(msg);
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [activeStation, selectedOutletId]
  );

  useEffect(() => {
    prevOrderCountRef.current = null;
    fetchOrders();
    const interval = setInterval(() => fetchOrders(true), 6000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const updateStatus = async (id: string, newStatus: string) => {
    if (updatingId === id) return;
    setUpdatingId(id);
    try {
      await apiFetch("/api/kds", { method: "PUT", body: { id, status: newStatus } });

      if (newStatus === "READY" && soundEnabledRef.current) {
        soundEffects.playKitchenChime();
      }
      toast.success(`Tiket berhasil diubah ke ${newStatus}`);
      await fetchOrders(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Terjadi kesalahan jaringan");
    } finally {
      setUpdatingId(null);
    }
  };

  const getElapsedTime = (queuedAtStr: string) => {
    if (!currentTime) return "00:00";
    const diffSec = Math.max(0, Math.floor((currentTime - new Date(queuedAtStr).getTime()) / 1000));
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getElapsedMinutes = (queuedAtStr: string) => {
    if (!currentTime) return 0;
    return Math.floor((currentTime - new Date(queuedAtStr).getTime()) / 60000);
  };

  const queuedOrders = orders.filter((o) => o.status === "QUEUED");
  const cookingOrders = orders.filter((o) => o.status === "COOKING");
  const readyOrders = orders.filter((o) => o.status === "READY");
  const lateOrders = orders.filter((o) => getElapsedMinutes(o.queuedAt) >= 15);

  const renderOrderCard = (ord: KDSOrder) => {
    const elapsedMins = getElapsedMinutes(ord.queuedAt);
    const isLate = elapsedMins >= 15;
    const isWarning = elapsedMins >= 10 && elapsedMins < 15;

    const timerClasses = isLate
      ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-500/40 animate-pulse"
      : isWarning
        ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-500/40"
        : "bg-muted text-muted-foreground border-border";

    const stationBadge =
      ord.station === "BAR" ? (
        <Badge
          variant="outline"
          className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-500/40"
        >
          BAR
        </Badge>
      ) : (
        <Badge
          variant="ember"
          className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
        >
          DAPUR
        </Badge>
      );

    return (
      <Card
        key={ord.id}
        className={cn(
          "flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card text-card-foreground transition-all hover:shadow-md",
          isLate && "border-rose-300 dark:border-rose-500/50"
        )}
      >
        <div className="p-3.5 border-b border-border bg-muted/40">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {stationBadge}
              <h3 className="text-base font-bold tracking-tight text-foreground truncate">
                {ord.tableNo || "Takeaway"}
              </h3>
            </div>

            <div
              className={cn(
                "px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border flex items-center gap-1 shrink-0 tabular-nums",
                timerClasses
              )}
            >
              <Clock className="size-3" />
              <span>{getElapsedTime(ord.queuedAt)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground mt-2 font-mono">
            <span className="truncate">#{ord.sale.invoiceNumber}</span>
            <span className="font-sans font-semibold text-foreground truncate">
              {ord.sale.customerName || "Pelanggan"}
            </span>
          </div>
        </div>

        <CardContent className="p-3.5 space-y-2 flex-1">
          {ord.itemsJson.map((item, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl flex items-start justify-between gap-2 border border-border bg-muted/40 text-foreground"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-primary tabular-nums shrink-0">
                    {item.quantity}x
                  </span>
                  <span className="text-xs font-semibold leading-tight text-foreground truncate">
                    {item.name}
                  </span>
                </div>
                {item.notes && (
                  <p className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold mt-1 bg-rose-50 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-500/30 px-2 py-0.5 rounded-md inline-block">
                    Catatan item: {item.notes}
                  </p>
                )}
              </div>
              <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                {item.unit}
              </span>
            </div>
          ))}

          {ord.notes && (
            <div className="text-xs p-2.5 rounded-xl border border-border bg-muted/30 text-muted-foreground">
              <strong className="text-primary font-bold">Catatan:</strong> {ord.notes}
            </div>
          )}
        </CardContent>

        <div className="p-3 pt-0">
          {ord.status === "QUEUED" && (
            <Button
              onClick={() => updateStatus(ord.id, "COOKING")}
              disabled={updatingId === ord.id}
              className="w-full font-bold text-xs h-10 rounded-xl"
            >
              <Flame className="size-3.5" /> Mulai Masak / Siapkan
            </Button>
          )}

          {ord.status === "COOKING" && (
            <Button
              variant="success"
              onClick={() => updateStatus(ord.id, "READY")}
              disabled={updatingId === ord.id}
              className="w-full font-bold text-xs h-10 rounded-xl"
            >
              <CheckCircle2 className="size-3.5" /> Siap Saji (Ready)
            </Button>
          )}

          {ord.status === "READY" && (
            <Button
              onClick={() => updateStatus(ord.id, "SERVED")}
              disabled={updatingId === ord.id}
              variant="outline"
              className="w-full font-bold text-xs h-10 rounded-xl border-emerald-500/50 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
            >
              <UtensilsCrossed className="size-3.5" /> Selesai Diantar ke Meja
            </Button>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div
      ref={containerRef}
      data-kds-mode={cockpitMode ? "cockpit" : "global"}
      data-kds-fullscreen={fullscreenMode ? "true" : "false"}
      className={cn(
        "space-y-6 transition-colors",
        cockpitMode &&
          !fullscreenMode &&
          "dark rounded-2xl border border-border bg-background text-foreground p-4 sm:p-6 shadow-lg",
        fullscreenMode &&
          "fixed inset-0 z-50 overflow-y-auto bg-background text-foreground p-4 sm:p-6",
        fullscreenMode && cockpitMode && "dark"
      )}
    >
      <PageHeader
        eyebrow="Operasional & Transaksi"
        title="Kitchen Display System (KDS)"
        description="Layar alur masak dapur & bar real-time berstandar enterprise pipeline."
        icon={ChefHat}
        dark={cockpitMode}
        className="mb-0"
      >
        <div className="flex flex-wrap items-center gap-2">
          {outlets.length > 0 && (
            <div className="w-40 sm:w-44">
              <Select value={selectedOutletId} onValueChange={setSelectedOutletId}>
                <SelectTrigger
                  aria-label="Filter cabang KDS"
                  className="h-9 text-xs font-semibold rounded-lg bg-card text-foreground border-border"
                >
                  <SelectValue placeholder="Pilih Cabang" />
                </SelectTrigger>
                <SelectContent className={cn(cockpitMode && "dark")}>
                  <SelectItem value="ALL">Semua Cabang</SelectItem>
                  {outlets.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {outletsError && (
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Filter cabang tidak tersedia
            </span>
          )}

          <div
            role="group"
            aria-label="Filter stasiun dapur"
            className="inline-flex p-1 rounded-lg border border-border bg-card"
          >
            {(
              [
                { id: "ALL", label: "Semua", icon: null },
                { id: "KITCHEN", label: "Dapur", icon: Flame },
                { id: "BAR", label: "Bar", icon: Coffee },
              ] as const
            ).map((st) => {
              const Icon = st.icon;
              const active = activeStation === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveStation(st.id)}
                  className={cn(
                    "min-h-8 px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    active
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                  )}
                >
                  {Icon && <Icon className="size-3.5" />}
                  <span>{st.label}</span>
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Mode tampilan antrean"
            className="inline-flex p-1 rounded-lg border border-border bg-card"
          >
            <button
              type="button"
              aria-pressed={viewMode === "kanban"}
              aria-label="Tampilan Kanban Pipeline"
              title="Tampilan Kanban Pipeline"
              onClick={() => setViewMode("kanban")}
              className={cn(
                "min-h-8 px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                viewMode === "kanban"
                  ? "bg-muted text-foreground font-bold shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Columns className="size-3.5" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              aria-label="Tampilan Grid"
              title="Tampilan Grid"
              onClick={() => setViewMode("grid")}
              className={cn(
                "min-h-8 px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                viewMode === "grid"
                  ? "bg-muted text-foreground font-bold shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="size-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>

          <Button
            type="button"
            size="sm"
            variant={cockpitMode ? "default" : "outline"}
            onClick={toggleCockpitMode}
            aria-pressed={cockpitMode}
            className="h-9 px-3 rounded-lg text-xs font-semibold"
            title="Mode kontras gelap khusus layar monitor dapur"
          >
            {cockpitMode ? (
              <>
                <Sun className="size-3.5" /> Mode Standar
              </>
            ) : (
              <>
                <Moon className="size-3.5" /> Dark Cockpit
              </>
            )}
          </Button>

          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Bisukan lonceng dapur" : "Aktifkan lonceng dapur"}
            title={soundEnabled ? "Lonceng dapur aktif (klik untuk bisukan)" : "Lonceng dapur dibisukan"}
            className={cn(
              "size-9 rounded-lg",
              soundEnabled ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
            )}
          >
            {soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </Button>

          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => fetchOrders()}
            aria-label="Muat ulang antrean dapur"
            title="Muat ulang antrean"
            className="size-9 rounded-lg"
          >
            <RefreshCw className={cn("size-4", loading && "animate-spin")} />
          </Button>

          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => void toggleFullscreen()}
            aria-label={fullscreenMode ? "Keluar layar penuh KDS" : "Mode layar penuh KDS"}
            title={fullscreenMode ? "Keluar layar penuh (Esc)" : "Layar penuh dapur"}
            className="size-9 rounded-lg"
          >
            {fullscreenMode ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </Button>
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Antrean Masuk"
          value={loading ? "—" : queuedOrders.length}
          description="Menunggu mulai masak"
          icon={Inbox}
          badge="Menunggu"
          badgeVariant="neutral"
          dark={cockpitMode}
        />
        <StatCard
          title="Sedang Dimasak"
          value={loading ? "—" : cookingOrders.length}
          description="Aktif di stasiun dapur/bar"
          icon={Flame}
          badge="Proses Dapur"
          badgeVariant="default"
          dark={cockpitMode}
        />
        <StatCard
          title="Siap Saji"
          value={loading ? "—" : readyOrders.length}
          description="Menunggu pengantaran ke meja"
          icon={CheckCircle2}
          badge="Siap Antar"
          badgeVariant="success"
          dark={cockpitMode}
        />
        <StatCard
          title="Terlambat (>15m)"
          value={loading ? "—" : lateOrders.length}
          description={lateOrders.length > 0 ? "Perlu prioritas segera" : "Seluruh antrean tepat waktu"}
          icon={AlertTriangle}
          badge={lateOrders.length > 0 ? "Prioritas!" : "Aman"}
          badgeVariant={lateOrders.length > 0 ? "danger" : "success"}
          dark={cockpitMode}
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-4 space-y-3 rounded-2xl">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-5 w-8 rounded-md" />
              </div>
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-28 w-full rounded-xl" />
            </Card>
          ))}
        </div>
      ) : error && orders.length === 0 ? (
        <ErrorState
          title="Gagal Memuat Antrean Dapur"
          message={error}
          onRetry={() => fetchOrders()}
          retryLabel="Muat Ulang"
        />
      ) : orders.length === 0 ? (
        <Card className="rounded-2xl border border-border bg-card">
          <EmptyState
            icon={CheckCircle2}
            title="Semua Antrean Dapur Selesai"
            description="Tidak ada pesanan aktif saat ini. Pesanan baru dari kasir POS akan muncul otomatis di sini disertai denting lonceng dapur."
          />
        </Card>
      ) : viewMode === "kanban" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Column 1: Queued */}
          <div className="rounded-2xl p-4 border border-border bg-muted/40 space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-border px-1">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-muted-foreground" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  1. Antrean Baru
                </h2>
              </div>
              <Badge variant="outline" className="text-[11px] font-mono font-bold tabular-nums">
                {queuedOrders.length}
              </Badge>
            </div>

            <div className="space-y-3 min-h-[260px]">
              {queuedOrders.length === 0 ? (
                <div className="p-8 text-center text-xs font-medium text-muted-foreground rounded-xl border border-dashed border-border">
                  Tidak ada antrean baru
                </div>
              ) : (
                queuedOrders.map(renderOrderCard)
              )}
            </div>
          </div>

          {/* Column 2: Cooking */}
          <div className="rounded-2xl p-4 border border-border bg-muted/40 space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-border px-1">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-primary animate-pulse" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                  2. Sedang Dimasak
                </h2>
              </div>
              <Badge variant="ember" className="text-[11px] font-mono font-bold tabular-nums">
                {cookingOrders.length}
              </Badge>
            </div>

            <div className="space-y-3 min-h-[260px]">
              {cookingOrders.length === 0 ? (
                <div className="p-8 text-center text-xs font-medium text-muted-foreground rounded-xl border border-dashed border-border">
                  Tidak ada yang sedang dimasak
                </div>
              ) : (
                cookingOrders.map(renderOrderCard)
              )}
            </div>
          </div>

          {/* Column 3: Ready */}
          <div className="rounded-2xl p-4 border border-border bg-muted/40 space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-border px-1">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-500" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  3. Siap Saji (Ready)
                </h2>
              </div>
              <Badge variant="success" className="text-[11px] font-mono font-bold tabular-nums">
                {readyOrders.length}
              </Badge>
            </div>

            <div className="space-y-3 min-h-[260px]">
              {readyOrders.length === 0 ? (
                <div className="p-8 text-center text-xs font-medium text-muted-foreground rounded-xl border border-dashed border-border">
                  Belum ada pesanan siap saji
                </div>
              ) : (
                readyOrders.map(renderOrderCard)
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {orders.map(renderOrderCard)}
        </div>
      )}
    </div>
  );
}
