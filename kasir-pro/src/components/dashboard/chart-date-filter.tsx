"use client";

import { Input } from "@/components/ui/input";
import { toLocalIsoDate } from "@/lib/business-day";

interface DateRangeFilterProps {
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  showPresets?: boolean;
}

interface WeekRangeFilterProps {
  anchorDate: string;
  startDate: string;
  endDate: string;
  onAnchorDateChange: (value: string) => void;
}

function getPresetRange(days: number | "month"): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date(end);
  if (days === "month") {
    start.setDate(1);
  } else {
    start.setDate(end.getDate() - (days - 1));
  }
  return {
    startDate: toLocalIsoDate(start),
    endDate: toLocalIsoDate(end),
  };
}

function formatShortIdDate(iso: string): string {
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function ChartDateRangeFilter({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  showPresets = true,
}: DateRangeFilterProps) {
  const presets = [
    { label: "7H", value: 7 as const },
    { label: "30H", value: 30 as const },
    { label: "Bulan Ini", value: "month" as const },
  ];

  const applyPreset = (val: number | "month") => {
    const next = getPresetRange(val);
    onStartDateChange(next.startDate);
    onEndDateChange(next.endDate);
  };

  return (
    <div className="flex flex-col gap-2 items-start">
      {showPresets ? (
        <div className="flex flex-wrap items-center gap-1">
          {presets.map((preset) => {
            const range = getPresetRange(preset.value);
            const active =
              range.startDate === startDate && range.endDate === endDate;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.value)}
                className={`min-h-7 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold text-muted-foreground">Dari</span>
          <Input
            type="date"
            aria-label="Tanggal mulai"
            value={startDate}
            max={endDate}
            onChange={(event) => onStartDateChange(event.target.value)}
            className="h-9 text-xs bg-card w-[144px] sm:w-[150px]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold text-muted-foreground">Sampai</span>
          <Input
            type="date"
            aria-label="Tanggal akhir"
            value={endDate}
            min={startDate}
            onChange={(event) => onEndDateChange(event.target.value)}
            className="h-9 text-xs bg-card w-[144px] sm:w-[150px]"
          />
        </div>
      </div>
    </div>
  );
}

export function ChartWeekFilter({
  anchorDate,
  startDate,
  endDate,
  onAnchorDateChange,
}: WeekRangeFilterProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Input
        type="date"
        aria-label="Pilih tanggal referensi mingguan"
        value={anchorDate}
        onChange={(event) => onAnchorDateChange(event.target.value)}
        className="h-9 text-xs bg-card w-[152px]"
      />
      <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
        {formatShortIdDate(startDate)} – {formatShortIdDate(endDate)}
      </span>
    </div>
  );
}
