"use client";

import { useI18n } from "@/components/common/i18n";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { accountDetailLabels } from "../labels";

export interface MonthPickerProps {
  month: string; // yyyy-MM
  onMonthChange: (month: string) => void;
}

export function MonthPicker({ month, onMonthChange }: MonthPickerProps) {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];

  const parsed = DateTime.fromFormat(month, "yyyy-MM", { zone: "utc" });
  const monthLabel = parsed
    .setLocale(language)
    .toLocaleString({ month: "long", year: "numeric" });

  const shiftMonth = (delta: number) =>
    onMonthChange(parsed.plus({ months: delta }).toFormat("yyyy-MM"));

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border bg-card p-0.5">
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        aria-label={labels.previousMonth}
        onClick={() => shiftMonth(-1)}
      >
        <ChevronLeft />
      </Button>
      <span className="min-w-32 px-2 text-center text-sm font-semibold whitespace-nowrap">
        {monthLabel}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        aria-label={labels.nextMonth}
        onClick={() => shiftMonth(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
