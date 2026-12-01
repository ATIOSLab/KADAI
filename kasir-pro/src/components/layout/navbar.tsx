"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  CalendarDays,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Settings,
  ShoppingCart,
  Store,
  Sun,
  User,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { KadaiLockup } from "@/components/shared/kadai-logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { navigationSections, isActivePath } from "@/components/layout/navigation";
import { getDefaultPathForRole } from "@/lib/rbac";
import { useLogout } from "@/hooks/use-logout";
import { cn } from "@/lib/utils";
import type { ClientSessionUser } from "@/hooks/use-session-user";

interface NavbarProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  currentUser: ClientSessionUser | null;
}

export function Navbar({
  sidebarCollapsed,
  onToggleSidebar,
  currentUser,
}: NavbarProps) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { logout, isPending } = useLogout();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";
  const logoVariant = isDark ? "on-dark" : "on-light";
  // Tanggal dirender hanya setelah mount: nilai yang dihitung saat render awal
  // memakai jam server sementara klien memakai jam browser → hydration mismatch
  // (React error #418) di SEMUA halaman ber-navbar.
  const [todayLabel, setTodayLabel] = useState("");
  useEffect(() => {
    const formatter = new Intl.DateTimeFormat("id-ID", {
      weekday: "short",
      day: "numeric",
      month: "long",
    });
    const tick = () => setTodayLabel(formatter.format(new Date()));
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const initials =
    currentUser?.name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "US";
  const roleLabelMap: Record<string, string> = {
    SUPER_ADMIN: "Super Admin",
    ADMIN: "Owner (Admin)",
    MANAGER: "Manager Cabang",
    CASHIER: "Kasir POS",
    KITCHEN: "Dapur & Bar (KDS)",
    INVENTORY: "Staf Gudang",
    ACCOUNTANT: "Akuntan",
  };
  const roleLabel = currentUser?.role ? roleLabelMap[currentUser.role] || currentUser.role : "Kasir";
  const canAccessSettings = currentUser?.role === "ADMIN";
  const canAccessPos =
    currentUser?.role === "ADMIN" ||
    currentUser?.role === "MANAGER" ||
    currentUser?.role === "CASHIER";

  const visibleSections = navigationSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        const matchesRole =
          !item.roles || (currentUser ? item.roles.includes(currentUser.role) : false);
        const matchesBusiness =
          !item.businessTypes ||
          !currentUser?.businessType ||
          item.businessTypes.includes(currentUser.businessType);
        const matchesCapability =
          !item.capability ||
          !currentUser?.capabilities ||
          currentUser.capabilities[item.capability] !== false;
        return matchesRole && matchesBusiness && matchesCapability;
      }),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <>
      <header className="z-40 h-14 shrink-0 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-full items-center justify-between gap-3 px-4 md:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {/* Mobile Hamburger Button & Brand Lockup */}
            <div className="flex items-center gap-2 md:hidden">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted"
                aria-label="Buka menu navigasi"
              >
                <Menu className="size-5" />
              </button>
              <Link href={getDefaultPathForRole(currentUser?.role)} className="flex items-center shrink-0">
                <KadaiLockup variant={logoVariant} height={26} priority />
              </Link>
            </div>

            {/* Desktop Collapse Button */}
            <button
              type="button"
              onClick={onToggleSidebar}
              className="hidden size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 md:inline-flex"
              aria-label={sidebarCollapsed ? "Buka navigasi" : "Ciutkan navigasi"}
            >
              <PanelLeft className="size-4" />
            </button>

            {currentUser?.storeName && (
              <div className="hidden lg:flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-2.5 py-1 text-xs font-semibold text-foreground max-w-[260px]">
                <Store className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">{currentUser.storeName}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground md:flex">
              <CalendarDays className="size-3.5 text-primary" />
              <span>{todayLabel}</span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={isDark ? "Beralih ke mode terang" : "Beralih ke mode gelap"}
              title={isDark ? "Mode Terang" : "Mode Gelap"}
              className="rounded-lg size-9"
            >
              {isDark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
            </Button>

            <NotificationMenu currentUser={currentUser} />

            {canAccessPos && (
              <Button
                variant="outline"
                size="icon"
                asChild
                className="hidden rounded-lg sm:inline-flex size-9"
              >
                <Link href="/pos" aria-label="Buka terminal kasir">
                  <ShoppingCart className="size-4" />
                </Link>
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-lg border border-border bg-card p-1 sm:pl-1.5 sm:pr-2.5 transition-colors hover:bg-muted">
                  <Avatar className="size-8">
                    <AvatarFallback className="text-xs font-bold">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="hidden text-left md:block">
                    <p className="text-xs font-bold leading-tight text-foreground">
                      {currentUser?.name ?? "Pengguna"}
                    </p>
                    <p className="text-[10px] font-medium text-muted-foreground">
                      {roleLabel}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Akun Saya</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="cursor-pointer">
                    <User className="mr-2 size-4" />
                    Profil
                  </Link>
                </DropdownMenuItem>
                {canAccessSettings && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/settings" className="cursor-pointer">
                        <Settings className="mr-2 size-4" />
                        Pengaturan Sistem
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem
                  className="cursor-pointer text-destructive focus:text-destructive"
                  disabled={isPending}
                  onSelect={(event) => {
                    event.preventDefault();
                    logout();
                  }}
                >
                  <LogOut className="mr-2 size-4" />
                  {isPending ? "Keluar..." : "Keluar"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileNavOpen(false)}
          />

          {/* Drawer Content */}
          <div className="relative flex w-full max-w-xs flex-1 flex-col bg-card shadow-2xl border-r border-border">
            {/* Drawer Header */}
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2">
                <KadaiLockup variant={logoVariant} height={26} className="h-6 w-auto" />
                <span className="text-border">•</span>
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider font-sans">
                  {roleLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="size-10 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                aria-label="Tutup navigasi"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Navigation Sections */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {visibleSections.map((section) => (
                <div key={section.label} className="space-y-1.5">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-2">
                    {section.label}
                  </h4>
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const active = isActivePath(pathname, item.href);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setMobileNavOpen(false)}
                          className={cn(
                            "flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                            active
                              ? "bg-primary/10 text-primary font-bold border border-primary/20"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent"
                          )}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">
                  {currentUser?.name || "Staf"}
                </p>
                {currentUser?.storeName && (
                  <p className="text-[11px] font-medium text-muted-foreground truncate">
                    {currentUser.storeName}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-destructive hover:text-destructive min-h-10 px-2.5 shrink-0"
                onClick={() => {
                  setMobileNavOpen(false);
                  logout();
                }}
              >
                <LogOut className="size-3.5 mr-1" /> Keluar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
