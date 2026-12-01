"use client";

import { useEffect, useState, use } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { formatCurrency } from "@/lib/utils";
import { apiFetch, ApiError } from "@/lib/api";
import { useSessionUser } from "@/hooks/use-session-user";
import { SupervisorPinDialog } from "@/components/shared/supervisor-pin-dialog";
import { ThermalReceipt } from "@/components/shared/thermal-receipt";
import { describeTaxType } from "@/lib/tax-labels";
import { Receipt, ArrowLeft, XCircle, Loader2, Printer, FileText } from "lucide-react";
import Link from "next/link";
import { thermalPrinter } from "@/lib/escpos/driver";

const paymentLabels: Record<string, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer",
  E_WALLET: "E-Wallet",
  TEMPO: "Tempo / Bon Mandor",
};

interface BatchAllocation {
  id: string;
  quantity: number;
  costPrice?: number;
  sellingPrice: number;
  productBatch: { batchNumber: string };
}

interface SaleItemDetail {
  id: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  totalCost: number;
  discountAmount: number;
  product: { id: string; name: string; sku: string; unit: string };
  batchAllocations: BatchAllocation[];
}

interface SaleDetail {
  id: string;
  invoiceNumber: string;
  customerName: string | null;
  subtotal: number;
  discountAmount: number;
  serviceCharge: number;
  taxAmount: number;
  roundingAmount: number;
  totalAmount: number;
  paidAmount: number | string | null;
  changeAmount: number | string | null;
  totalCost: number;
  grossProfit: number;
  paymentType: string;
  paymentRef: string | null;
  isVoided: boolean;
  voidReason: string | null;
  voidedAt: string | null;
  createdAt: string;
  cashier: { id: string; name: string; email: string; role: string } | null;
  store?: { id: string; name: string; taxType?: string | null; taxRate?: number | string | null } | null;
  outlet?: {
    id: string;
    name: string;
    address?: string | null;
    phone?: string | null;
    taxType?: string | null;
    taxRate?: number | string | null;
  } | null;
  table?: { tableNo: string } | null;
  items: SaleItemDetail[];
}

export default function SaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useSessionUser();

  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showVoid, setShowVoid] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [supervisorPin, setSupervisorPin] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSale() {
      if (!cancelled) {
        setLoading(true);
        setError(null);
      }

      try {
        const res = await apiFetch<{ data: SaleDetail }>(`/api/sales/${id}`);

        if (!cancelled) {
          setSale(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof ApiError && err.status === 404) {
            setError("Transaksi tidak ditemukan");
          } else {
            setError("Gagal memuat detail transaksi");
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadSale();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleVoid = async () => {
    if (!voidReason.trim()) {
      toast.error("Alasan pembatalan wajib diisi");
      return;
    }
    setVoiding(true);
    try {
      await apiFetch(`/api/sales/${id}/void`, {
        method: "POST",
        body: {
          reason: voidReason,
          supervisorPin: supervisorPin || undefined,
        },
      });
      toast.success("Transaksi berhasil dibatalkan");
      setShowVoid(false);
      setVoidReason("");
      setSupervisorPin(null);
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ data: SaleDetail }>(`/api/sales/${id}`);
        setSale(res.data);
      } catch {
        toast.warning("Transaksi sudah dibatalkan, namun gagal memuat ulang tampilan. Muat ulang halaman.");
      }
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal membatalkan transaksi";
      toast.error(message);
    } finally {
      setLoading(false);
      setVoiding(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div>
            <Skeleton className="h-6 w-56 mb-2" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader><Skeleton className="h-6 w-40" /></CardHeader>
            <CardContent>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex justify-between p-3 border-b">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><Skeleton className="h-6 w-24" /></CardHeader>
            <CardContent className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !sale) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
        <Card className="p-12 text-center">
          <Receipt className="w-16 h-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-extrabold mb-2">
            {error || "Transaksi tidak ditemukan"}
          </h2>
          <Button asChild className="mt-4">
            <Link href="/sales">
              <ArrowLeft className="w-4 h-4 mr-1" /> Kembali
            </Link>
          </Button>
        </Card>
      </div>
    );
  }

  const totalAmount = Number(sale.totalAmount);
  const serviceChargeAmount = Number(sale.serviceCharge || 0);
  const taxAmount = Number(sale.taxAmount || 0);
  const roundingAmount = Number(sale.roundingAmount || 0);
  // Transaksi yang dibatalkan tidak menghasilkan laba: stok sudah dikembalikan
  // dan uangnya tidak masuk, jadi menampilkan laba 24.000 di struk batal
  // menyesatkan pemilik yang membuka riwayat.
  const grossProfit = sale.isVoided ? 0 : Number(sale.grossProfit);
  const netRevenue = totalAmount - taxAmount;
  // "0%" pada transaksi batal bisa dibaca sebagai margin nol; tanda "-" lebih
  // jelas bahwa tidak ada angka laba yang bisa dihitung.
  const marginPercent =
    sale.isVoided || netRevenue <= 0 ? "-" : ((grossProfit / netRevenue) * 100).toFixed(1);
  const canVoidSale =
    user?.role === "ADMIN" ||
    user?.role === "MANAGER" ||
    user?.role === "CASHIER";

  const handleStartVoid = () => {
    if (user?.role === "CASHIER") {
      setShowPinModal(true);
    } else {
      setShowVoid(true);
    }
  };

  const receiptStoreName = sale.store?.name || "KADAI";
  const receiptOutletName = sale.outlet?.name || receiptStoreName;
  const receiptTaxLabel = sale.outlet?.taxType
    ? describeTaxType(sale.outlet.taxType, sale.outlet.taxRate)
    : sale.store?.taxType
      ? describeTaxType(sale.store.taxType, sale.store.taxRate)
      : "Pajak";

  const handlePrint = async () => {
    if (thermalPrinter.config.type !== "none") {
      try {
        toast.loading("Mencetak langsung ke printer ESC/POS...", { id: "print-sale" });
        await thermalPrinter.printReceipt({
          storeName: receiptStoreName,
          outletName: receiptOutletName,
          outletAddress: sale.outlet?.address || null,
          outletPhone: sale.outlet?.phone || null,
          tableNo: sale.table?.tableNo || null,
          invoiceNumber: sale.invoiceNumber,
          createdAt: sale.createdAt,
          cashierName: sale.cashier?.name,
          customerName: sale.customerName,
          items: sale.items.map((i) => ({
            name: i.product.name,
            quantity: i.quantity,
            unitPrice: Number(i.unitPrice),
            totalPrice: Number(i.totalPrice),
            discountAmount: Number(i.discountAmount),
          })),
          subtotal: Number(sale.subtotal),
          discountAmount: Number(sale.discountAmount),
          serviceCharge: serviceChargeAmount,
          taxAmount: taxAmount,
          taxLabel: receiptTaxLabel,
          roundingAmount: roundingAmount,
          totalAmount: Number(sale.totalAmount),
          paymentType: sale.paymentType,
          paymentRef: sale.paymentRef,
          cashReceived: sale.paidAmount ? Number(sale.paidAmount) : null,
          changeAmount: sale.changeAmount ? Number(sale.changeAmount) : null,
          isVoided: sale.isVoided,
          voidReason: sale.voidReason,
          voidedAt: sale.voidedAt,
        });
        toast.success(`Struk berhasil dicetak ke ${thermalPrinter.config.deviceName || "Printer"}`, { id: "print-sale" });
        return;
      } catch (err: any) {
        toast.dismiss("print-sale");
        toast.error(`ESC/POS: ${err?.message || "Gagal mencetak"}. Membuka jendela cetak sistem...`);
      }
    }
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
      <PageHeader
        title={sale.invoiceNumber}
        eyebrow="Operasional & Transaksi"
        description={`Transaksi pada ${new Date(sale.createdAt).toLocaleString("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}`}
        icon={Receipt}
      >
        <Button variant="outline" onClick={() => setShowReceiptPreview(true)}>
          <FileText className="w-4 h-4 mr-1" /> Pratinjau Struk
        </Button>
        <Button onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1" /> Cetak Struk
        </Button>
        <Button variant="outline" asChild>
          <Link href="/sales">
            <ArrowLeft className="w-4 h-4 mr-1" /> Kembali
          </Link>
        </Button>
        {!sale.isVoided && canVoidSale && (
          <Button variant="danger" onClick={handleStartVoid}>
            <XCircle className="w-4 h-4 mr-1" /> Batalkan
          </Button>
        )}
      </PageHeader>

      {sale.isVoided && (
        <Card className="border-accent-danger bg-accent-danger/5">
          <CardContent className="p-4 flex items-center gap-3">
            <XCircle className="w-5 h-5 text-accent-danger shrink-0" />
            <div>
              <p className="font-bold text-accent-danger">Transaksi Dibatalkan</p>
              <p className="text-xs text-text-muted">
                Alasan: {sale.voidReason || "-"} | Dibatalkan pada:{" "}
                {sale.voidedAt
                  ? new Date(sale.voidedAt).toLocaleString("id-ID")
                  : "-"}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Item Transaksi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="neo-table overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="text-left p-3">Produk</th>
                    <th className="text-right p-3">Qty</th>
                    <th className="text-right p-3">Harga</th>
                    <th className="text-right p-3">Subtotal</th>
                    <th className="text-left p-3">Batch</th>
                  </tr>
                </thead>
                <tbody>
                  {sale.items.map((item) => (
                    <tr key={item.id} className="hover:bg-bg-main/50">
                      <td className="p-3">
                        <p className="font-bold">{item.product.name}</p>
                        <p className="text-xs text-text-muted font-mono">
                          {item.product.sku}
                        </p>
                      </td>
                      <td className="p-3 text-right font-bold">
                        {item.quantity}
                      </td>
                      <td className="p-3 text-right">
                        {formatCurrency(Number(item.unitPrice))}
                      </td>
                      <td className="p-3 text-right font-bold">
                        {formatCurrency(Number(item.totalPrice))}
                      </td>
                      <td className="p-3">
                        {item.batchAllocations.map((allocation) => (
                          <p
                            key={allocation.id}
                            className="text-[10px] font-mono text-text-muted"
                          >
                            {allocation.productBatch.batchNumber} ({allocation.quantity}x
                            {user?.role !== "CASHIER" && allocation.costPrice !== undefined
                              ? ` @ ${formatCurrency(Number(allocation.costPrice))}`
                              : ""}
                            )
                          </p>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ringkasan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-start justify-between gap-4 text-sm">
              <span className="shrink-0 text-muted-foreground">Kasir</span>
              <span className="font-bold text-right">{sale.cashier?.name || "-"}</span>
            </div>
            <div className="flex items-start justify-between gap-4 text-sm">
              <span className="shrink-0 text-muted-foreground">Pelanggan</span>
              <span className="font-bold text-right">{sale.customerName || "Umum"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Pembayaran</span>
              <Badge variant="outline">
                {paymentLabels[sale.paymentType] || sale.paymentType}
              </Badge>
            </div>
            {sale.paymentRef && (
              <div className="flex justify-between text-sm">
                <span>Ref</span>
                <span className="font-mono text-xs">{sale.paymentRef}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span>Status</span>
              {sale.isVoided ? (
                <Badge variant="danger">Dibatalkan</Badge>
              ) : (
                <Badge variant="success">Selesai</Badge>
              )}
            </div>
            <hr className="border-border-default" />
            <div className="flex justify-between text-sm">
              <span>Subtotal</span>
              <span className="font-bold">
                {formatCurrency(Number(sale.subtotal))}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Diskon</span>
              <span>-{formatCurrency(Number(sale.discountAmount))}</span>
            </div>
            {serviceChargeAmount > 0 && (
              <div className="flex justify-between text-sm">
                <span>Service Charge</span>
                <span>{formatCurrency(serviceChargeAmount)}</span>
              </div>
            )}
            {taxAmount > 0 && (
              <div className="flex justify-between text-sm">
                <span>PB1</span>
                <span>{formatCurrency(taxAmount)}</span>
              </div>
            )}
            {roundingAmount !== 0 && (
              <div className="flex justify-between text-sm">
                <span>Pembulatan</span>
                <span>{formatCurrency(roundingAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold border-t-[2px] border-border-default pt-2">
              <span>Total Dibayar</span>
              <span className="text-accent-primary">
                {formatCurrency(totalAmount)}
              </span>
            </div>
            <hr className="border-border-default" />
            {user?.role !== "CASHIER" && (
              <>
                <div className="flex justify-between text-sm text-text-muted">
                  <span>HPP</span>
                  <span>{formatCurrency(Number(sale.totalCost))}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-accent-success">
                  <span>Gross Profit</span>
                  {/* Transaksi batal: laba tidak dihitung, tampilkan "-" seperti
                      kolom Margin supaya tidak terbaca "laba 0". */}
                  <span>
                    {sale.isVoided ? "-" : formatCurrency(grossProfit)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-accent-success">
                  <span>Margin</span>
                  <span>{marginPercent === "-" ? "-" : `${marginPercent}%`}</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showVoid && canVoidSale} onOpenChange={setShowVoid}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan Transaksi</DialogTitle>
            <DialogDescription>
              Pembatalan akan mengembalikan stok yang terdeduksi ke batch
              asalnya. Berikan alasan pembatalan transaksi.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="space-y-2 py-2">
              <Label>Alasan Pembatalan *</Label>
              <Input
                placeholder="Contoh: Kesalahan input, pelanggan batal"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
              />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowVoid(false)}
              disabled={voiding}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={handleVoid}
              disabled={voiding || !voidReason.trim()}
            >
              {voiding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1" /> Memproses...
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 mr-1" /> Batalkan Transaksi
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Supervisor PIN Authorization Modal for Cashiers */}
      <SupervisorPinDialog
        open={showPinModal}
        onOpenChange={setShowPinModal}
        title="Otorisasi Void Transaksi"
        description="Kasir memerlukan otorisasi Manager atau Pemilik Toko untuk membatalkan transaksi ini."
        onAuthorized={(_supervisor: any, pin: string) => {
          setSupervisorPin(pin);
          setShowVoid(true);
        }}
      />

      {/* Thermal Receipt Preview Dialog */}
      <Dialog open={showReceiptPreview} onOpenChange={setShowReceiptPreview}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pratinjau Struk Thermal</DialogTitle>
            <DialogDescription>
              Struk format standar printer POS 58mm / 80mm
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 max-h-[65vh] overflow-y-auto neo-scrollbar">
            <ThermalReceipt
              storeName={receiptStoreName}
              outletName={receiptOutletName}
              outletAddress={sale.outlet?.address || null}
              outletPhone={sale.outlet?.phone || null}
              tableNo={sale.table?.tableNo || null}
              invoiceNumber={sale.invoiceNumber}
              createdAt={sale.createdAt}
              cashierName={sale.cashier?.name}
              customerName={sale.customerName}
              items={sale.items.map((i) => ({
                name: i.product.name,
                quantity: i.quantity,
                unitPrice: Number(i.unitPrice),
                totalPrice: Number(i.totalPrice),
                discountAmount: Number(i.discountAmount),
              }))}
              subtotal={Number(sale.subtotal)}
              discountAmount={Number(sale.discountAmount)}
              serviceCharge={serviceChargeAmount}
              taxAmount={taxAmount}
              taxLabel={receiptTaxLabel}
              roundingAmount={roundingAmount}
              totalAmount={Number(sale.totalAmount)}
              paymentType={sale.paymentType}
              paymentRef={sale.paymentRef}
              cashReceived={sale.paidAmount ? Number(sale.paidAmount) : null}
              changeAmount={sale.changeAmount ? Number(sale.changeAmount) : null}
              isVoided={sale.isVoided}
              voidReason={sale.voidReason}
              voidedAt={sale.voidedAt}
              preview={true}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReceiptPreview(false)}>
              Tutup
            </Button>
            <Button
              onClick={() => {
                setShowReceiptPreview(false);
                setTimeout(() => void handlePrint(), 100);
              }}
            >
              <Printer className="w-4 h-4 mr-1.5" /> Cetak Struk
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hidden Isolated Thermal Print Engine */}
      <ThermalReceipt
        storeName={receiptStoreName}
        outletName={receiptOutletName}
        outletAddress={sale.outlet?.address || null}
        outletPhone={sale.outlet?.phone || null}
        tableNo={sale.table?.tableNo || null}
        invoiceNumber={sale.invoiceNumber}
        createdAt={sale.createdAt}
        cashierName={sale.cashier?.name}
        customerName={sale.customerName}
        items={sale.items.map((i) => ({
          name: i.product.name,
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
          totalPrice: Number(i.totalPrice),
          discountAmount: Number(i.discountAmount),
        }))}
        subtotal={Number(sale.subtotal)}
        discountAmount={Number(sale.discountAmount)}
        serviceCharge={serviceChargeAmount}
        taxAmount={taxAmount}
        taxLabel={receiptTaxLabel}
        roundingAmount={roundingAmount}
        totalAmount={Number(sale.totalAmount)}
        paymentType={sale.paymentType}
        paymentRef={sale.paymentRef}
        cashReceived={sale.paidAmount ? Number(sale.paidAmount) : null}
        changeAmount={sale.changeAmount ? Number(sale.changeAmount) : null}
        isVoided={sale.isVoided}
        voidReason={sale.voidReason}
        voidedAt={sale.voidedAt}
      />
    </div>
  );
}
