import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  STATUS_TONES,
  statusColorClasses,
  type StatusTone,
} from "@/lib/status-colors";

/** Tone status seragam; tipe & warnanya didefinisikan di `@/lib/status-colors`. */
export type { StatusTone };

interface StatusBadgeProps {
  tone?: StatusTone;
  /** OPT-IN permukaan gelap (mis. KDS cockpit gelap). Default `false` → tampilan tak berubah. */
  dark?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Badge status seragam untuk seluruh modul (platform, tenant, billing). */
export function StatusBadge({
  tone = "neutral",
  dark = false,
  className,
  children,
}: StatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(statusColorClasses(STATUS_TONES[tone], { dark }), className)}
    >
      {children}
    </Badge>
  );
}

/** Tone standar untuk status akun owner. */
export function ownerStatusTone(isActive: boolean): StatusTone {
  return isActive ? "success" : "danger";
}
