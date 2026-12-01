"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useCart } from "@/hooks/use-cart";

export function useLogout() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function logout() {
    startTransition(async () => {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "include",
        });
      } finally {
        // Clear persisted POS cart so the next cashier/tenant on a shared terminal
        // never inherits the previous user's items or discount.
        useCart.getState().clearCart();
        router.replace("/login");
        router.refresh();
      }
    });
  }

  return { logout, isPending };
}
