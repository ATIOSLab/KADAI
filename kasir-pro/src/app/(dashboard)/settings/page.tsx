"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { SearchableSelect } from "@/components/shared/searchable-select";
import { TablePagination } from "@/components/shared/table-pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { statusColorClasses } from "@/lib/status-colors";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogBody,
} from "@/components/ui/dialog";
import {
  Settings,
  Store,
  Users,
  Plus,
  Loader2,
  Edit,
  Save,
  X,
  Sliders,
  Lock,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { paginateItems } from "@/lib/pagination";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { useSessionUser } from "@/hooks/use-session-user";
import {
  CAPABILITY_DEFINITIONS,
  applyCapabilityToggleWithDependencies,
  getCapabilityLabel,
  getCapabilityPrerequisites,
  isCapabilityLockedByPlan,
  type CapabilityKey,
  type CapabilityMap,
} from "@/lib/capabilities";
import type { PlanLimits } from "@/lib/plan-limits";
import type { TenantOperationalSafetySnapshot } from "@/lib/tenant-capabilities";

interface StoreData {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  taxStatus: "NON_PKP" | "PKP";
  legalEntityType: string;
  legalName: string | null;
  nib: string | null;
  npwp: string | null;
  ownerNik: string | null;
  taxType: string;
  taxRate: number;
  taxInclusive: boolean;
    serviceChargeRate: number;
    maxCashierDiscountPercent: number;
  enableRounding: boolean;
  costingMethod: "FIFO" | "FEFO" | "AVERAGE";
  capabilities?: CapabilityMap;
  planLimits?: PlanLimits | null;
  operationalSafety?: TenantOperationalSafetySnapshot | null;
}

interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  outletId?: string | null;
  outlet?: { id: string; name: string; code: string } | null;
  lastLoginAt: string | null;
  createdAt: string;
}

interface OutletOption {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

const STORE_TAX_DEFAULT_RATE: Record<string, number> = {
  PB1_10: 10,
  PPN_11: 11,
  PPN_12: 12,
  NONE: 0,
};

export default function SettingsPage() {
  const confirm = useConfirm();
  const { refreshSession } = useSessionUser();
  // Store state
  const [loadingStore, setLoadingStore] = useState(true);
  const [savingStore, setSavingStore] = useState(false);
  const [capabilities, setCapabilities] = useState<CapabilityMap | null>(null);
  const [planLimits, setPlanLimits] = useState<PlanLimits | null>(null);
  const [operationalSafety, setOperationalSafety] =
    useState<TenantOperationalSafetySnapshot | null>(null);
  const [savingCapabilities, setSavingCapabilities] = useState(false);
  const [storeForm, setStoreForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    taxStatus: "NON_PKP" as "NON_PKP" | "PKP",
    legalEntityType: "PERORANGAN",
    legalName: "",
    nib: "",
    npwp: "",
    ownerNik: "",
    taxType: "NONE",
    taxRate: 0,
    taxInclusive: false,
        serviceChargeRate: 0,
        maxCashierDiscountPercent: 10,
        enableRounding: true,
    costingMethod: "FIFO" as "FIFO" | "FEFO" | "AVERAGE",
  });

  // Users state
  const [users, setUsers] = useState<UserData[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(10);

  // User dialog state
  const [userDialog, setUserDialog] = useState<{
    open: boolean;
    mode: "add" | "edit";
    userId?: string;
  }>({ open: false, mode: "add" });
  const [userForm, setUserForm] = useState<{
    name: string;
    email: string;
    password: string;
    role: string;
    outletId: string;
    supervisorPin: string;
  }>({
    name: "",
    email: "",
    password: "",
    role: "CASHIER",
    outletId: "",
    supervisorPin: "",
  });
  const [savingUser, setSavingUser] = useState(false);

  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  // ── Fetch Store ──
  const fetchStore = useCallback(async () => {
    setLoadingStore(true);
    try {
      const res = await apiFetch<{ data: StoreData }>("/api/settings/store");
      setStoreForm({
        name: res.data.name || "",
        address: res.data.address || "",
        phone: res.data.phone || "",
        email: res.data.email || "",
        taxStatus: (res.data.taxStatus as "NON_PKP" | "PKP") || "NON_PKP",
        legalEntityType: res.data.legalEntityType || "PERORANGAN",
        legalName: res.data.legalName || "",
        nib: res.data.nib || "",
        npwp: res.data.npwp || "",
        ownerNik: res.data.ownerNik || "",
        taxType: res.data.taxType || "NONE",
        taxRate: res.data.taxRate ?? 0,
        taxInclusive: Boolean(res.data.taxInclusive),
        serviceChargeRate: res.data.serviceChargeRate ?? 0,
                maxCashierDiscountPercent: Number(res.data.maxCashierDiscountPercent ?? 10),
                enableRounding: Boolean(res.data.enableRounding),
        costingMethod: (res.data.costingMethod as any) || "FIFO",
      });
      if (res.data.capabilities) {
        setCapabilities(res.data.capabilities);
      }
      setPlanLimits(res.data.planLimits ?? null);
      setOperationalSafety(res.data.operationalSafety ?? null);
    } catch {
      toast.error("Gagal memuat konfigurasi toko");
    } finally {
      setLoadingStore(false);
    }
  }, []);

  // ── Fetch Users ──
  const fetchUsers = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoadingUsers(true);
    }
    try {
      const res = await apiFetch<{ data: UserData[] }>("/api/users");
      setUsers(res.data);
    } catch {
      toast.error("Gagal memuat data pengguna");
    } finally {
      if (!options?.silent) {
        setLoadingUsers(false);
      }
    }
  }, []);

  const fetchOutlets = useCallback(async () => {
    try {
      const res = await apiFetch<{ data: OutletOption[] }>("/api/outlets");
      setOutlets((res.data || []).filter((o) => o.isActive));
    } catch {
      // Optional outlet selector fallback
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchStore();
      void fetchUsers();
      void fetchOutlets();
    });
  }, [fetchStore, fetchUsers, fetchOutlets]);

  // ── Save Store ──
  const handleSaveStore = async () => {
    setSavingStore(true);
    try {
      await apiFetch("/api/settings/store", {
        method: "PUT",
        body: {
          name: storeForm.name,
          address: storeForm.address || null,
          phone: storeForm.phone || null,
          email: storeForm.email || null,
          taxStatus: storeForm.taxStatus,
          legalEntityType: storeForm.legalEntityType,
          legalName: storeForm.legalName || null,
          nib: storeForm.nib || null,
          npwp: storeForm.npwp || null,
          ownerNik: storeForm.ownerNik || null,
          taxType: storeForm.taxType,
          taxRate: storeForm.taxRate,
          taxInclusive: storeForm.taxInclusive,
          serviceChargeRate: storeForm.serviceChargeRate,
                    maxCashierDiscountPercent: storeForm.maxCashierDiscountPercent,
                    enableRounding: storeForm.enableRounding,
          costingMethod: storeForm.costingMethod,
        },
      });
      toast.success("Konfigurasi toko berhasil disimpan dan langsung diterapkan!");
      await Promise.all([refreshSession({ broadcast: true }), fetchStore()]);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan konfigurasi";
      toast.error(message);
    } finally {
      setSavingStore(false);
    }
  };

  // ── Save Modular Capabilities ──
  const handleToggleCapability = async (key: CapabilityKey, nextVal: boolean) => {
    if (!capabilities) return;
    const { next, autoEnabled, autoDisabled } = applyCapabilityToggleWithDependencies(
      capabilities,
      key,
      nextVal
    );

    if (autoEnabled.length > 0) {
      const lockedAuto = autoEnabled.find((depKey) =>
        isCapabilityLockedByPlan(
          depKey,
          planLimits,
          operationalSafety?.activeOutletsCount ?? 0
        )
      );
      if (lockedAuto) {
        toast.error(
          `Fitur "${getCapabilityLabel(key)}" membutuhkan "${getCapabilityLabel(lockedAuto)}" yang belum termasuk dalam paket langganan Anda.`
        );
        return;
      }
      const ok = await confirm(
        `Mengaktifkan "${getCapabilityLabel(key)}" membutuhkan prasyarat berikut agar tetap aktif: ${autoEnabled
          .map(getCapabilityLabel)
          .join(", ")}. Aktifkan bersama-sama sekarang?`,
        {
          title: "Konfirmasi Prasyarat Fitur",
          confirmLabel: "Aktifkan Bersama",
          cancelLabel: "Batal",
        }
      );
      if (!ok) return;
    }

    if (autoDisabled.length > 0) {
      const ok = await confirm(
        `Menonaktifkan "${getCapabilityLabel(key)}" juga akan menonaktifkan fitur turunannya: ${autoDisabled
          .map(getCapabilityLabel)
          .join(", ")}. Seluruh data historis tetap disimpan aman. Lanjutkan?`,
        {
          title: "Konfirmasi Penonaktifan Fitur Terkait",
          confirmLabel: "Ya, Nonaktifkan",
          cancelLabel: "Batal",
          variant: "danger",
        }
      );
      if (!ok) return;
    }

    setCapabilities(next);
  };

  const handleSaveCapabilities = async () => {
    if (!capabilities) return;
    setSavingCapabilities(true);
    try {
      const res = await apiFetch<{
        data?: {
          capabilities?: CapabilityMap;
          planLimits?: PlanLimits | null;
          operationalSafety?: TenantOperationalSafetySnapshot | null;
        };
        warnings?: string[];
      }>("/api/settings/store", {
        method: "PUT",
        body: { featureConfig: capabilities },
      });
      if (res.data?.capabilities) {
        setCapabilities(res.data.capabilities);
      }
      if (res.data?.planLimits !== undefined) {
        setPlanLimits(res.data.planLimits ?? null);
      }
      if (res.data?.operationalSafety !== undefined) {
        setOperationalSafety(res.data.operationalSafety ?? null);
      }
      await refreshSession({ broadcast: true });
      toast.success("Pengaturan fitur usaha berhasil disimpan dan langsung diterapkan.");
      if (Array.isArray(res.warnings) && res.warnings.length > 0) {
        toast.info(res.warnings.join(" "));
      }
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan fitur usaha";
      toast.error(message);
      await fetchStore();
    } finally {
      setSavingCapabilities(false);
    }
  };

  // ── Open Add User Dialog ──
  const openAddUser = () => {
    setUserForm({
      name: "",
      email: "",
      password: "",
      role: "CASHIER",
      outletId: "",
      supervisorPin: "",
    });
    setUserDialog({ open: true, mode: "add" });
  };

  // ── Open Edit User Dialog ──
  const openEditUser = (user: UserData) => {
    setUserForm({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      outletId: user.outletId || user.outlet?.id || "",
      supervisorPin: "",
    });
    setUserDialog({ open: true, mode: "edit", userId: user.id });
  };

  // ── Save User (Create / Update) ──
  const handleSaveUser = async () => {
    if (!userForm.name.trim() || !userForm.email.trim()) {
      toast.error("Nama dan email wajib diisi");
      return;
    }
    if (userDialog.mode === "add" && !userForm.password) {
      toast.error("Password wajib diisi untuk user baru");
      return;
    }

    setSavingUser(true);
    try {
      if (userDialog.mode === "add") {
        await apiFetch("/api/users", {
          method: "POST",
          body: {
            ...userForm,
            outletId: userForm.outletId || null,
            supervisorPin: userForm.supervisorPin || undefined,
          },
        });
        toast.success("Pengguna berhasil ditambahkan!");
      } else {
        const payload: Record<string, unknown> = {
          name: userForm.name,
          email: userForm.email,
          role: userForm.role,
          outletId: userForm.outletId || null,
        };
        if (userForm.password) payload.password = userForm.password;
        if (userForm.supervisorPin) payload.supervisorPin = userForm.supervisorPin;

        await apiFetch(`/api/users/${userDialog.userId}`, {
          method: "PUT",
          body: payload,
        });
        toast.success("Pengguna berhasil diperbarui!");
      }
      setUserDialog({ open: false, mode: "add" });
      fetchUsers();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan pengguna";
      toast.error(message);
    } finally {
      setSavingUser(false);
    }
  };

  // ── Delete/Deactivate User ──
  const handleToggleUserStatus = async (user: UserData) => {
    setTogglingUserId(user.id);
    const nextIsActive = !user.isActive;

    setUsers((currentUsers) =>
      currentUsers.map((currentUser) =>
        currentUser.id === user.id
          ? { ...currentUser, isActive: nextIsActive }
          : currentUser
      )
    );

    try {
      await apiFetch(`/api/users/${user.id}`, {
        method: "PUT",
        body: {
          isActive: nextIsActive,
        },
      });
      toast.success(
        `Pengguna "${user.name}" berhasil ${
          user.isActive ? "dinonaktifkan" : "diaktifkan kembali"
        }`
      );
    } catch (err) {
      setUsers((currentUsers) =>
        currentUsers.map((currentUser) =>
          currentUser.id === user.id
            ? { ...currentUser, isActive: user.isActive }
            : currentUser
        )
      );
      const message =
        err instanceof ApiError
          ? err.message
          : `Gagal ${user.isActive ? "menonaktifkan" : "mengaktifkan"} pengguna`;
      toast.error(message);
    } finally {
      setTogglingUserId(null);
    }
  };

  const roleLabels: Record<string, string> = {
    ADMIN: "Pemilik Toko (Admin)",
    MANAGER: "Manager Cabang",
    CASHIER: "Kasir POS",
    KITCHEN: "Dapur & Bar (KDS)",
    INVENTORY: "Staf Gudang & Stok",
    ACCOUNTANT: "Akuntan SAK EMKM",
  };

  const paginatedUsers = paginateItems(users, userPage, userPageSize);

  useEffect(() => {
    setUserPage((current) =>
      Math.min(current, paginatedUsers.pagination.totalPages)
    );
  }, [paginatedUsers.pagination.totalPages]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Sistem & Multi-Cabang"
        title="Pengaturan"
        description="Kelola konfigurasi toko dan pengguna"
        icon={Settings}
      />

      {/* ═══ Store Settings ═══ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="w-5 h-5" /> Informasi Toko
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingStore ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-32" />
            </div>
          ) : (
            <>
              {/* Profil Legalitas & Status Pajak RI */}
              <div className="p-4 rounded-xl border border-primary/20 bg-orange-50/40 dark:bg-orange-950/25 space-y-3.5 mb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-2">
                      <Store className="size-4 text-primary" />
                      Status Pajak & Legalitas Badan Usaha RI
                    </h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Sesuai regulasi perpajakan & perizinan berusaha OSS Republik Indonesia.
                    </p>
                  </div>
                  <Badge variant="outline" className={`${statusColorClasses(storeForm.taxStatus === "NON_PKP" ? "success" : "caution")} text-[10px] font-bold`}>
                    {storeForm.taxStatus === "NON_PKP" ? "Badan Usaha Non-PKP" : "Pengusaha Kena Pajak (PKP)"}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="store-tax-status" className="text-xs font-bold">Status Pajak Usaha</Label>
                    <select
                      id="store-tax-status"
                      value={storeForm.taxStatus}
                      onChange={(e: any) => {
                        const val = e.target.value as "NON_PKP" | "PKP";
                        setStoreForm((prev) => ({
                          ...prev,
                          taxStatus: val,
                          ...(val === "NON_PKP" && (prev.taxType === "PPN_11" || prev.taxType === "PPN_12") ? { taxType: "NONE", taxRate: 0 } : {}),
                        }));
                      }}
                      className="w-full h-10 px-3 rounded-lg neo-border bg-card text-xs font-bold"
                    >
                      <option value="NON_PKP">Non-PKP (Bebas PPN / Usaha Mikro & Kecil)</option>
                      <option value="PKP">PKP (Pengusaha Kena Pajak - Wajib Pungut PPN)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="store-legal-entity" className="text-xs font-bold">Bentuk Badan Usaha</Label>
                    <select
                      id="store-legal-entity"
                      value={storeForm.legalEntityType}
                      onChange={(e: any) =>
                        setStoreForm({ ...storeForm, legalEntityType: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg neo-border bg-card text-xs font-bold"
                    >
                      <option value="PERORANGAN">Usaha Perorangan (Warung / Toko Kelontong)</option>
                      <option value="PT_PERORANGAN">PT Perorangan (UMK Sesuai PP 8/2021)</option>
                      <option value="CV">CV (Persekutuan Komanditer)</option>
                      <option value="PT">PT (Perseroan Terbatas)</option>
                      <option value="UD">UD (Usaha Dagang)</option>
                      <option value="KOPERASI">Koperasi Indonesia</option>
                      <option value="FIRMA">Firma</option>
                      <option value="YAYASAN">Yayasan / Lembaga</option>
                      <option value="LAINNYA">Bentuk Lainnya / Informal</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="store-legal-name" className="text-xs font-bold">Nama Resmi Badan Usaha</Label>
                    <Input
                      id="store-legal-name"
                      placeholder="Contoh: PT Kopi Indonesia Makmur"
                      value={storeForm.legalName}
                      onChange={(e) =>
                        setStoreForm({ ...storeForm, legalName: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="store-nib" className="text-xs font-bold">NIB OSS-RBA (13 Digit)</Label>
                    <Input
                      id="store-nib"
                      placeholder="Contoh: 0123456789123"
                      value={storeForm.nib}
                      onChange={(e) =>
                        setStoreForm({ ...storeForm, nib: e.target.value })
                      }
                      className="text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="store-npwp-nik" className="text-xs font-bold">
                      {storeForm.legalEntityType === "PERORANGAN" ? "NIK KTP Pemilik (16 Digit)" : "NPWP Badan Usaha (15/16 Digit)"}
                    </Label>
                    <Input
                      id="store-npwp-nik"
                      placeholder={storeForm.legalEntityType === "PERORANGAN" ? "NIK KTP Pemilik Usaha" : "NPWP Terdaftar"}
                      value={storeForm.legalEntityType === "PERORANGAN" ? storeForm.ownerNik : storeForm.npwp}
                      onChange={(e) => {
                        if (storeForm.legalEntityType === "PERORANGAN") {
                          setStoreForm({ ...storeForm, ownerNik: e.target.value });
                        } else {
                          setStoreForm({ ...storeForm, npwp: e.target.value });
                        }
                      }}
                      className="text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="store-name">Nama Toko</Label>
                  <Input
                    id="store-name"
                    value={storeForm.name}
                    onChange={(e) =>
                      setStoreForm({ ...storeForm, name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-phone">Telepon</Label>
                  <Input
                    id="store-phone"
                    value={storeForm.phone}
                    onChange={(e) =>
                      setStoreForm({ ...storeForm, phone: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="store-address">Alamat</Label>
                <Input
                  id="store-address"
                  value={storeForm.address}
                  onChange={(e) =>
                    setStoreForm({ ...storeForm, address: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="store-tax-type">Tipe Pajak Usaha</Label>
                  <select
                    id="store-tax-type"
                    value={storeForm.taxType}
                    onChange={(e: any) => {
                      const nextType = e.target.value as string;
                      setStoreForm({
                        ...storeForm,
                        taxType: nextType,
                        taxRate: STORE_TAX_DEFAULT_RATE[nextType] ?? storeForm.taxRate,
                      });
                    }}
                    className="w-full h-10 px-3 rounded-lg neo-border bg-card text-xs font-bold"
                  >
                    <option value="NONE">Nonaktif — Tanpa Pungutan Pajak Transaksi (0%)</option>
                    <option value="PB1_10">PBJT Makanan & Minuman — UU HKPD 1/2022 (maks. 10%)</option>
                    <option value="PPN_11" disabled={storeForm.taxStatus === "NON_PKP"}>
                      PPN Non-Mewah — Tarif Efektif 11% (PMK 131/2024: 12% × DPP 11/12){storeForm.taxStatus === "NON_PKP" ? " (Khusus PKP)" : ""}
                    </option>
                    <option value="PPN_12" disabled={storeForm.taxStatus === "NON_PKP"}>
                      PPN Barang Mewah 12% Penuh (PMK 131/2024){storeForm.taxStatus === "NON_PKP" ? " (Khusus PKP)" : ""}
                    </option>
                    <option value="CUSTOM">Tarif Pajak Kustom</option>
                  </select>
                  <p className="text-[11px] text-muted-foreground">
                    Menonaktifkan pajak adalah pengaturan operasional kasir, bukan pembebasan kewajiban hukum.
                    Makanan/minuman restoran merupakan objek PBJT daerah (bukan PPN).
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-costing-method">Metode Alokasi Stok & Penilaian HPP</Label>
                  <select
                    id="store-costing-method"
                    value={storeForm.costingMethod}
                    onChange={(e: any) =>
                      setStoreForm({ ...storeForm, costingMethod: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg neo-border bg-card text-xs font-bold"
                  >
                    <option value="FIFO">FIFO (Masuk Pertama, Keluar Pertama) — Standar Ritel</option>
                    <option value="FEFO">FEFO (Kedaluwarsa Terdekat Keluar Duluan) — Apotek & Bahan Pangan</option>
                    <option value="AVERAGE">Rata-rata Tertimbang (Weighted Average) — HPP Rata-rata</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="store-tax-rate">Tarif Pajak Efektif (%)</Label>
                  <Input
                    id="store-tax-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={storeForm.taxRate}
                    onChange={(e: any) =>
                      setStoreForm({
                        ...storeForm,
                        taxRate: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="store-service-rate">Biaya Layanan / Service Charge (%)</Label>
                  <Input
                    id="store-service-rate"
                    type="number"
                    min="0"
                    max="20"
                    step="0.5"
                    value={storeForm.serviceChargeRate}
                    onChange={(e: any) =>
                      setStoreForm({
                        ...storeForm,
                        serviceChargeRate: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-discount-cap">Batas Diskon Kasir (%)</Label>
                  <Input
                    id="store-discount-cap"
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={storeForm.maxCashierDiscountPercent}
                    onChange={(e: any) =>
                      setStoreForm({
                        ...storeForm,
                        maxCashierDiscountPercent: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Diskon manual di atas angka ini memerlukan PIN Supervisor. Manager & Admin
                    tidak dibatasi.
                  </p>
                </div>
                <div className="flex flex-col justify-center space-y-2 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={storeForm.enableRounding}
                      onChange={(e: any) =>
                        setStoreForm({
                          ...storeForm,
                          enableRounding: e.target.checked,
                        })
                      }
                      className="size-4 rounded"
                    />
                    Pembulatan Kasir Otomatis (ke Rp 100 terdekat)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={storeForm.taxInclusive}
                      onChange={(e: any) =>
                        setStoreForm({
                          ...storeForm,
                          taxInclusive: e.target.checked,
                        })
                      }
                      className="size-4 rounded"
                    />
                    Harga Jual Sudah Termasuk Pajak (Tax-Inclusive)
                  </label>
                </div>
              </div>

              {/* Simulasi Pratinjau Perhitungan Transaksi */}
              {(() => {
                const taxCapEnabled = capabilities?.transactionTax !== false;
                const sampleSubtotal = 100_000;
                const srvRate = Number(storeForm.serviceChargeRate) || 0;
                const txRate = storeForm.taxType === "NONE" ? 0 : Number(storeForm.taxRate) || 0;
                const srv = Math.round((sampleSubtotal * srvRate) / 100);
                const dpp = sampleSubtotal + srv;
                const tax =
                  txRate > 0
                    ? Math.round(
                        storeForm.taxInclusive
                          ? (dpp * txRate) / (100 + txRate)
                          : (dpp * txRate) / 100
                      )
                    : 0;
                const preRound = storeForm.taxInclusive ? dpp : dpp + tax;
                const total = storeForm.enableRounding
                  ? Math.round(preRound / 100) * 100
                  : preRound;
                const rounding = total - preRound;
                return (
                  <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2 text-xs">
                    {!taxCapEnabled && (
                      <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
                        Modul &ldquo;Pajak Transaksi &amp; Biaya Layanan&rdquo; sedang nonaktif di
                        Konfigurasi Modular, sehingga kasir tidak memungut pajak (0%) hingga modul
                        diaktifkan kembali atau Anda menekan Simpan Perubahan pada konfigurasi pajak.
                      </p>
                    )}
                    <p className="font-bold text-foreground">
                      Simulasi Struk Kasir (Contoh Belanja Rp 100.000)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 tabular-nums">
                      <div>
                        <span className="text-muted-foreground block">Subtotal</span>
                        <span className="font-semibold">Rp {sampleSubtotal.toLocaleString("id-ID")}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Biaya Layanan ({srvRate}%)</span>
                        <span className="font-semibold">Rp {srv.toLocaleString("id-ID")}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">
                          Pajak ({txRate}%{storeForm.taxInclusive ? " inklusif" : ""})
                        </span>
                        <span className="font-semibold">Rp {tax.toLocaleString("id-ID")}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Pembulatan</span>
                        <span className="font-semibold">Rp {rounding.toLocaleString("id-ID")}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Total Tagihan</span>
                        <span className="font-bold text-primary">Rp {total.toLocaleString("id-ID")}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <Button onClick={handleSaveStore} disabled={savingStore}>
                {savingStore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-1" />{" "}
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-1" /> Simpan Perubahan
                  </>
                )}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* ═══ Modular Business Capabilities ═══ */}
      {capabilities && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sliders className="w-5 h-5" /> Fitur &amp; Modul Usaha (Konfigurasi Modular)
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Aktifkan hanya fitur yang dibutuhkan usaha Anda agar tampilan kasir &amp; navigasi tetap sederhana.
              Menonaktifkan fitur tidak menghapus data historis.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {CAPABILITY_DEFINITIONS.filter((c) => c.configurableByOwner).map((cap) => {
                const lockedByPlan = isCapabilityLockedByPlan(
                  cap.key,
                  planLimits,
                  operationalSafety?.activeOutletsCount ?? 0
                );
                const prereqs = getCapabilityPrerequisites(cap.key);
                const blockerHint =
                  cap.key === "cashierShift" && (operationalSafety?.openShiftsCount ?? 0) > 0
                    ? `${operationalSafety!.openShiftsCount} shift kasir masih OPEN`
                    : cap.key === "kitchenDisplay" &&
                        (operationalSafety?.activeKitchenOrdersCount ?? 0) > 0
                      ? `${operationalSafety!.activeKitchenOrdersCount} antrean dapur aktif`
                      : cap.key === "stockTransfer" &&
                          (operationalSafety?.pendingTransfersCount ?? 0) > 0
                        ? `${operationalSafety!.pendingTransfersCount} transfer stok berjalan`
                        : null;
                const enabled = capabilities[cap.key];
                return (
                  <label
                    key={cap.key}
                    className={`flex items-start gap-3 rounded-xl border border-border p-3.5 transition-colors ${
                      lockedByPlan
                        ? "bg-muted/40 opacity-70 cursor-not-allowed"
                        : "bg-card hover:bg-muted/30 cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={enabled}
                      disabled={lockedByPlan || savingCapabilities}
                      onChange={(e) => {
                        void handleToggleCapability(cap.key, e.target.checked);
                      }}
                      className="mt-0.5 size-4 rounded border-border accent-primary"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-foreground">{cap.label}</span>
                        {lockedByPlan && (
                          <Badge variant="muted" className="text-[10px] gap-1">
                            <Lock className="size-2.5" /> Perlu Upgrade Paket
                          </Badge>
                        )}
                        {prereqs.length > 0 && (
                          <Badge variant="muted" className="text-[10px]">
                            Prasyarat: {prereqs.map(getCapabilityLabel).join(" & ")}
                          </Badge>
                        )}
                        {blockerHint && (
                          <Badge variant="warning" className="text-[10px]">
                            Aktif: {blockerHint}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        {cap.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
            <Button onClick={handleSaveCapabilities} disabled={savingCapabilities}>
              {savingCapabilities ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1" /> Menyimpan Fitur...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-1" /> Simpan Pengaturan Fitur
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ═══ User Management ═══ */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" /> Manajemen Pengguna
            </CardTitle>
            <Button size="sm" onClick={openAddUser}>
              <Plus className="w-4 h-4 mr-1" /> Tambah
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="neo-table overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left p-3">Nama</th>
                  <th className="text-left p-3">Email</th>
                  <th className="text-left p-3">Cabang</th>
                  <th className="text-center p-3">Peran (Role)</th>
                  <th className="text-center p-3">Status</th>
                  <th className="text-center p-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loadingUsers ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={`skel-${i}`}>
                      <td className="p-3">
                        <Skeleton className="h-4 w-24" />
                      </td>
                      <td className="p-3">
                        <Skeleton className="h-4 w-36" />
                      </td>
                      <td className="p-3">
                        <Skeleton className="h-4 w-24" />
                      </td>
                      <td className="p-3 text-center">
                        <Skeleton className="h-5 w-16 mx-auto rounded-md" />
                      </td>
                      <td className="p-3 text-center">
                        <Skeleton className="h-5 w-12 mx-auto rounded-md" />
                      </td>
                      <td className="p-3 text-center">
                        <Skeleton className="h-8 w-16 mx-auto" />
                      </td>
                    </tr>
                  ))
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-text-muted">
                      Belum ada pengguna
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.data.map((user) => (
                    <tr
                      key={user.id}
                      className="hover:bg-bg-main/50 transition-colors"
                    >
                      <td className="p-3 font-bold">{user.name}</td>
                      <td className="p-3">{user.email}</td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {user.outlet?.name ||
                          outlets.find((o) => o.id === user.outletId)?.name ||
                          "Semua Cabang / Pusat"}
                      </td>
                      <td className="p-3 text-center">
                        <Badge
                          variant={
                            user.role === "ADMIN" ? "default" : "secondary"
                          }
                        >
                          {roleLabels[user.role] || user.role}
                        </Badge>
                      </td>
                      <td className="p-3 text-center">
                        <Badge
                          variant={user.isActive ? "success" : "danger"}
                        >
                          {user.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Ubah pengguna ${user.name}`}
                            title={`Ubah ${user.name}`}
                            className="h-9 w-9"
                            onClick={() => openEditUser(user)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={user.isActive}
                            aria-label={`${
                              user.isActive ? "Nonaktifkan" : "Aktifkan"
                            } pengguna ${user.name}`}
                            onClick={() => handleToggleUserStatus(user)}
                            disabled={togglingUserId === user.id}
                            className={`relative inline-flex h-9 w-16 items-center rounded-full border border-slate-300 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                              user.isActive
                                ? "bg-accent-success"
                                : "bg-accent-danger"
                            } ${
                              togglingUserId === user.id
                                ? "cursor-not-allowed opacity-70"
                                : "cursor-pointer"
                            }`}
                          >
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-all ${
                                user.isActive ? "translate-x-8.5" : "translate-x-1"
                              }`}
                            >
                              {togglingUserId === user.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : null}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loadingUsers && users.length > 0 && (
            <TablePagination
              page={paginatedUsers.pagination.page}
              pageSize={paginatedUsers.pagination.limit}
              totalItems={paginatedUsers.pagination.total}
              totalPages={paginatedUsers.pagination.totalPages}
              itemLabel="pengguna"
              className="pt-4"
              onPageChange={setUserPage}
              onPageSizeChange={(nextPageSize) => {
                setUserPageSize(nextPageSize);
                setUserPage(1);
              }}
            />
          )}
        </CardContent>
      </Card>

      {/* ═══ User Add/Edit Dialog ═══ */}
      <Dialog
        open={userDialog.open}
        onOpenChange={(open) =>
          !open && setUserDialog({ open: false, mode: "add" })
        }
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {userDialog.mode === "add"
                ? "Tambah Pengguna"
                : "Edit Pengguna"}
            </DialogTitle>
            <DialogDescription>
              {userDialog.mode === "add"
                ? "Buat akun baru untuk kasir atau manager."
                : "Ubah detail pengguna. Kosongkan password jika tidak ingin mengubah."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nama *</Label>
                  <Input
                    value={userForm.name}
                    onChange={(e) =>
                      setUserForm({ ...userForm, name: e.target.value })
                    }
                    placeholder="Nama lengkap"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email *</Label>
                  <Input
                    type="email"
                    value={userForm.email}
                    onChange={(e) =>
                      setUserForm({ ...userForm, email: e.target.value })
                    }
                    placeholder="user@email.com"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>
                    Password{" "}
                    {userDialog.mode === "add" ? "*" : ""}
                  </Label>
                  <Input
                    type="password"
                    value={userForm.password}
                    onChange={(e) =>
                      setUserForm({ ...userForm, password: e.target.value })
                    }
                    placeholder="Min. 6 karakter"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Peran Pengguna (Role)</Label>
                  <SearchableSelect
                    value={userForm.role}
                    onValueChange={(val) =>
                      setUserForm({ ...userForm, role: val })
                    }
                    placeholder="Pilih peran pengguna"
                    searchPlaceholder="Cari peran..."
                    emptyMessage="Peran tidak ditemukan."
                    options={[
                      { value: "ADMIN", label: "Pemilik Toko (Admin)" },
                      { value: "MANAGER", label: "Manager Cabang" },
                      { value: "CASHIER", label: "Kasir POS" },
                      { value: "KITCHEN", label: "Koki Dapur & Bar (KDS)" },
                      { value: "INVENTORY", label: "Staf Gudang & Stok" },
                      { value: "ACCOUNTANT", label: "Akuntan SAK EMKM" },
                    ]}
                  />
                </div>
                {outlets.length > 0 && (
                  <div className="space-y-2">
                    <Label>Penugasan Cabang (Outlet)</Label>
                    <select
                      value={userForm.outletId}
                      onChange={(e) =>
                        setUserForm({ ...userForm, outletId: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg neo-border bg-card text-xs font-medium"
                    >
                      <option value="">Cabang Utama / Semua Cabang</option>
                      {outlets.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} ({o.code})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {(userForm.role === "ADMIN" ||
                  userForm.role === "MANAGER") && (
                  <div className="space-y-2">
                    <Label>
                      PIN Supervisor (6-8 digit)
                    </Label>
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      value={userForm.supervisorPin}
                      onChange={(e) =>
                        setUserForm({
                          ...userForm,
                          supervisorPin: e.target.value.replace(/\D/g, ""),
                        })
                      }
                      placeholder={
                        userDialog.mode === "edit"
                          ? "Kosongkan jika tidak ingin mengubah"
                          : "Wajib diisi untuk Admin/Manager"
                      }
                    />
                    <p className="text-[11px] text-muted-foreground">
                      PIN digunakan untuk otorisasi void transaksi & diskon
                      besar oleh Kasir.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setUserDialog({ open: false, mode: "add" })}
              disabled={savingUser}
            >
              <X className="w-4 h-4 mr-1" /> Batal
            </Button>
            <Button onClick={handleSaveUser} disabled={savingUser}>
              {savingUser ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />{" "}
                  Menyimpan...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-1" /> Simpan
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete User Dialog ═══ */}
    </div>
  );
}
