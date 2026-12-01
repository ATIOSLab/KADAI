import * as React from "react";
import { type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  STAT_CARD_VARIANTS,
  statusColorClasses,
  type StatCardBadgeVariant,
} from "@/lib/status-colors";

export interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: LucideIcon;
  badge?: string;
  badgeVariant?: StatCardBadgeVariant;
  /** OPT-IN permukaan gelap untuk badge (mis. KDS cockpit gelap). Default `false`. */
  dark?: boolean;
  trend?: {
    value: string;
    isUp?: boolean;
    isGood?: boolean;
  };
  className?: string;
}

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  badge,
  badgeVariant = "neutral",
  dark = false,
  trend,
  className,
}: StatCardProps) {
  return (
    <Card className={cn("neo-card p-4 sm:p-5 flex flex-col justify-between transition-all hover:shadow-sm", className)}>
      <CardContent className="p-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
            {title}
          </span>
          {badge ? (
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] font-bold px-2 py-0.5 rounded-md",
                statusColorClasses(STAT_CARD_VARIANTS[badgeVariant], { dark })
              )}
            >
              {badge}
            </Badge>
          ) : Icon ? (
            <div className="size-8 rounded-lg bg-muted flex items-center justify-center text-foreground shrink-0">
              <Icon className="size-4" />
            </div>
          ) : null}
        </div>

        <div>
          <div className="text-xl sm:text-2xl font-black text-foreground tabular-nums tracking-tight">
            {value}
          </div>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5 leading-normal">
              {description}
            </p>
          )}
        </div>

        {trend && (
          <div className="pt-2 border-t border-border flex items-center gap-1.5 text-xs font-semibold">
            <span
              className={
                trend.isGood !== undefined
                  ? trend.isGood
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
              }
            >
              {trend.isUp ? "↑" : "↓"} {trend.value}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
