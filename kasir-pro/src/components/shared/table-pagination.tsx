"use client";

import { useId, useState, type FormEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  clampPage,
  parsePageInput,
  TABLE_PAGE_SIZE_OPTIONS,
} from "@/lib/pagination";

type PaginationToken = number | "ellipsis";

interface TablePaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  itemLabel?: string;
  className?: string;
  pageSizeOptions?: readonly number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

function buildPageTokens(page: number, totalPages: number): PaginationToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const visiblePages = new Set([
    1,
    totalPages,
    page - 1,
    page,
    page + 1,
  ]);

  const sortedPages = Array.from(visiblePages)
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((left, right) => left - right);

  const tokens: PaginationToken[] = [];

  sortedPages.forEach((value, index) => {
    const previous = sortedPages[index - 1];

    if (previous && value - previous > 1) {
      tokens.push("ellipsis");
    }

    tokens.push(value);
  });

  return tokens;
}

export function TablePagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  itemLabel = "data",
  className,
  pageSizeOptions = TABLE_PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  const [jumpValue, setJumpValue] = useState("");
  const jumpInputId = useId();

  if (totalItems <= 0) {
    return null;
  }

  const safeTotalPages = Math.max(1, totalPages);
  const safePage = clampPage(page, safeTotalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);
  const pageTokens = buildPageTokens(safePage, safeTotalPages);

  const resolvedOptions = pageSizeOptions.includes(pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pageSize].sort((a, b) => a - b);

  const handleJumpSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const targetPage = parsePageInput(jumpValue, safeTotalPages);
    if (targetPage !== null) {
      onPageChange(targetPage);
    }
    setJumpValue("");
  };

  return (
    <nav
      aria-label="Navigasi halaman tabel"
      className={cn(
        "flex flex-col gap-3 border-t border-border pt-4 lg:flex-row lg:items-center lg:justify-between",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-medium text-text-muted">
            Baris per halaman
          </span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => onPageSizeChange(Number(value))}
          >
            <SelectTrigger
              aria-label="Pilih jumlah baris per halaman"
              className="h-9 w-[82px] rounded-lg"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {resolvedOptions.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <p className="text-xs sm:text-sm font-medium text-text-muted tabular-nums">
          Menampilkan <span className="font-semibold text-foreground">{startItem}–{endItem}</span> dari{" "}
          <span className="font-semibold text-foreground">{totalItems}</span> {itemLabel}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 w-9 px-0 hidden sm:inline-flex"
            aria-label="Halaman pertama"
            title="Halaman pertama"
            disabled={safePage <= 1}
            onClick={() => onPageChange(1)}
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 px-2.5"
            aria-label="Halaman sebelumnya"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Sebelumnya</span>
          </Button>

          <div className="flex items-center gap-1">
            {pageTokens.map((token, index) =>
              token === "ellipsis" ? (
                <span
                  key={`ellipsis-${index}`}
                  className="flex h-9 w-7 items-center justify-center text-text-muted"
                  aria-hidden="true"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </span>
              ) : (
                <Button
                  key={token}
                  type="button"
                  variant={token === safePage ? "outline" : "ghost"}
                  size="sm"
                  aria-label={`Halaman ${token}`}
                  aria-current={token === safePage ? "page" : undefined}
                  className={cn(
                    "h-9 min-w-9 px-2 tabular-nums",
                    token === safePage &&
                      "border-primary/40 bg-primary/10 text-primary font-bold"
                  )}
                  onClick={() => onPageChange(token)}
                >
                  {token}
                </Button>
              )
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 px-2.5"
            aria-label="Halaman berikutnya"
            disabled={safePage >= safeTotalPages}
            onClick={() => onPageChange(safePage + 1)}
          >
            <span className="hidden sm:inline">Berikutnya</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 w-9 px-0 hidden sm:inline-flex"
            aria-label="Halaman terakhir"
            title="Halaman terakhir"
            disabled={safePage >= safeTotalPages}
            onClick={() => onPageChange(safeTotalPages)}
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>

        {safeTotalPages > 1 && (
          <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5 pl-1 border-l border-border">
            <label htmlFor={jumpInputId} className="text-xs font-medium text-text-muted whitespace-nowrap">
              Ke hal.
            </label>
            <Input
              id={jumpInputId}
              type="number"
              inputMode="numeric"
              min={1}
              max={safeTotalPages}
              placeholder={String(safePage)}
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value)}
              aria-label={`Loncat ke halaman 1 sampai ${safeTotalPages}`}
              className="h-9 w-16 px-2 text-center text-xs tabular-nums"
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="h-9 px-2.5 text-xs"
              disabled={!jumpValue.trim()}
            >
              Buka
            </Button>
          </form>
        )}
      </div>
    </nav>
  );
}
