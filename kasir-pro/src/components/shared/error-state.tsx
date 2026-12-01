"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
  className?: string;
}

export function ErrorState({
  title = "Gagal memuat data",
  message,
  onRetry,
  retryLabel = "Coba Lagi",
  compact = false,
  className,
}: ErrorStateProps) {
  if (compact) {
    return (
      <div
        role="alert"
        className={cn(
          "flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-100 sm:flex-row sm:items-center sm:justify-between",
          className
        )}
      >
        <div className="flex items-start gap-2.5 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <div>
            <p className="font-bold">{title}</p>
            <p className="text-xs font-medium text-rose-800 dark:text-rose-200">{message}</p>
          </div>
        </div>
        {onRetry ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="min-h-9 shrink-0 border-rose-300 bg-card text-rose-800 hover:bg-rose-100 dark:border-rose-500/40 dark:text-rose-200 dark:hover:bg-rose-950/60"
          >
            <RefreshCw className="size-3.5" />
            {retryLabel}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-rose-200/80 bg-rose-50/60 px-6 py-12 text-center dark:border-rose-500/30 dark:bg-rose-950/30",
        className
      )}
    >
      <div className="mb-3 flex size-12 items-center justify-center rounded-xl border border-rose-200 bg-card text-rose-600 shadow-2xs dark:border-rose-500/30 dark:text-rose-400">
        <AlertCircle className="size-6" />
      </div>
      <h3 className="text-base font-bold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-sm font-medium text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button type="button" variant="outline" onClick={onRetry} className="mt-5">
          <RefreshCw className="size-4" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
