"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Users,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  Store,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { TablePagination } from "@/components/shared/table-pagination";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { paginateItems } from "@/lib/pagination";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { statusColorClasses } from "@/lib/status-colors";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";

interface DemoRequestItem {
  id: string;
  fullName: string;
  businessName: string;
  businessType: string;
  phone: string;
  email: string | null;
  outletCount: number;
  notes: string | null;
  accessCode: string;
  status: "PENDING" | "APPROVED" | "CONTACTED" | "REJECTED";
  approvedAt: string | null;
  approvedBy: string | null;
  taxStatus: string | null;
  legalEntityType: string | null;
  legalName: string | null;
  nib: string | null;
  npwp: string | null;
  ownerNik: string | null;
  createdAt: string;
}

export default function DemoRequestsAdminPage() {
  const [requests, setRequests] = useState<DemoRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const json = await apiFetch<{ data: any[] }>("/api/demo-requests");
      setRequests(json.data || []);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal terhubung ke server";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleUpdateStatus = async (
    id: string,
    status: "APPROVED" | "CONTACTED" | "REJECTED"
  ) => {
    try {
      setUpdatingId(id);
      const json = await apiFetch<{ data: any }>(
        `/api/demo-requests/${id}`,
        { method: "PATCH", body: { status } }
      );
      toast.success(`Status berhasil diperbarui menjadi ${status}`);
      setRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...json.data } : r))
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Terjadi kesalahan jaringan");
    } finally {
      setUpdatingId(null);
    }
  };

  const getWaLink = (item: DemoRequestItem) => {
    let cleanPhone = item.phone.replace(/[^0-9]/g, "");
    if (cleanPhone.startsWith("0")) {
      cleanPhone = "62" + cleanPhone.substring(1);
    }
    const message = `Halo ${item.fullName} (${item.businessName}), terima kasih atas permohonan demo sistem operasi KADAI. Kode Akses Demo Anda: *${item.accessCode}*. Anda dapat login langsung di https://kadai.asia/login?code=${item.accessCode}. Tim NEW ASIA TECH siap mendampingi operasional Anda.`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  };

  const STATUS_FILTER_LABELS: Record<string, string> = {
    ALL: "Semua",
    PENDING: "Menunggu ACC",
    APPROVED: "Disetujui",
    CONTACTED: "Dihubungi",
    REJECTED: "Ditolak",
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Operator Platform"
        title="Permohonan Demo & Prospek Klien"
        description="Daftar prospek bisnis yang mengajukan permohonan demo dan kode akses sistem KADAI."
        icon={Users}
      >
        <Button
          variant="outline"
          size="sm"
          onClick={fetchRequests}
          disabled={loading}
          className="h-9 text-xs flex items-center gap-1.5"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Segarkan Data</span>
        </Button>
      </PageHeader>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Permohonan"
          value={loading ? "—" : requests.length}
          description="Seluruh prospek demo masuk"
          icon={Users}
          badge="Leads"
          badgeVariant="neutral"
        />
        <StatCard
          title="Menunggu ACC"
          value={loading ? "—" : requests.filter((r) => r.status === "PENDING").length}
          description="Perlu peninjauan & aktivasi"
          icon={Clock}
          badge="Pending"
          badgeVariant="warning"
        />
        <StatCard
          title="Disetujui (ACC)"
          value={loading ? "—" : requests.filter((r) => r.status === "APPROVED").length}
          description="Kode akses demo aktif"
          icon={CheckCircle2}
          badge="Aktif"
          badgeVariant="success"
        />
        <StatCard
          title="Sudah Dihubungi"
          value={loading ? "—" : requests.filter((r) => r.status === "CONTACTED").length}
          description="Tindak lanjut via WhatsApp"
          icon={MessageCircle}
          badge="Follow-up"
          badgeVariant="default"
        />
      </div>

      {/* Leads Table */}
      <Card className="rounded-2xl bg-card border-border shadow-xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-border space-y-3">
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              Daftar Pengajuan Demo Masuk
            </CardTitle>
            <CardDescription className="text-xs">
              Setujui permohonan atau kirim pesan WhatsApp otomatis beserta kode akses demo.
            </CardDescription>
          </div>
          <TableToolbar
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            searchPlaceholder="Cari usaha, pemohon, no. WA..."
            activeFilterCount={statusFilter !== "ALL" ? 1 : 0}
            onResetFilters={() => {
              setSearch("");
              setStatusFilter("ALL");
              setPage(1);
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {(["ALL", "PENDING", "APPROVED", "CONTACTED", "REJECTED"] as const).map((st) => (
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
                  {STATUS_FILTER_LABELS[st] ?? st}
                </Button>
              ))}
            </div>
          </TableToolbar>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-12 text-xs text-muted-foreground">
              Memuat pengajuan demo...
            </div>
          ) : loadError ? (
            <div className="p-4">
              <ErrorState message={loadError} onRetry={fetchRequests} />
            </div>
          ) : (() => {
            const q = search.trim().toLowerCase();
            const filteredRequests = requests.filter((r) => {
              if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
              if (!q) return true;
              return (
                r.businessName.toLowerCase().includes(q) ||
                r.fullName.toLowerCase().includes(q) ||
                r.phone.toLowerCase().includes(q)
              );
            });
            const paged = paginateItems(filteredRequests, page, pageSize);

            if (filteredRequests.length === 0) {
              return (
                <EmptyState
                  icon={Store}
                  title={q || statusFilter !== "ALL" ? "Tidak ada pengajuan yang cocok" : "Belum ada pengajuan demo baru"}
                  description={q || statusFilter !== "ALL" ? "Ubah kata kunci pencarian atau reset filter." : "Pengajuan demo baru dari halaman publik akan tampil di sini."}
                  actionLabel={q || statusFilter !== "ALL" ? "Reset Filter" : undefined}
                  onAction={q || statusFilter !== "ALL" ? () => { setSearch(""); setStatusFilter("ALL"); setPage(1); } : undefined}
                />
              );
            }

            return (
              <div className="space-y-4">
                <div className="neo-table overflow-x-auto border-0 rounded-none">
                  <table className="w-full min-w-[920px] text-left text-xs border-collapse">
                    <thead className="bg-muted/60 border-b border-border text-muted-foreground">
                      <tr>
                        <th className="py-3 px-4 font-bold">Waktu</th>
                        <th className="py-3 px-4 font-bold">Pemohon &amp; Usaha</th>
                        <th className="py-3 px-4 font-bold">Kontak WhatsApp</th>
                        <th className="py-3 px-4 font-bold">Sektor / Gerai</th>
                        <th className="py-3 px-4 font-bold">Kode Akses</th>
                        <th className="py-3 px-4 font-bold">Status</th>
                        <th className="py-3 px-4 font-bold text-right">Tindakan Super Admin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-foreground">
                      {paged.data.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                      <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-3.5 px-4 font-medium">
                        <div className="font-bold text-foreground flex items-center gap-1.5 flex-wrap">
                          <span>{item.businessName}</span>
                          {item.taxStatus && (
                            <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${statusColorClasses(item.taxStatus === "NON_PKP" ? "success" : "caution")}`}>
                              {item.taxStatus === "NON_PKP" ? "Non-PKP" : "PKP"}
                            </span>
                          )}
                          {item.legalEntityType && (
                            <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border ${statusColorClasses("slateStrong")}`}>
                              {item.legalEntityType}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.fullName}
                          {item.nib && <span className="font-mono text-[10px] text-muted-foreground ml-1.5">NIB: {item.nib}</span>}
                          {item.ownerNik && <span className="font-mono text-[10px] text-muted-foreground ml-1.5">NIK: {item.ownerNik}</span>}
                          {item.npwp && <span className="font-mono text-[10px] text-muted-foreground ml-1.5">NPWP: {item.npwp}</span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-foreground">{item.phone}</div>
                        {item.email && (
                          <div className="text-[10px] text-muted-foreground">{item.email}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">{item.businessType}</div>
                        <div className="text-[11px] text-muted-foreground">{item.outletCount} Gerai</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-block whitespace-nowrap font-mono font-bold px-2 py-0.5 rounded border ${statusColorClasses("ember")}`}>
                          {item.accessCode}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {item.status === "PENDING" && (
                          <Badge className={`${statusColorClasses("warningSoft")} text-[10px]`}>
                            Menunggu ACC
                          </Badge>
                        )}
                        {item.status === "APPROVED" && (
                          <Badge className={`${statusColorClasses("successSoft")} text-[10px]`}>
                            Disetujui
                          </Badge>
                        )}
                        {item.status === "CONTACTED" && (
                          <Badge className={`${statusColorClasses("infoSoft")} text-[10px]`}>
                            Dihubungi
                          </Badge>
                        )}
                        {item.status === "REJECTED" && (
                          <Badge className={`${statusColorClasses("slate")} text-[10px]`}>
                            Ditolak
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        {item.status === "PENDING" && (
                          <>
                            <Button
                              size="sm"
                              disabled={updatingId === item.id}
                              onClick={() => handleUpdateStatus(item.id, "APPROVED")}
                              className="min-h-9 text-xs px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                              Setujui (ACC)
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={updatingId === item.id}
                              onClick={() => handleUpdateStatus(item.id, "REJECTED")}
                              className="min-h-9 text-xs px-3 rounded-lg border-rose-300 text-rose-600 hover:bg-rose-50 font-bold"
                            >
                              Tolak
                            </Button>
                          </>
                        )}

                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="min-h-9 text-xs px-3 rounded-lg border-[#25D366] text-[#25D366] hover:bg-emerald-50 font-bold"
                        >
                          <a
                            href={getWaLink(item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (item.status === "PENDING") {
                                handleUpdateStatus(item.id, "CONTACTED");
                              }
                            }}
                            className="inline-flex items-center gap-1"
                          >
                            <MessageCircle className="size-3" />
                            <span>Kirim WA</span>
                          </a>
                        </Button>
                      </td>
                    </tr>
                  ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={paged.pagination.page}
                  pageSize={paged.pagination.limit}
                  totalItems={paged.pagination.total}
                  totalPages={paged.pagination.totalPages}
                  itemLabel="pengajuan"
                  className="px-4 pb-4"
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                />
              </div>
            );
          })()}
        </CardContent>
      </Card>
    </div>
  );
}
