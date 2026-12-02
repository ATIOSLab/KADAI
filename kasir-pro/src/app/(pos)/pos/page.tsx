"use client";

import { useState, useEffect } from "react";
import { ProductSearch } from "@/components/pos/product-search";
import { Cart } from "@/components/pos/cart";
import { ShiftDialog } from "@/components/pos/shift-dialog";
import { PrinterSettingsDialog } from "@/components/pos/printer-settings-dialog";
import { CashMovementDialog } from "@/components/pos/cash-movement-dialog";
import { ArrowLeft, ShoppingBag, Calculator, Printer } from "lucide-react";
import { KadaiLogoMark } from "@/components/shared/kadai-logo";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useSessionUser } from "@/hooks/use-session-user";
import { useCart } from "@/hooks/use-cart";
import { formatCurrency, cn } from "@/lib/utils";
import { thermalPrinter, type PrinterConfig } from "@/lib/escpos/driver";

export default function PosPage() {
  const { user, loading: userLoading } = useSessionUser();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isShiftOpen, setIsShiftOpen] = useState(false);
  const [isPrinterOpen, setIsPrinterOpen] = useState(false);
  const [isCashMovementOpen, setIsCashMovementOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [printerConfig, setPrinterConfig] = useState<PrinterConfig>({
    type: "none",
    deviceName: null,
    paperWidth: 58,
    kickDrawer: false,
  });

  useEffect(() => {
    setPrinterConfig(thermalPrinter.loadConfig());
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const canRecordCashMovement =
    user?.role === "ADMIN" ||
    user?.role === "MANAGER" ||
    user?.role === "ACCOUNTANT";
  const cashierShiftEnabled = user?.capabilities?.cashierShift !== false;
  const backHref = user?.role === "CASHIER" ? "/sales" : "/dashboard";
  const backLabel = user?.role === "CASHIER" ? "Kembali ke Riwayat Penjualan" : "Kembali ke Dashboard";

  const itemCount = useCart((state) => state.getItemCount());
  const grandTotal = useCart((state) => state.getGrandTotal());

  const roleLabel =
    user?.role === "ADMIN"
      ? "Administrator"
      : user?.role === "MANAGER"
        ? "Manager"
        : "Kasir";

  return (
    <div className="h-screen flex flex-col bg-bg-main relative overflow-hidden">
      {/* POS Header */}
      <header className="h-14 bg-card border-b border-border flex items-center justify-between px-4 shrink-0 relative z-20">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild className="h-10 w-10 rounded-lg">
            <Link href={backHref} aria-label="Kembali ke Dashboard" title={backLabel}>
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <div className="flex items-center gap-2.5">
            <KadaiLogoMark size={30} variant="on-light" className="shrink-0" />
            <div>
              <span className="block font-bold text-sm leading-tight text-foreground tracking-tight">
                KADAI
              </span>
              <h1 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Terminal Kasir POS
              </h1>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsPrinterOpen(true)}
            className={`text-xs font-bold h-10 px-2.5 flex items-center gap-1.5 transition-all ${
              printerConfig.type !== "none" && printerConfig.deviceName
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                : "border-slate-300 text-slate-700 hover:bg-slate-50"
            }`}
            title="Pengaturan Printer Kasir ESC/POS"
            aria-label="Pengaturan Printer Kasir ESC/POS"
          >
            <Printer className={`size-3.5 ${
              printerConfig.type !== "none" && printerConfig.deviceName ? "text-emerald-600" : "text-slate-500"
            }`} />
            <span className="hidden sm:inline">
              {printerConfig.type !== "none" && printerConfig.deviceName
                ? `Printer: ${printerConfig.deviceName.slice(0, 12)}`
                : "Printer"}
            </span>
            {printerConfig.type !== "none" && printerConfig.deviceName && (
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
            )}
          </Button>

          {canRecordCashMovement && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsCashMovementOpen(true)}
              className="text-xs font-bold h-10 px-2.5 flex items-center gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-50"
              title="Catat Modal Kasir & Kas Belanja"
              aria-label="Catat Modal Kasir & Kas Belanja"
            >
              <span className="text-emerald-600 font-black">Rp</span>
              <span className="hidden sm:inline">Kas & Modal</span>
            </Button>
          )}

          {cashierShiftEnabled && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsShiftOpen(true)}
              className="text-xs font-bold h-10 px-2.5 flex items-center gap-1.5 border-slate-300"
              title="Laporan Kas & Tutup Shift"
              aria-label="Laporan Kas & Tutup Shift"
            >
              <Calculator className="size-3.5 text-primary" />
              <span className="hidden sm:inline">Tutup Shift</span>
            </Button>
          )}

          <span className="text-xs font-semibold text-muted-foreground hidden sm:inline-block">
            {roleLabel}: {user?.name ?? "Memuat..."}
          </span>
          <div
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold border",
              isOnline
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                isOnline ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
              )}
            />
            {isOnline ? "Online" : "Offline"}
          </div>
        </div>
      </header>

      {/* POS Content: Split view */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left: Product Search */}
        <div className="flex-1 overflow-y-auto neo-scrollbar p-3 sm:p-4 pb-28 md:pb-6">
          <ProductSearch outletId={user?.outletId ?? null} outletResolved={!userLoading} />
        </div>

        {/* Mobile Floating Cart Summary (<768px Phones only) */}
        <div className="md:hidden absolute bottom-4 inset-x-4 z-40 pb-[env(safe-area-inset-bottom)]">
          <Button
            size="lg"
            className="w-full flex items-center justify-between rounded-xl shadow-lg h-12 px-4"
            onClick={() => setIsCartOpen(true)}
          >
            <div className="flex items-center gap-2">
              <ShoppingBag className="size-5" />
              <span className="text-xs font-bold">{itemCount} Item</span>
            </div>
            <span className="text-sm font-black tabular-nums">
              {formatCurrency(grandTotal)}
            </span>
          </Button>
        </div>

        {/* Right: Cart (Persistent on Tablet 768px+ & Desktop, Slide-over on Phones) */}
        <div
          className={cn(
            "fixed inset-0 z-50 bg-card flex flex-col transition-transform duration-300 ease-in-out",
            "md:static md:w-[340px] lg:w-[390px] xl:w-[420px] md:border-l md:border-border md:translate-y-0",
            isCartOpen ? "translate-y-0" : "translate-y-full"
          )}
        >
          <Cart onClose={() => setIsCartOpen(false)} />
        </div>
      </div>

      {cashierShiftEnabled && (
        <ShiftDialog open={isShiftOpen} onOpenChange={setIsShiftOpen} />
      )}
      <CashMovementDialog
        open={isCashMovementOpen}
        onOpenChange={setIsCashMovementOpen}
      />
      <PrinterSettingsDialog
        open={isPrinterOpen}
        onOpenChange={setIsPrinterOpen}
        onConfigChange={setPrinterConfig}
      />
    </div>
  );
}
