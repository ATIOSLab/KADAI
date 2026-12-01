import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  icon?: LucideIcon;
  children?: React.ReactNode;
  className?: string;
  /**
   * Tema untuk permukaan GELAP (mis. KDS cockpit `bg-slate-950`).
   * Saat true, judul/deskripsi/kotak-ikon disesuaikan agar tetap kontras.
   * Default false → kelas kanonik lama persis tak berubah.
   */
  dark?: boolean;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  icon: Icon,
  children,
  className,
  dark = false,
}: PageHeaderProps) {
  return (
    <div
      data-page-header=""
      className={cn(
        "mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="flex items-start sm:items-center gap-3">
        {Icon && (
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card shadow-xs",
              dark && "border-white/10 bg-white/[0.04]"
            )}
          >
            <Icon className="h-5 w-5 text-primary" />
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p
              className={cn(
                "text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground",
                dark && "text-slate-400"
              )}
            >
              {eyebrow}
            </p>
          )}
          <h1
            className={cn(
              "text-2xl font-bold tracking-tight lg:text-3xl text-slate-950 dark:text-white",
              dark && "text-white"
            )}
            style={{ fontFamily: "var(--font-heading)" }}
          >
            {title}
          </h1>
          {description && (
            <p
              className={cn(
                "mt-1 text-sm font-medium text-text-muted",
                dark && "text-slate-400"
              )}
            >
              {description}
            </p>
          )}
        </div>
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {children}
        </div>
      )}
    </div>
  );
}
