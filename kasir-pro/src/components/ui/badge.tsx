import * as React from "react";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import {
  BADGE_VARIANTS,
  statusColorClasses,
  type BadgeVariantName,
} from "@/lib/status-colors";

/**
 * Kelas warna tiap varian diambil dari sumber kebenaran tunggal
 * (`@/lib/status-colors`). Badge tetap memakai permukaan terang + gelap
 * sekaligus supaya tampilan mode gelap tidak berubah dari sebelumnya.
 */
const badgeVariantClasses: Record<BadgeVariantName, string> = {
  default: statusColorClasses(BADGE_VARIANTS.default, { dark: true }),
  secondary: statusColorClasses(BADGE_VARIANTS.secondary, { dark: true }),
  success: statusColorClasses(BADGE_VARIANTS.success, { dark: true }),
  warning: statusColorClasses(BADGE_VARIANTS.warning, { dark: true }),
  danger: statusColorClasses(BADGE_VARIANTS.danger, { dark: true }),
  amber: statusColorClasses(BADGE_VARIANTS.amber, { dark: true }),
  ember: statusColorClasses(BADGE_VARIANTS.ember, { dark: true }),
  outline: statusColorClasses(BADGE_VARIANTS.outline, { dark: true }),
  muted: statusColorClasses(BADGE_VARIANTS.muted, { dark: true }),
};

const badgeVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap neo-badge transition-colors text-xs font-semibold rounded-lg",
  {
    variants: {
      variant: badgeVariantClasses,
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
