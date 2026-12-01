"use client";

import type { ReactNode } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface TableToolbarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchAriaLabel?: string;
  children?: ReactNode;
  activeFilterCount?: number;
  onResetFilters?: () => void;
  resetLabel?: string;
  className?: string;
}

export function TableToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Cari data...",
  searchAriaLabel,
  children,
  activeFilterCount = 0,
  onResetFilters,
  resetLabel = "Reset Filter",
  className,
}: TableToolbarProps) {
  const hasSearch = typeof searchValue === "string" && Boolean(searchValue.trim());
  const showReset = Boolean(onResetFilters && (hasSearch || activeFilterCount > 0));

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-0">
        {onSearchChange !== undefined && (
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchAriaLabel ?? searchPlaceholder}
              className="h-10 pl-9 pr-9 text-sm bg-card"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        )}

        {children}
      </div>

      {showReset && (
        <div className="flex items-center gap-2 shrink-0">
          {activeFilterCount > 0 && (
            <Badge variant="amber" className="text-[11px]">
              {activeFilterCount} filter aktif
            </Badge>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="h-9 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            {resetLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
