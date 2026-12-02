"use client";

import { useState, useEffect } from "react";
import {
  Banknote,
  Building2,
  CheckCircle2,
  Loader2,
  QrCode,
  Wallet,
  Printer,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useCart } from "@/hooks/use-cart";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { soundEffects } from "@/lib/audio-effects";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ThermalReceipt } from "@/components/shared/thermal-receipt";
import { describeTaxType } from "@/lib/tax-labels";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import { thermalPrinter } from "@/lib/escpos/driver";
import { useSessionUser } from "@/hooks/use-session-user";

const paymentMethods = [
  { id: "CASH", label: "Tunai", icon: Banknote, color: "bg-accent-success" },
  {
    id: "BANK_TRANSFER",
    label: "Transfer",
    icon: Building2,
    color: "bg-accent-secondary",
  },
  { id: "QRIS", label: "QRIS", icon: QrCode, color: "bg-accent-primary" },
  {
    id: "E_WALLET",
    label: "E-Wallet",
    icon: Wallet,
    color: "bg-accent-purple",
  },
  {
    id: "TEMPO",
    label: "Tempo / Bon",
    icon: FileText,
    color: "bg-slate-700",
  },
];

interface CheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function sanitizeAmountInput(value: string) {
  return value.replace(/\D/g, "");
}

export function CheckoutDialog({ open, onOpenChange }: CheckoutDialogProps) {
  const { user, version: sessionVersion } = useSessionUser();
  const supportsTables = Boolean(user?.capabilities?.tableManagement);
  const creditSalesEnabled = user?.capabilities?.creditSales !== false;
  const loyaltyEnabled = Boolean(user?.capabilities?.customerLoyalty);
  const visiblePaymentMethods = creditSalesEnabled
    ? paymentMethods
    : paymentMethods.filter((m) => m.id !== "TEMPO");
  const supportsDineIn = Boolean(
    supportsTables || user?.businessType?.startsWith("FNB_")
  );
  const items = useCart((state) => state.items);
    const getGrandTotal = useCart((state) => state.getGrandTotal);
    const getTotals = useCart((state) => state.getTotals);
    const clearCart = useCart((state) => state.clearCart);
    const bumpCatalogVersion = useCart((state) => state.bumpCatalogVersion);
    const discountTotal = useCart((state) => state.discountTotal);

    const [paymentType, setPaymentType] = useState("CASH");
    const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY">("DINE_IN");
    const [tableId, setTableId] = useState<string>("");
    const [tablesList, setTablesList] = useState<Array<{ id: string; tableNo: string; section: string }>>([]);
    const [paymentRef, setPaymentRef] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [customerId, setCustomerId] = useState<string | null>(null);
    const [customerSearch, setCustomerSearch] = useState("");
    const [customerResults, setCustomerResults] = useState<Array<{ id: string; name: string; phone: string | null; memberTier: string }>>([]);
    const [cashAmount, setCashAmount] = useState("");
    const [notes, setNotes] = useState("");
    const [discountReason, setDiscountReason] = useState("");
    // Diskon di atas batas kasir hanya bisa lanjut dengan persetujuan supervisor.
    const [needsApproval, setNeedsApproval] = useState(false);
    const [approvalMessage, setApprovalMessage] = useState("");
    const [supervisorPin, setSupervisorPin] = useState("");
    const [maxCashierDiscountPercent, setMaxCashierDiscountPercent] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [invoiceNumber, setInvoiceNumber] = useState("");
    const [completedSale, setCompletedSale] = useState<any | null>(null);
    const [showReceiptPreview, setShowReceiptPreview] = useState(false);
    // Umpan balik nyata saat request pendukung gagal - jangan diam senyap.
    const [tablesError, setTablesError] = useState<string | null>(null);
    const [customerSearchError, setCustomerSearchError] = useState<string | null>(null);

    useEffect(() => {
      if (!open) return;
      // Batas diskon tenant dipakai untuk memberi peringatan lebih awal.
      fetch("/api/pos/pricing", { cache: "no-store" })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((payload) => {
          const limit = payload?.data?.discountPolicy?.maxCashierDiscountPercent;
          if (typeof limit === "number") setMaxCashierDiscountPercent(limit);
        })
        .catch((error) => {
          console.warn(
            "[checkout] gagal memuat kebijakan diskon; peringatan awal dilewati, server tetap memverifikasi saat bayar",
            error
          );
        });
    }, [open, sessionVersion]);

    useEffect(() => {
      if (!creditSalesEnabled && paymentType === "TEMPO") {
        setPaymentType("CASH");
      }
    }, [creditSalesEnabled, paymentType]);

  useEffect(() => {
    if (!open || !supportsTables) {
      return;
    }
    fetch("/api/tables")
      .then((res) => {
        // Balasan HTTP gagal (mis. 500 JSON) harus dianggap gagal, bukan
        // "tidak ada meja".
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.data) setTablesList(data.data);
        setTablesError(null);
      })
      .catch((error) => {
        // Meja gagal dimuat bukan berarti "tidak ada meja" - kasir harus tahu.
        setTablesError(
          "Gagal memuat daftar meja. Pesanan dine-in tetap bisa diproses tanpa memilih nomor meja."
        );
        console.warn("[checkout] gagal memuat daftar meja", error);
      });
  }, [open, supportsTables]);

  useEffect(() => {
    if (!customerSearch.trim()) {
      setCustomerResults([]);
      setCustomerSearchError(null);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/customers?search=${encodeURIComponent(customerSearch)}`)
        .then((res) => {
          // Balasan HTTP gagal (mis. 500 JSON) juga "gagal mencari", bukan
          // "tidak ada pelanggan yang cocok".
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (data.data) setCustomerResults(data.data.slice(0, 5));
          setCustomerSearchError(null);
        })
        .catch((error) => {
          // Hasil kosong karena gagal mencari BUKAN "tidak ada pelanggan".
          setCustomerResults([]);
          setCustomerSearchError(
            "Gagal mencari pelanggan. Periksa koneksi atau ketik nama pelanggan manual."
          );
          console.warn("[checkout] gagal mencari pelanggan", error);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [customerSearch]);

  const grandTotal = getGrandTotal();
    const totals = getTotals();
    const itemDiscountTotal = items.reduce(
      (sum, item) => sum + Number(item.discountAmount || 0),
      0
    );
    const hasDiscount = discountTotal > 0 || itemDiscountTotal > 0;
    const subtotalValue = totals.netSubtotal + discountTotal;
    const discountPercentValue =
      subtotalValue > 0 ? Math.round((discountTotal / subtotalValue) * 10000) / 100 : 0;
    const diskonDiAtasBatasKasir =
      maxCashierDiscountPercent !== null &&
      discountTotal > 0 &&
      discountPercentValue > maxCashierDiscountPercent;
  const changeAmount =
    paymentType === "CASH" && cashAmount
      ? Number(cashAmount) - grandTotal
      : 0;

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const clientAttemptKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `sale-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      const submitSale = () =>
        apiFetch<{
          success: true;
          data: any;
        }>("/api/sales", {
        method: "POST",
        headers: {
          "x-idempotency-key": clientAttemptKey,
        },
        body: {
          items: items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discountAmount: item.discountAmount,
            selectedBatchId: item.selectedBatchId,
          })),
          orderType: supportsDineIn ? orderType : "TAKEAWAY",
          tableId: supportsDineIn && orderType === "DINE_IN" && tableId ? tableId : null,
          paymentType,
          paymentRef: paymentRef || null,
          // Uang yang benar-benar dipegang kasir ikut dikirim supaya tersimpan
          // di transaksinya; struk cetak ulang tidak boleh kehilangan angka ini.
          paidAmount: paymentType === "CASH" && cashAmount ? Number(cashAmount) : null,
          customerName: customerName || null,
                    customerId: customerId || null,
                    // Diskon nota yang benar-benar dipakai kasir ikut dikirim; server
                    // menolak diskon tanpa alasan dan membatasi besarnya untuk kasir.
                    discountAmount: discountTotal,
                    discountReason: hasDiscount ? discountReason.trim() || null : null,
                    supervisorPin: needsApproval ? supervisorPin.trim() || null : null,
                    notes: notes || null,
          idempotencyKey: clientAttemptKey,
        },
        });

      // Percobaan ulang aman karena kuncinya sama: server mengenali transaksi
      // yang sudah tersimpan, jadi pembayaran tidak bisa tercatat dua kali.
      const bolehDiulang = (error: unknown) =>
        // Koneksi putus atau 5xx: hasilnya belum diketahui, jadi mencoba ulang
        // dengan kunci yang sama justru menyelesaikan ketidakpastian itu.
        !(error instanceof ApiError) ||
        error.status === 409 ||
        error.status >= 500 ||
        error.code === "TRANSACTION_CONFLICT";

      let response;
      let percobaanUlang = 0;
      for (;;) {
        try {
          response = await submitSale();
          break;
        } catch (error) {
          if (percobaanUlang >= 2 || !bolehDiulang(error)) {
            throw error;
          }
          await new Promise((resolve) =>
            setTimeout(resolve, 900 * (percobaanUlang + 1))
          );
          percobaanUlang += 1;
        }
      }

      setInvoiceNumber(response.data.invoiceNumber);
      setCompletedSale(response.data);
      setSuccess(true);
      soundEffects.playCashRegisterDing();
      clearCart();
      bumpCatalogVersion();
    } catch (error) {
          soundEffects.playWarningBuzz();
          if (error instanceof ApiError) {
            // Diskon di atas batas kasir: server meminta persetujuan supervisor.
            // Layar menampilkan kolom PIN, bukan sekadar toast yang hilang.
            if (
              error.code === "DISCOUNT_APPROVAL_REQUIRED" ||
              error.code === "DISCOUNT_APPROVAL_INVALID" ||
              error.code === "DISCOUNT_REASON_REQUIRED"
            ) {
              setNeedsApproval(error.code !== "DISCOUNT_REASON_REQUIRED");
              setApprovalMessage(error.message);
            }
          }
          const message =
            error instanceof ApiError ? error.message : "Checkout gagal diproses";
          toast.error(message);
        } finally {
      setLoading(false);
    }
  };

  const handleResetForm = () => {
      setSuccess(false);
      setCompletedSale(null);
      setInvoiceNumber("");
      setOrderType("DINE_IN");
      setTableId("");
      setPaymentType("CASH");
      setPaymentRef("");
      setCustomerName("");
      setCustomerId(null);
      setCustomerSearch("");
      setCustomerResults([]);
      setCashAmount("");
      setNotes("");
      setDiscountReason("");
      setNeedsApproval(false);
      setApprovalMessage("");
      setSupervisorPin("");
      setShowReceiptPreview(false);
      onOpenChange(false);
    };

  const resolveReceiptMeta = () => {
    const storeName = completedSale?.store?.name || "KADAI";
    const outletName = completedSale?.outlet?.name || storeName;
    const taxLabel = completedSale?.outlet?.taxType
      ? describeTaxType(completedSale.outlet.taxType, completedSale.outlet.taxRate)
      : completedSale?.store?.taxType
        ? describeTaxType(completedSale.store.taxType, completedSale.store.taxRate)
        : "Pajak";
    const settledTotal = Number(completedSale?.totalAmount ?? 0);
    const cashReceivedVal =
      completedSale?.paidAmount !== null && completedSale?.paidAmount !== undefined
        ? Number(completedSale.paidAmount)
        : cashAmount
          ? Number(cashAmount)
          : null;
    const settledChangeVal =
      completedSale?.changeAmount !== null && completedSale?.changeAmount !== undefined
        ? Number(completedSale.changeAmount)
        : paymentType === "CASH" && cashReceivedVal !== null
          ? Math.max(0, cashReceivedVal - settledTotal)
          : null;
    return { storeName, outletName, taxLabel, cashReceivedVal, settledChangeVal };
  };

  const handleDirectPrint = async () => {
    if (!completedSale) return;
    if (thermalPrinter.config.type !== "none") {
      try {
        const meta = resolveReceiptMeta();
        toast.loading("Mencetak langsung ke printer ESC/POS...", { id: "print-thermal" });
        await thermalPrinter.printReceipt({
          storeName: meta.storeName,
          outletName: meta.outletName,
          outletAddress: completedSale.outlet?.address || null,
          outletPhone: completedSale.outlet?.phone || null,
          invoiceNumber: completedSale.invoiceNumber,
          createdAt: completedSale.createdAt,
          cashierName: completedSale.cashier?.name || null,
          customerName: completedSale.customerName || null,
          tableNo: completedSale.table?.tableNo || null,
          orderType: completedSale.orderType,
          paymentType: completedSale.paymentType,
          paymentRef: completedSale.paymentRef || null,
          items: (completedSale.items || []).map((i: any) => ({
            name: i.product?.name || i.productName || "Item",
            quantity: i.quantity,
            unitPrice: Number(i.unitPrice),
            totalPrice: Number(i.totalPrice ?? i.subtotal ?? 0),
            discountAmount: Number(i.discountAmount || 0),
          })),
          subtotal: Number(completedSale.subtotal),
          discountAmount: Number(completedSale.discountAmount || 0),
          serviceCharge: Number(completedSale.serviceCharge || 0),
          taxAmount: Number(completedSale.taxAmount || 0),
          taxLabel: meta.taxLabel,
          roundingAmount: Number(completedSale.roundingAmount || 0),
          totalAmount: Number(completedSale.totalAmount),
          cashReceived: meta.cashReceivedVal,
          changeAmount: meta.settledChangeVal,
        });
        toast.success(`Struk berhasil dicetak ke ${thermalPrinter.config.deviceName || "Printer"}`, { id: "print-thermal" });
        return;
      } catch (err: any) {
        toast.dismiss("print-thermal");
        toast.error(`ESC/POS: ${err?.message || "Gagal mencetak"}. Membuka jendela cetak sistem...`);
      }
    }
    window.print();
  };

  if (success) {
    // Keranjang dikosongkan (clearCart) begitu checkout sukses, sehingga grandTotal
    // dan changeAmount di sini sudah 0. Pakai nilai final dari server agar struk
    // konfirmasi tidak menampilkan "Rp 0" dan kembalian palsu.
    const settledTotal = completedSale ? Number(completedSale.totalAmount) : grandTotal;
    const receiptMeta = completedSale ? resolveReceiptMeta() : null;
    const settledChange =
      receiptMeta?.settledChangeVal ??
      (paymentType === "CASH" && cashAmount
        ? Math.max(0, Number(cashAmount) - settledTotal)
        : 0);

    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            handleResetForm();
          } else {
            onOpenChange(true);
          }
        }}
      >
        <DialogContent className="max-w-sm text-center">
          <div className="py-6 space-y-4">
            <div className="size-16 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="size-8 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground">Pembayaran Berhasil!</h3>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Total Dibayar
              </p>
              <p className="text-2xl font-black text-primary tabular-nums">
                {formatCurrency(settledTotal)}
              </p>
              {invoiceNumber && (
                <p className="mt-1 text-xs font-mono font-bold text-muted-foreground">
                  Invoice: {invoiceNumber}
                </p>
              )}
            </div>

            {paymentType === "CASH" && settledChange > 0 && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/80 text-xs">
                <span className="text-muted-foreground block">Uang Kembalian:</span>
                <span className="text-base font-black text-emerald-700 tabular-nums">
                  {formatCurrency(settledChange)}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-2">
              <Button
                className="w-full font-bold text-xs h-10 shadow-sm"
                onClick={handleDirectPrint}
              >
                <Printer className="size-4 mr-2" /> Cetak Struk Kasir (Thermal)
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setShowReceiptPreview(!showReceiptPreview)}
              >
                <FileText className="size-3.5 mr-1.5" />
                {showReceiptPreview ? "Sembunyikan Pratinjau Struk" : "Lihat Pratinjau Struk Thermal"}
              </Button>
              <Button
                variant="outline"
                className="w-full font-bold text-xs h-10 border-slate-300"
                onClick={handleResetForm}
              >
                Transaksi Baru (Selesai)
              </Button>
            </div>

            {showReceiptPreview && completedSale && receiptMeta && (
              <div className="pt-2 text-left animate-slide-up">
                <ThermalReceipt
                  storeName={receiptMeta.storeName}
                  outletName={receiptMeta.outletName}
                  outletAddress={completedSale.outlet?.address || null}
                  outletPhone={completedSale.outlet?.phone || null}
                  invoiceNumber={completedSale.invoiceNumber}
                  createdAt={completedSale.createdAt}
                  cashierName={completedSale.cashier?.name || null}
                  customerName={completedSale.customerName || null}
                  tableNo={completedSale.table?.tableNo || null}
                  orderType={completedSale.orderType}
                  paymentType={completedSale.paymentType}
                  paymentRef={completedSale.paymentRef || null}
                  items={(completedSale.items || []).map((i: any) => ({
                    name: i.product?.name || i.productName || "Item",
                    quantity: i.quantity,
                    unitPrice: Number(i.unitPrice),
                    totalPrice: Number(i.totalPrice ?? i.subtotal ?? 0),
                    discountAmount: Number(i.discountAmount || 0),
                  }))}
                  subtotal={Number(completedSale.subtotal)}
                  discountAmount={Number(completedSale.discountAmount || 0)}
                  serviceCharge={Number(completedSale.serviceCharge || 0)}
                  taxAmount={Number(completedSale.taxAmount || 0)}
                  taxLabel={receiptMeta.taxLabel}
                  roundingAmount={Number(completedSale.roundingAmount || 0)}
                  totalAmount={Number(completedSale.totalAmount)}
                  cashReceived={receiptMeta.cashReceivedVal}
                  changeAmount={receiptMeta.settledChangeVal}
                  preview={true}
                />
              </div>
            )}
          </div>

          {completedSale && !showReceiptPreview && receiptMeta && (
            <div className="hidden print:block">
              <ThermalReceipt
                storeName={receiptMeta.storeName}
                outletName={receiptMeta.outletName}
                outletAddress={completedSale.outlet?.address || null}
                outletPhone={completedSale.outlet?.phone || null}
                invoiceNumber={completedSale.invoiceNumber}
                createdAt={completedSale.createdAt}
                cashierName={completedSale.cashier?.name || null}
                customerName={completedSale.customerName || null}
                tableNo={completedSale.table?.tableNo || null}
                orderType={completedSale.orderType}
                paymentType={completedSale.paymentType}
                paymentRef={completedSale.paymentRef || null}
                items={(completedSale.items || []).map((i: any) => ({
                  name: i.product?.name || i.productName || "Item",
                  quantity: i.quantity,
                  unitPrice: Number(i.unitPrice),
                  totalPrice: Number(i.totalPrice ?? i.subtotal ?? 0),
                  discountAmount: Number(i.discountAmount || 0),
                }))}
                subtotal={Number(completedSale.subtotal)}
                discountAmount={Number(completedSale.discountAmount || 0)}
                serviceCharge={Number(completedSale.serviceCharge || 0)}
                taxAmount={Number(completedSale.taxAmount || 0)}
                taxLabel={receiptMeta.taxLabel}
                roundingAmount={Number(completedSale.roundingAmount || 0)}
                totalAmount={Number(completedSale.totalAmount)}
                cashReceived={receiptMeta.cashReceivedVal}
                changeAmount={receiptMeta.settledChangeVal}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Checkout</DialogTitle>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-4">
            <div className="text-center py-3 neo-card bg-bg-main">
            <p className="text-xs font-bold text-text-muted uppercase tracking-wider">
              Total Pembayaran
            </p>
            <p className="text-3xl font-black text-accent-primary">
              {formatCurrency(grandTotal)}
            </p>
            {(totals.serviceCharge > 0 || totals.taxAmount > 0 || totals.roundingAmount !== 0) && (
              <p className="text-[11px] text-text-muted mt-1">
                {[
                  totals.serviceCharge > 0 ? `Service ${formatCurrency(totals.serviceCharge)}` : null,
                  totals.taxAmount > 0 ? `PB1 ${formatCurrency(totals.taxAmount)}` : null,
                  totals.roundingAmount !== 0
                    ? `Pembulatan ${formatCurrency(totals.roundingAmount)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            )}
          </div>

          {supportsDineIn && (
            <div className="space-y-2">
              <Label className="font-bold text-xs">Tipe Pesanan</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOrderType("DINE_IN")}
                  className={cn(
                    "p-2 rounded-lg neo-border-thin font-bold text-xs text-center transition-all",
                    orderType === "DINE_IN" ? "neo-border neo-shadow-sm bg-accent-primary text-white" : "hover:bg-bg-main"
                  )}
                >
                  Makan di Tempat (Dine In)
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType("TAKEAWAY")}
                  className={cn(
                    "p-2 rounded-lg neo-border-thin font-bold text-xs text-center transition-all",
                    orderType === "TAKEAWAY" ? "neo-border neo-shadow-sm bg-accent-primary text-white" : "hover:bg-bg-main"
                  )}
                >
                  🥡 Bawa Pulang (Takeaway)
                </button>
              </div>
            </div>
          )}

          {supportsDineIn && orderType === "DINE_IN" && tablesList.length > 0 && (
            <div className="space-y-1">
              <Label className="font-bold text-xs">Pilih Meja</Label>
              <select
                aria-label="Pilih meja pelanggan"
                value={tableId}
                onChange={(e: any) => setTableId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg neo-border bg-card text-xs font-bold"
              >
                <option value="">-- Pilih Meja Pelanggan --</option>
                {tablesList.map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.tableNo} ({t.section})
                  </option>
                ))}
              </select>
            </div>
          )}

          {orderType === "DINE_IN" && tablesError && (
            <p className="text-[11px] font-semibold text-amber-700">{tablesError}</p>
          )}

          <div className="space-y-2">
            <Label>Metode Pembayaran</Label>
            <div className="grid grid-cols-2 gap-2">
              {visiblePaymentMethods.map((method) => {
                const Icon = method.icon;

                return (
                  <button
                    key={method.id}
                    onClick={() => setPaymentType(method.id)}
                    className={cn(
                      "flex items-center gap-2 p-3 rounded-lg neo-border-thin transition-all font-bold text-sm",
                      paymentType === method.id
                        ? "neo-border neo-shadow-sm bg-bg-main"
                        : "hover:bg-bg-main"
                    )}
                  >
                    <div
                      className={cn(
                        "w-8 h-8 rounded-md flex items-center justify-center",
                        method.color
                      )}
                    >
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                    {method.label}
                  </button>
                );
              })}
            </div>
          </div>

            {paymentType === "CASH" && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="checkout-cash-amount" className="text-xs font-semibold">Uang Tunai Diterima</Label>
                  <button
                    type="button"
                    onClick={() => setCashAmount(String(grandTotal))}
                    className="inline-flex min-h-8 items-center rounded-md px-2 text-xs font-bold text-primary hover:bg-primary/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    Uang Pas
                  </button>
                </div>
                <Input
                  id="checkout-cash-amount"
                  type="text"
                  inputMode="numeric"
                  placeholder="Masukkan jumlah uang..."
                  value={cashAmount ? formatNumber(cashAmount) : ""}
                  onChange={(event) =>
                    setCashAmount(sanitizeAmountInput(event.target.value))
                  }
                  className="font-mono text-base font-bold tabular-nums"
                />

                {/* Quick Cash Chips for Tablets & Phones */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[10000, 20000, 50000, 100000, 200000, 500000]
                    .filter((nominal) => nominal >= grandTotal || nominal >= 50000)
                    .slice(0, 4)
                    .map((denom) => (
                      <button
                        key={denom}
                        type="button"
                        onClick={() => setCashAmount(String(denom))}
                        className="inline-flex min-h-9 items-center px-3 py-1 rounded-lg border border-border bg-muted/60 hover:bg-muted active:scale-95 text-xs font-mono font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        Rp {denom >= 1000 ? `${denom / 1000}k` : denom}
                      </button>
                    ))}
                </div>

                {cashAmount && changeAmount >= 0 && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-xs font-bold text-emerald-700 flex justify-between items-center">
                    <span>Kembalian:</span>
                    <span className="font-mono text-sm tabular-nums">{formatCurrency(changeAmount)}</span>
                  </div>
                )}
                {cashAmount && changeAmount < 0 && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200/80 text-xs font-bold text-destructive flex justify-between items-center">
                    <span>Kurang Bayar:</span>
                    <span className="font-mono text-sm tabular-nums">{formatCurrency(Math.abs(changeAmount))}</span>
                  </div>
                )}
              </div>
            )}

            {paymentType !== "CASH" && (
              <div className="space-y-2">
                <Label htmlFor="checkout-payment-ref">No. Referensi (opsional)</Label>
                <Input
                  id="checkout-payment-ref"
                  placeholder="Nomor transfer / referensi"
                  value={paymentRef}
                  onChange={(event) => setPaymentRef(event.target.value)}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Nama Pelanggan (opsional)</Label>
              {customerId ? (
                <div className="flex items-center justify-between rounded-lg border border-border-default px-3 py-2">
                  <div>
                    <span className="font-bold text-sm">{customerName}</span>
                    {loyaltyEnabled &&
                      customerResults.find((c) => c.id === customerId)?.memberTier && (
                        <span className="ml-2 text-[10px] text-muted-foreground uppercase">
                          {customerResults.find((c) => c.id === customerId)?.memberTier}
                        </span>
                      )}
                  </div>
                  <button
                    type="button"
                    className="text-xs text-destructive hover:underline"
                    onClick={() => {
                      setCustomerId(null);
                      setCustomerName("");
                    }}
                  >
                    Lepas
                  </button>
                </div>
              ) : (
                <>
                  <Input
                    placeholder="Cari pelanggan member (nama/telepon)..."
                    value={customerSearch}
                    onChange={(event) => setCustomerSearch(event.target.value)}
                  />
                  <Input
                    placeholder="atau ketik nama pelanggan manual"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                  />
                  {customerResults.length > 0 && (
                    <div className="space-y-1 max-h-32 overflow-auto">
                      {customerResults.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className="w-full text-left rounded-md border border-border-default px-3 py-1.5 text-sm hover:bg-accent transition-colors"
                          onClick={() => {
                            setCustomerId(c.id);
                            setCustomerName(c.name);
                            setCustomerSearch("");
                            setCustomerResults([]);
                          }}
                        >
                          <span className="font-semibold">{c.name}</span>
                          {c.phone && (
                            <span className="text-muted-foreground ml-2">{c.phone}</span>
                          )}
                          {loyaltyEnabled && (
                            <span className="text-[10px] text-muted-foreground uppercase ml-2">
                              {c.memberTier}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {customerSearchError && (
                    <p className="text-[11px] font-semibold text-destructive">
                      {customerSearchError}
                    </p>
                  )}
                </>
              )}
            </div>

            {hasDiscount && (
                          <div className="space-y-1">
                            <Label className="text-xs font-bold">
                              Alasan Diskon <span className="text-destructive">*</span>
                            </Label>
                            <Input
                              placeholder="mis. member, promo mingguan, komplain"
                              value={discountReason}
                              onChange={(event) => setDiscountReason(event.target.value)}
                              maxLength={200}
                            />
                            {diskonDiAtasBatasKasir && (
                              <p className="text-[11px] font-semibold text-amber-700">
                                Diskon {discountPercentValue}% melebihi batas kasir{" "}
                                {maxCashierDiscountPercent}% — perlu PIN Supervisor.
                              </p>
                            )}
                          </div>
                        )}

                        {needsApproval && (
                          <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50 p-2.5">
                            <Label className="text-xs font-bold text-amber-900">
                              PIN Supervisor
                            </Label>
                            <Input
                              type="password"
                              inputMode="numeric"
                              placeholder="6-8 digit PIN supervisor"
                              value={supervisorPin}
                              onChange={(event) =>
                                setSupervisorPin(sanitizeAmountInput(event.target.value).slice(0, 8))
                              }
                              className="font-mono tracking-widest"
                            />
                            {approvalMessage && (
                              <p className="text-[11px] font-semibold text-amber-900">{approvalMessage}</p>
                            )}
                          </div>
                        )}

                        <div className="space-y-2">
                          <Label>Catatan (opsional)</Label>
              <Textarea
                placeholder="Catatan tambahan..."
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
              />
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Batal
          </Button>
          <Button
            onClick={handleCheckout}
                        disabled={
                          loading ||
                          (hasDiscount && !discountReason.trim()) ||
                          (needsApproval && supervisorPin.trim().length < 6) ||
                          (paymentType === "CASH" &&
                            cashAmount !== "" &&
                            changeAmount < 0)
                        }
            size="lg"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-1" />
                Memproses...
              </>
            ) : (
              `Bayar ${formatCurrency(grandTotal)}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
