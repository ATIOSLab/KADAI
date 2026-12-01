"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, type LucideIcon } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { TablePagination } from "@/components/shared/table-pagination";
import { cn } from "@/lib/utils";
import { TABLE_PAGE_SIZE_OPTIONS } from "@/lib/pagination";

export type SortDirection = "asc" | "desc";

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "center" | "right";
  sortable?: boolean;
  sortValue?: (row: T) => string | number | Date | null | undefined;
  headerClassName?: string;
  cellClassName?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  skeletonRows?: number;
  error?: string | null;
  onRetry?: () => void;
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  emptyActionHref?: string;
  isFiltered?: boolean;
  filteredEmptyTitle?: string;
  filteredEmptyDescription?: string;
  onResetFilters?: () => void;
  sortKey?: string;
  sortDir?: SortDirection;
  onSortChange?: (key: string, dir: SortDirection) => void;
  pagination?: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    itemLabel?: string;
    pageSizeOptions?: readonly number[];
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
  };
  minWidthClassName?: string;
  className?: string;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  skeletonRows = 6,
  error = null,
  onRetry,
  emptyIcon,
  emptyTitle = "Belum ada data",
  emptyDescription = "Data akan tampil di sini setelah ditambahkan.",
  emptyActionLabel,
  onEmptyAction,
  emptyActionHref,
  isFiltered = false,
  filteredEmptyTitle = "Tidak ada data yang cocok",
  filteredEmptyDescription = "Coba ubah kata kunci pencarian atau reset filter yang aktif.",
  onResetFilters,
  sortKey: controlledSortKey,
  sortDir: controlledSortDir,
  onSortChange,
  pagination,
  minWidthClassName = "min-w-[680px]",
  className,
  onRowClick,
}: DataTableProps<T>) {
  const [internalSortKey, setInternalSortKey] = useState<string>("");
  const [internalSortDir, setInternalSortDir] = useState<SortDirection>("asc");

  const activeSortKey = onSortChange ? controlledSortKey ?? "" : internalSortKey;
  const activeSortDir = onSortChange ? controlledSortDir ?? "asc" : internalSortDir;

  const handleSortClick = (col: DataTableColumn<T>) => {
    if (!col.sortable) return;
    const nextDir: SortDirection =
      activeSortKey === col.id && activeSortDir === "asc" ? "desc" : "asc";
    if (onSortChange) {
      onSortChange(col.id, nextDir);
    } else {
      setInternalSortKey(col.id);
      setInternalSortDir(nextDir);
    }
  };

  const sortedData = useMemo(() => {
    if (onSortChange || !activeSortKey) {
      return data;
    }
    const col = columns.find((c) => c.id === activeSortKey && c.sortValue);
    if (!col || !col.sortValue) {
      return data;
    }
    const getter = col.sortValue;
    return [...data].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      let cmp = 0;
      if (av instanceof Date && bv instanceof Date) {
        cmp = av.getTime() - bv.getTime();
      } else if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv), "id-ID", { numeric: true });
      }
      return activeSortDir === "asc" ? cmp : -cmp;
    });
  }, [data, columns, activeSortKey, activeSortDir, onSortChange]);

  const alignClass = (align?: "left" | "center" | "right") => {
    if (align === "right") return "text-right";
    if (align === "center") return "text-center";
    return "text-left";
  };

  if (error && !loading) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  return (
    <div className={cn("space-y-4", className)}>
      <Table className={minWidthClassName}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((col) => {
              const isSorted = activeSortKey === col.id;
              return (
                <TableHead
                  key={col.id}
                  aria-sort={
                    col.sortable
                      ? isSorted
                        ? activeSortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                      : undefined
                  }
                  className={cn(alignClass(col.align), col.headerClassName)}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => handleSortClick(col)}
                      className={cn(
                        "inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded px-1 -mx-1 py-0.5",
                        col.align === "right" && "ml-auto",
                        col.align === "center" && "mx-auto"
                      )}
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        activeSortDir === "asc" ? (
                          <ArrowUp className="size-3.5 text-primary" />
                        ) : (
                          <ArrowDown className="size-3.5 text-primary" />
                        )
                      ) : (
                        <ArrowUpDown className="size-3.5 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from({ length: skeletonRows }).map((_, rowIdx) => (
              <TableRow key={`skel-${rowIdx}`}>
                {columns.map((col) => (
                  <TableCell key={col.id} className={alignClass(col.align)}>
                    <Skeleton
                      className={cn(
                        "h-4 w-24",
                        col.align === "right" && "ml-auto",
                        col.align === "center" && "mx-auto"
                      )}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : sortedData.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="p-0">
                <EmptyState
                  icon={emptyIcon}
                  title={isFiltered ? filteredEmptyTitle : emptyTitle}
                  description={isFiltered ? filteredEmptyDescription : emptyDescription}
                  actionLabel={isFiltered && onResetFilters ? "Reset Filter" : emptyActionLabel}
                  onAction={isFiltered && onResetFilters ? onResetFilters : onEmptyAction}
                  actionHref={isFiltered ? undefined : emptyActionHref}
                />
              </TableCell>
            </TableRow>
          ) : (
            sortedData.map((row, index) => (
              <TableRow
                key={rowKey(row, index)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(onRowClick && "cursor-pointer")}
              >
                {columns.map((col) => (
                  <TableCell
                    key={col.id}
                    className={cn(
                      alignClass(col.align),
                      col.align === "right" && "tabular-nums",
                      col.cellClassName
                    )}
                  >
                    {col.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {pagination && !loading && pagination.totalItems > 0 && (
        <TablePagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          totalItems={pagination.totalItems}
          totalPages={pagination.totalPages}
          itemLabel={pagination.itemLabel}
          pageSizeOptions={pagination.pageSizeOptions ?? TABLE_PAGE_SIZE_OPTIONS}
          onPageChange={pagination.onPageChange}
          onPageSizeChange={pagination.onPageSizeChange}
        />
      )}
    </div>
  );
}
