"use client";

import type { ReactNode } from "react";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { ChartFrame } from "@/components/dashboard/chart-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import type { PaymentDistributionData } from "@/types";
import { KADAI_CHART_THEME } from "@/lib/chart-theme";

interface PaymentChartProps {
  data: PaymentDistributionData[];
  description: string;
  filter: ReactNode;
  loading?: boolean;
}

export function PaymentChart({
  data,
  description,
  filter,
  loading = false,
}: PaymentChartProps) {
  return (
    <ChartFrame
      title="Metode Pembayaran"
      description={description}
      filter={filter}
    >
      <div className="h-[300px] w-full min-w-0">
          {loading ? (
            <Skeleton className="h-full w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={300} minWidth={0}>
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="var(--card, #FFFFFF)"
                  strokeWidth={2}
                >
                  {data.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={
                        entry.color === "#020617" || entry.color === "#0F172A"
                          ? "#475569"
                          : entry.color
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={KADAI_CHART_THEME.tooltipStyle}
                  formatter={(value) => [
                    formatCurrency(Number(value ?? 0)),
                    "Penjualan",
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12, fontWeight: 600 }}
                  iconType="circle"
                  formatter={(value) => (
                    <span className="text-foreground">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
      </div>
    </ChartFrame>
  );
}
