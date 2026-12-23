"use client";

import { useI18n } from "@/components/common/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  CashbackMonthSummaryDto,
  CashbackTransactionDto,
} from "@/modules/reports/application/dto/dtos.types";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { accountDetailLabels } from "../labels";

export interface CashbackMonthCardProps {
  summary: CashbackMonthSummaryDto;
  onMonthChange: (month: string) => void;
}

export function CashbackMonthCard({
  summary,
  onMonthChange,
}: CashbackMonthCardProps) {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];

  const month = DateTime.fromFormat(summary.month, "yyyy-MM", { zone: "utc" });
  const monthLabel = month
    .setLocale(language)
    .toLocaleString({ month: "long", year: "numeric" });

  const money = (amount: number, currency: string) =>
    new Intl.NumberFormat(language === "vi" ? "vi-VN" : "en-US", {
      style: "currency",
      currency,
    }).format(amount);

  const shiftMonth = (delta: number) =>
    onMonthChange(month.plus({ months: delta }).toFormat("yyyy-MM"));

  const renderPill = (transaction: CashbackTransactionDto, currency: string) => {
    const type = transaction.type.toUpperCase();
    if (transaction.categoryId !== undefined) {
      const categoryName = summary.categories.find(
        (category) => category.id === transaction.categoryId
      )?.name;
      if (transaction.cashbackAmount > 0) {
        return (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-600/30 bg-emerald-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-emerald-700">
            +{money(transaction.cashbackAmount, currency)}
            {categoryName && (
              <span className="font-medium opacity-80">· {categoryName}</span>
            )}
            {transaction.fromDefault && (
              <span className="font-medium opacity-80">
                {labels.defaultPillSuffix}
              </span>
            )}
          </span>
        );
      }
      if (transaction.capped) {
        return (
          <span className="inline-flex items-center rounded-full border border-amber-600/30 bg-amber-50 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-amber-700">
            {labels.cappedPill}
          </span>
        );
      }
      // A matched expense can earn zero without hitting a cap (a 0% rate);
      // do not label that as capped.
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
          {money(transaction.cashbackAmount, currency)}
          {categoryName && <span className="opacity-80">· {categoryName}</span>}
        </span>
      );
    }
    if (type === "EXPENSE") {
      return (
        <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted-foreground">
          {labels.noCashbackPill}
        </span>
      );
    }
    return null;
  };

  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>{labels.cashback}</CardTitle>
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
      </CardHeader>
      <Separator />
      <CardContent className="space-y-6">
        {summary.currencies.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">
            {labels.noCashbackTransactions}
          </p>
        ) : (
          summary.currencies.map((group) => (
            <div key={group.currency} className="space-y-4">
              <div className="grid overflow-hidden rounded-xl border sm:grid-cols-3">
                <div className="flex flex-col gap-1 border-b p-4 sm:border-r sm:border-b-0">
                  <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {labels.spentOnCard}
                  </span>
                  <span className="text-xl font-bold tabular-nums">
                    {money(group.spent, group.currency)}
                  </span>
                </div>
                <div className="flex flex-col gap-1 border-b p-4 sm:border-r sm:border-b-0">
                  <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {labels.cashbackEarned}
                  </span>
                  <span className="text-xl font-bold tabular-nums text-emerald-600">
                    −{money(group.cashback, group.currency)}
                  </span>
                </div>
                <div className="flex flex-col gap-1 bg-emerald-50 p-4 dark:bg-emerald-950/30">
                  <span className="text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
                    {labels.effectiveCost}
                  </span>
                  <span className="text-2xl font-bold tabular-nums text-emerald-700">
                    {money(group.effective, group.currency)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {labels.earnedByCategory}
                </p>
                <div className="flex flex-col gap-2.5">
                  {summary.categories.map((category) => {
                    const entry = group.perCategory.find(
                      (item) => item.categoryId === category.id
                    );
                    const earned = entry?.earned ?? 0;
                    const capped = entry?.capped ?? false;
                    const progress =
                      category.capPerMonth && category.capPerMonth > 0
                        ? Math.min(100, (earned / category.capPerMonth) * 100)
                        : 0;
                    return (
                      <div
                        key={category.id}
                        className="flex flex-col gap-1.5 border-t border-dashed pt-2.5 first:border-t-0 first:pt-0"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-4">
                          <span className="inline-flex flex-wrap items-center gap-1.5 text-sm font-medium">
                            {category.name}
                            {category.isDefault && (
                              <Badge variant="secondary">
                                {labels.defaultBadge}
                              </Badge>
                            )}
                            <span className="font-normal text-muted-foreground tabular-nums">
                              {category.rateBps / 100}%
                            </span>
                          </span>
                          <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
                            {money(earned, group.currency)}
                          </span>
                        </div>
                        {category.capPerMonth !== undefined && (
                          <div className="flex items-center gap-2.5">
                            <Progress
                              value={progress}
                              className={cn(
                                "h-1.5 flex-1 bg-muted",
                                capped
                                  ? "[&>[data-slot=progress-indicator]]:bg-amber-500"
                                  : "[&>[data-slot=progress-indicator]]:bg-emerald-600"
                              )}
                            />
                            <span
                              className={cn(
                                "text-xs whitespace-nowrap tabular-nums",
                                capped
                                  ? "font-semibold text-amber-600"
                                  : "text-muted-foreground"
                              )}
                            >
                              {capped
                                ? labels.capReached
                                : labels.ofCap.replace(
                                    "{cap}",
                                    money(
                                      category.capPerMonth,
                                      group.currency
                                    )
                                  )}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {group.transactions.length > 0 && (
                <div className="flex flex-col">
                  {group.transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex items-center justify-between gap-4 border-t py-2.5 first:border-t-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {transaction.title}
                        </p>
                        <p className="text-xs text-muted-foreground lowercase">
                          {transaction.type}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
                          {money(transaction.amount, group.currency)}
                        </span>
                        {renderPill(transaction, group.currency)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
