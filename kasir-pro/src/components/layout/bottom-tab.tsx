"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getBottomTabsForRole, isActivePath, isNavItemVisible } from "@/components/layout/navigation";
import { cn } from "@/lib/utils";
import type { ClientSessionUser } from "@/hooks/use-session-user";

interface BottomTabProps {
  currentUser: ClientSessionUser | null;
}

export function BottomTab({ currentUser }: BottomTabProps) {
  const pathname = usePathname();

  // Suppress floating bottom tab on dedicated fullscreen workstations (KDS & POS)
  // or while user session is not yet loaded.
  if (!currentUser || pathname.startsWith("/kds") || pathname.startsWith("/pos")) {
    return null;
  }

  const visibleTabs = getBottomTabsForRole(currentUser.role).filter((item) =>
    isNavItemVisible(item, currentUser)
  );

  if (visibleTabs.length === 0) {
    return null;
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 md:hidden border-t border-border bg-card/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]">
      <div className="px-2 py-1">
        <div
          className="grid items-center gap-1"
          style={{
            gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))`,
          }}
        >
          {visibleTabs.map((tab) => {
            const isActive = isActivePath(pathname, tab.href);
            const Icon = tab.icon;

            if (tab.href === "/pos") {
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className="flex min-h-10 flex-col items-center gap-0.5 py-0.5"
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-xl transition-all",
                      isActive
                        ? "bg-primary text-white shadow-md shadow-primary/25 ring-2 ring-primary/20 scale-105"
                        : "bg-primary/90 text-white shadow-xs hover:bg-primary"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={cn(
                      "text-[10px]",
                      isActive ? "font-bold text-primary" : "font-medium text-muted-foreground"
                    )}
                  >
                    {tab.shortLabel}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex min-h-10 flex-col items-center gap-0.5 rounded-xl px-2 py-1 transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span className="text-[10px] font-semibold">{tab.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
