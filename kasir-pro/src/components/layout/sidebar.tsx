"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { LogOut, UserRound } from "lucide-react";
import { isActivePath, navigationSections } from "@/components/layout/navigation";
import { getDefaultPathForRole } from "@/lib/rbac";
import { useLogout } from "@/hooks/use-logout";
import { cn } from "@/lib/utils";
import type { ClientSessionUser } from "@/hooks/use-session-user";
import { KadaiLogoMark, KadaiLockup } from "@/components/shared/kadai-logo";

interface SidebarProps {
  collapsed: boolean;
  currentUser: ClientSessionUser | null;
}

export function Sidebar({ collapsed, currentUser }: SidebarProps) {
  const pathname = usePathname();
  const { logout, isPending } = useLogout();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const logoVariant = mounted && resolvedTheme === "dark" ? "on-dark" : "on-light";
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
  const homeHref = getDefaultPathForRole(currentUser?.role);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 border-r border-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex",
        collapsed ? "w-16" : "w-64"
      )}
      data-collapsed={collapsed}
    >
      <div className="flex h-full w-full flex-col">
        <div className="flex h-14 items-center gap-2 border-b border-border px-3">
          <Link
            href={homeHref}
            className={cn(
              "flex min-h-10 min-w-0 flex-1 items-center gap-2.5",
              collapsed && "justify-center"
            )}
          >
            {collapsed ? (
              <KadaiLogoMark size={28} variant={logoVariant} className="shrink-0" />
            ) : (
              <KadaiLockup variant={logoVariant} height={28} priority className="h-7 w-auto" />
            )}
          </Link>
        </div>

        <nav className="neo-scrollbar flex-1 overflow-y-auto px-2 py-3">
          <div className="space-y-4">
            {visibleSections.map((section) => (
              <div key={section.label} className="space-y-1.5">
                {!collapsed && (
                  <p className="px-2 text-xs font-medium text-muted-foreground">
                    {section.label}
                  </p>
                )}

                {section.items.map((item) => {
                  const active = isActivePath(pathname, item.href);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center gap-2 rounded-md px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                        active
                          ? "bg-primary/10 text-primary font-semibold border border-primary/15 shadow-2xs"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground border border-transparent",
                        collapsed && "justify-center"
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", active && "text-primary")} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </nav>

        <div className="border-t border-border p-2">
          <div
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-2",
              collapsed && "justify-center"
            )}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-accent">
              <UserRound className="size-4" />
            </span>
            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {currentUser?.name?.split('(')[0]?.trim() ?? "Pengguna"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {roleLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  disabled={isPending}
                  className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  aria-label={isPending ? "Sedang keluar" : "Keluar"}
                >
                  <LogOut className="size-4" />
                </button>
              </>
            )}
          </div>

        </div>
      </div>
    </aside>
  );
}
