"use client";

import { useEffect, useState } from "react";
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
  Gift,
  ArrowLeftRight,
  Wallet,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { TablePagination } from "@/components/shared/table-pagination";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { paginateItems } from "@/lib/pagination";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { statusColorClasses } from "@/lib/status-colors";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/shared/stat-card";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";

interface LeadItem {
  id: string;
  leadName: string;
  businessName: string;
  phone: string;
  status: string;
  subscriptionAmount: number;
  commissionEarned: number;
  commissionPaid?: number;
  createdAt: string;
}

interface PayoutItem {
  id: string;
  amount: number;
  status: string;
  period: string | null;
  paidAt: string | null;
  notes: string | null;
}

interface PartnerItem {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  referralCode: string;
  commissionRate: number;
  status: "ACTIVE" | "SUSPENDED";
  notes: string | null;
  createdAt: string;
  leads: LeadItem[];
  payouts: PayoutItem[];
}

export default function ReferralsAdminPage() {
  const confirm = useConfirm();
  const [partners, setPartners] = useState<PartnerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [processingPayouts, setProcessingPayouts] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchPartners = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const json = await apiFetch<{ data: any[] }>("/api/referrals");
      setPartners(json.data || []);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal terhubung ke server";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPartners();
  }, []);

  const handleToggleStatus = async (partner: PartnerItem) => {
    const newStatus = partner.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      setUpdatingId(partner.id);
      await apiFetch(`/api/referrals/${partner.id}`, {
        method: "PATCH",
        body: { status: newStatus },
      });
      toast.success(`Status mitra berhasil diubah menjadi ${newStatus}`);
      setPartners((prev) =>
        prev.map((p) => (p.id === partner.id ? { ...p, status: newStatus } : p))
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Terjadi gangguan jaringan");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleProcessPayouts = async () => {
    const ok = await confirm(
      "Jalankan proses batch pencairan komisi bulanan untuk seluruh mitra dengan saldo belum dibayar?",
      {
        title: "Proses Komisi Bulanan?",
        confirmLabel: "Ya, proses sekarang",
      }
    );
    if (!ok) return;
    try {
      setProcessingPayouts(true);
      const json = await apiFetch<{ message?: string }>("/api/referrals/payouts", {
        method: "POST",
      });
      toast.success(json.message || "Komisi bulanan berhasil diproses");
      fetchPartners();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Terjadi gangguan jaringan");
    } finally {
      setProcessingPayouts(false);
    }
  };

  const getWaLink = (partner: PartnerItem) => {
    let cleanPhone = partner.phone.replace(/[^0-9]/g, "");
    if (cleanPhone.startsWith("0")) {
      cleanPhone = "62" + cleanPhone.substring(1);
    }
    const message = `Halo Kak ${partner.fullName}, terima kasih atas kontribusi Anda sebagai Mitra KADAI (Kode: *${partner.referralCode}*). Ada pembaruan komisi dan prospek baru yang terhubung ke akun referral Anda.`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  };

  const totalLeads = partners.reduce((acc, p) => acc + (p.leads?.length || 0), 0);

  const formatIdr = (value: number) => `Rp ${(value || 0).toLocaleString("id-ID")}`;

  const outstandingCommission = (partner: PartnerItem) =>
    (partner.leads || []).reduce(
      (acc, lead) => acc + (Number(lead.commissionEarned) || 0) - (Number(lead.commissionPaid) || 0),
      0
    );

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Operator Platform"
        title="Mitra Referral & Afiliasi Marketing"
        description="Daftar partner pemasaran, kode referral aktif, dan pelacakan komisi bagi hasil."
        icon={Gift}
      >
        <Button
          variant="outline"
          size="sm"
          onClick={handleProcessPayouts}
          disabled={loading || processingPayouts}
          className="rounded-xl font-bold text-xs flex items-center gap-1.5"
        >
          <Wallet className={`size-3.5 ${processingPayouts ? "animate-pulse" : ""}`} />
          <span>{processingPayouts ? "Memproses..." : "Proses Komisi Bulanan"}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchPartners}
          disabled={loading}
          className="rounded-xl font-bold text-xs flex items-center gap-1.5"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Segarkan Data</span>
        </Button>
      </PageHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Mitra Terdaftar"
          value={`${partners.length} Mitra`}
          icon={Users}
          badge="Aktif"
          badgeVariant="default"
        />

        <StatCard
          title="Total Prospek Klien"
          value={`${totalLeads} Bisnis`}
          icon={TrendingUp}
          badge="Pipeline"
          badgeVariant="success"
        />

        <StatCard
          title="Standar Komisi Berulang"
          value="20.0% / Bulan"
          icon={Wallet}
          badge="Mitra Resmi"
          badgeVariant="neutral"
        />
      </div>

      {/* Table */}
      <Card className="rounded-2xl bg-card border-border shadow-xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-border space-y-3">
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              Daftar Mitra Referral Resmi
            </CardTitle>
            <CardDescription className="text-xs">
              Pantau kode promosi, rekening pencairan komisi, dan hubungi mitra via WhatsApp.
            </CardDescription>
          </div>
          <TableToolbar
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            searchPlaceholder="Cari nama mitra, kode referral, telepon..."
            activeFilterCount={statusFilter !== "ALL" ? 1 : 0}
            onResetFilters={() => {
              setSearch("");
              setStatusFilter("ALL");
              setPage(1);
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {(["ALL", "ACTIVE", "SUSPENDED"] as const).map((st) => (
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
                  {st === "ALL" ? "Semua" : st === "ACTIVE" ? "Aktif" : "Ditangguhkan"}
                </Button>
              ))}
            </div>
          </TableToolbar>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-12 text-xs text-muted-foreground">
              Memuat data mitra referral...
            </div>
          ) : loadError ? (
            <div className="p-4">
              <ErrorState message={loadError} onRetry={fetchPartners} />
            </div>
          ) : (() => {
            const q = search.trim().toLowerCase();
            const filteredPartners = partners.filter((p) => {
              if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
              if (!q) return true;
              return (
                p.fullName.toLowerCase().includes(q) ||
                p.referralCode.toLowerCase().includes(q) ||
                p.phone.toLowerCase().includes(q)
              );
            });
            const paged = paginateItems(filteredPartners, page, pageSize);

            if (filteredPartners.length === 0) {
              return (
                <EmptyState
                  icon={Gift}
                  title={q || statusFilter !== "ALL" ? "Tidak ada mitra yang cocok" : "Belum ada mitra referral terdaftar"}
                  description={q || statusFilter !== "ALL" ? "Ubah kata kunci atau reset filter." : "Mitra afiliasi yang mendaftar akan tampil di daftar ini."}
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
                        <th className="py-3 px-4 font-bold">Waktu Daftar</th>
                        <th className="py-3 px-4 font-bold">Nama Mitra</th>
                        <th className="py-3 px-4 font-bold">Kode Referral</th>
                        <th className="py-3 px-4 font-bold">Rekening Bank</th>
                        <th className="py-3 px-4 font-bold">Prospek Klien</th>
                        <th className="py-3 px-4 font-bold">Status</th>
                        <th className="py-3 px-4 font-bold text-right">Tindakan Super Admin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-foreground">
                      {paged.data.map((partner) => (
                    <tr key={partner.id} className="hover:bg-muted/40 transition-colors">
                      <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                        {new Date(partner.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3.5 px-4 font-medium">
                        <div className="font-bold text-foreground">{partner.fullName}</div>
                        <div className="text-[11px] text-muted-foreground">{partner.phone}</div>
                        <div className="text-[10px] text-muted-foreground">{partner.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-primary bg-orange-50 dark:bg-orange-950/40 px-2.5 py-1 rounded-md border border-orange-200 dark:border-orange-800 whitespace-nowrap inline-block">
                          {partner.referralCode}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">
                          {partner.bankName || "—"}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {partner.bankAccountNumber || "—"}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          a.n. {partner.bankAccountName || "—"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`font-bold px-2 py-0.5 rounded-full ${statusColorClasses("slateChip")}`}>
                          {partner.leads?.length || 0} Klien
                        </span>
                        <div className="mt-1.5 space-y-0.5">
                          {outstandingCommission(partner) > 0 && (
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold border px-2 py-0.5 rounded-full ${statusColorClasses("warning")}`}>
                              <Wallet className="size-2.5" />
                              Komisi terhutang: {formatIdr(outstandingCommission(partner))}
                            </span>
                          )}
                          {partner.payouts?.some((p) => p.status === "PAID") && (
                            <span className="block text-[10px] font-semibold text-emerald-700">
                              ✓ {partner.payouts.filter((p) => p.status === "PAID").length} payout dibayar
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {partner.status === "ACTIVE" ? (
                          <Badge className={`${statusColorClasses("successSoft")} text-[10px]`}>
                            Aktif
                          </Badge>
                        ) : (
                          <Badge className={`${statusColorClasses("slate")} text-[10px]`}>
                            Ditangguhkan
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingId === partner.id}
                          onClick={() => handleToggleStatus(partner)}
                          className="min-h-9 text-xs px-3 rounded-lg"
                        >
                          {partner.status === "ACTIVE" ? "Tangguhkan" : "Aktifkan"}
                        </Button>

                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="min-h-9 text-xs px-3 rounded-lg border-[#25D366] text-[#25D366] hover:bg-emerald-50 font-bold"
                        >
                          <a
                            href={getWaLink(partner)}
                            target="_blank"
                            rel="noopener noreferrer"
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
                  itemLabel="mitra"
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
