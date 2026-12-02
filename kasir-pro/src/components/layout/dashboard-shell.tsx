"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { BottomTab } from "@/components/layout/bottom-tab";
import { Navbar } from "@/components/layout/navbar";
import { Sidebar } from "@/components/layout/sidebar";
import { useSessionUser } from "@/hooks/use-session-user";
import {
  getCapabilityLabel,
  getRequiredCapabilityForRoute,
} from "@/lib/capabilities";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { user } = useSessionUser();
  const pathname = usePathname();
  const router = useRouter();

  // Reaktif terhadap perubahan konfigurasi fitur: bila halaman yang sedang
  // dibuka dinonaktifkan dari tab/pengaturan lain, alihkan aman dengan notifikasi.
  useEffect(() => {
    if (!user || user.role === "SUPER_ADMIN" || !user.capabilities) {
      return;
    }
    const reqCap = getRequiredCapabilityForRoute(pathname);
    if (reqCap && user.capabilities[reqCap] === false) {
      toast.info(
        `Modul "${getCapabilityLabel(reqCap)}" sedang dinonaktifkan untuk toko ini.`
      );
      router.replace("/dashboard?modul=tidak-tersedia");
    }
  }, [pathname, router, user]);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar collapsed={sidebarCollapsed} currentUser={user} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Navbar
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((value) => !value)}
          currentUser={user}
        />
        <main className="neo-scrollbar flex-1 overflow-auto p-4 pb-20 md:p-6 md:pb-8">
          {children}
        </main>
      </div>
      <BottomTab currentUser={user} />
    </div>
  );
}
