"use client";

import { useState, useEffect } from "react";
import { ShoppingBag, Trash2 } from "lucide-react";
import { CartItemRow } from "@/components/pos/cart-item";
import { CheckoutDialog } from "@/components/pos/checkout-dialog";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { useCart } from "@/hooks/use-cart";
import { useSessionUser } from "@/hooks/use-session-user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

interface CartProps {
  onClose?: () => void;
}

export function Cart({ onClose }: CartProps) {
  const items = useCart((state) => state.items);
  const clearCart = useCart((state) => state.clearCart);
  const getSubtotal = useCart((state) => state.getSubtotal);
  const getGrandTotal = useCart((state) => state.getGrandTotal);
  const getTotals = useCart((state) => state.getTotals);
  const getItemCount = useCart((state) => state.getItemCount);
  const setPricing = useCart((state) => state.setPricing);
  const discountTotal = useCart((state) => state.discountTotal);
  const setDiscountTotal = useCart((state) => state.setDiscountTotal);
  const { version: sessionVersion } = useSessionUser();
  const confirm = useConfirm();
  const [showCheckout, setShowCheckout] = useState(false);
    // Batas diskon tenant: dipakai untuk peringatan dini di keranjang.
    const [maxCashierDiscountPercent, setMaxCashierDiscountPercent] = useState<number | null>(null);

  const subtotal = getSubtotal();
  const grandTotal = getGrandTotal();
  const totals = getTotals();
  const itemCount = getItemCount();

  // Tarif PB1 & service charge diambil dari server (tarif cabang bisa berbeda
  // per cabang), supaya total di keranjang = total di struk.
  useEffect(() => {
    let cancelled = false;

    async function loadPricing() {
      try {
        const response = await fetch("/api/pos/pricing", { cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json();
        const rates = payload?.data?.rates;
        if (!cancelled && rates) {
                  setPricing({
                    taxRate: Number(rates.taxRate) || 0,
                    serviceChargeRate: Number(rates.serviceChargeRate) || 0,
                    taxInclusive: Boolean(rates.taxInclusive),
                    enableRounding: rates.enableRounding !== false,
                  });
                }
                const limit = payload?.data?.discountPolicy?.maxCashierDiscountPercent;
                if (!cancelled && typeof limit === "number") {
                  setMaxCashierDiscountPercent(limit);
                }
      } catch {
        // Biarkan tarif terakhir yang diketahui; checkout tetap memakai tarif server.
      }
    }

    loadPricing();
    return () => {
      cancelled = true;
    };
  }, [setPricing, sessionVersion]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        const input = document.getElementById("pos-product-search-input") as HTMLInputElement | null;
        if (input) {
          input.focus();
          input.select();
        }
      } else if (e.key === "F4") {
        // Ignore F4 if another modal/dialog is already open or user is typing in a modal field
        if (document.querySelector('[role="dialog"]')) {
          return;
        }
        e.preventDefault();
        if (items.length > 0) {
          setShowCheckout(true);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [items.length]);

  return (
    <>
      <div className="p-3.5 border-b border-border flex items-center justify-between shrink-0 bg-card">
        <div className="flex items-center gap-2">
          <ShoppingBag className="size-5 text-primary" />
          <h2 className="font-bold text-base text-foreground">Keranjang</h2>
          {itemCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold font-mono">
              {itemCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                const ok = await confirm(
                  `Kosongkan ${itemCount} item dari keranjang belanja saat ini?`,
                  {
                    title: "Kosongkan keranjang?",
                    confirmLabel: "Ya, kosongkan",
                    variant: "danger",
                  }
                );
                if (ok) clearCart();
              }}
              className="text-destructive text-xs min-h-10 px-3"
            >
              <Trash2 className="size-3.5 mr-1" />
              <span>Kosongkan</span>
            </Button>
          )}
          {onClose && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="md:hidden text-xs min-h-10 min-w-10 px-3"
            >
              Tutup
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto neo-scrollbar p-3 space-y-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-12">
            <div className="size-14 rounded-2xl bg-muted border border-border flex items-center justify-center mb-3">
              <ShoppingBag className="size-6 text-muted-foreground opacity-50" />
            </div>
            <p className="font-bold text-sm text-foreground">Keranjang Kosong</p>
            <p className="text-xs text-muted-foreground mt-1">
              Sentuh produk di sebelah kiri untuk menambahkan
            </p>
          </div>
        ) : (
          items.map((item) => <CartItemRow key={item.lineId} item={item} />)
        )}
      </div>

      {items.length > 0 && (
        <div className="border-t border-border p-3.5 space-y-3 shrink-0 bg-card">
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-bold tabular-nums">{formatCurrency(subtotal)}</span>
            </div>
            {discountTotal > 0 && (
                          <div className="flex justify-between text-destructive">
                            <span>Diskon</span>
                            <span className="font-bold tabular-nums">
                              -{formatCurrency(discountTotal)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-muted-foreground">Diskon Nota (Rp)</span>
                          <Input
                            inputMode="numeric"
                            placeholder="0"
                            value={discountTotal > 0 ? formatNumber(String(discountTotal)) : ""}
                            onChange={(event) => {
                              const digit = event.target.value.replace(/\D/g, "");
                              // Diskon tidak boleh melebihi nilai belanja: nota tidak bisa
                              // menjadi negatif, dan sisa diskon tidak bisa "dicairkan".
                              const value = Math.min(Number(digit || 0), Math.floor(subtotal));
                              setDiscountTotal(Number.isFinite(value) ? value : 0);
                            }}
                            className="w-28 min-h-10 text-right font-mono text-xs tabular-nums"
                          />
                        </div>
                        {discountTotal > 0 && maxCashierDiscountPercent !== null && subtotal > 0 && (
                          <p
                            className={cn(
                              "text-[10px] font-semibold",
                              (discountTotal / subtotal) * 100 > maxCashierDiscountPercent
                                ? "text-amber-600"
                                : "text-muted-foreground"
                            )}
                          >
                            {Math.round((discountTotal / subtotal) * 10000) / 100}% dari subtotal
                            {(discountTotal / subtotal) * 100 > maxCashierDiscountPercent
                              ? ` • di atas batas kasir ${maxCashierDiscountPercent}% (butuh PIN supervisor)`
                              : ` • batas kasir ${maxCashierDiscountPercent}%`}
                          </p>
                        )}
            {totals.serviceCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Service Charge</span>
                <span className="font-bold tabular-nums">
                  {formatCurrency(totals.serviceCharge)}
                </span>
              </div>
            )}
            {totals.taxAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">PB1</span>
                <span className="font-bold tabular-nums">
                  {formatCurrency(totals.taxAmount)}
                </span>
              </div>
            )}
            {totals.roundingAmount !== 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pembulatan</span>
                <span className="font-bold tabular-nums">
                  {formatCurrency(totals.roundingAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base pt-2 border-t border-border">
              <span className="font-bold text-foreground">Total Tagihan</span>
              <span className="font-black text-primary tabular-nums">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>

          <Button
            size="lg"
            className="w-full font-bold text-sm h-11 rounded-xl shadow-sm flex items-center justify-between"
            onClick={() => setShowCheckout(true)}
          >
            <span>Bayar ({formatCurrency(grandTotal)})</span>
            <kbd className="px-1.5 py-0.5 rounded bg-primary-foreground/20 text-primary-foreground text-[10px] font-mono">
              F4
            </kbd>
          </Button>
        </div>
      )}

      <CheckoutDialog open={showCheckout} onOpenChange={setShowCheckout} />
    </>
  );
}
