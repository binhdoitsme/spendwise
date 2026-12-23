"use client";

import { useI18n } from "@/components/common/i18n";
import { CashbackCategoryDto } from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { CashbackMonthSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { ReportsApi } from "@/modules/reports/presentation/contracts/reports.api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { accountDetailLabels } from "../labels";
import { CashbackCategoriesCard } from "./cashback-categories-card";
import { CashbackMonthCard } from "./cashback-month-card";

export interface CreditCashbackSectionProps {
  accountId: string;
  month: string;
  initialSummary: CashbackMonthSummaryDto;
}

export function CreditCashbackSection({
  accountId,
  month,
  initialSummary,
}: CreditCashbackSectionProps) {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];
  const reportsApi = useMemo(() => new ReportsApi(), []);
  const accountApi = useMemo(() => new AccountApi(), []);

  const [summary, setSummary] = useState(initialSummary);
  const [categories, setCategories] = useState<CashbackCategoryDto[]>(() =>
    initialSummary.categories.map((category) => ({ ...category, accountId }))
  );
  // Bumped on every refetch so the editable rows remount and drop stale drafts.
  const [categoriesVersion, setCategoriesVersion] = useState(0);
  // The newest requested month; responses for anything older are dropped.
  const latestRequest = useRef(month);

  const applyCategories = useCallback((next: CashbackCategoryDto[]) => {
    setCategories(next);
    setCategoriesVersion((version) => version + 1);
  }, []);

  const applySummary = useCallback(
    (next: CashbackMonthSummaryDto) => {
      setSummary(next);
      applyCategories(
        next.categories.map((category) => ({ ...category, accountId }))
      );
    },
    [accountId, applyCategories]
  );

  // The page owns the month; refetch only when it leaves the loaded summary.
  // The state writes live in the promise callbacks, never synchronously in
  // the effect body.
  useEffect(() => {
    latestRequest.current = month;
    if (month === summary.month) return;
    const requested = month;
    reportsApi
      .getCashbackMonthSummary({ accountId, month: requested })
      .then((next) => {
        if (latestRequest.current !== requested) return;
        applySummary(next);
      })
      .catch(() => {
        if (latestRequest.current === requested) {
          toast.error(labels.summaryLoadFailed);
        }
      });
  }, [month, summary.month, accountId, reportsApi, applySummary, labels.summaryLoadFailed]);

  const loadSummary = async (nextMonth: string) => {
    latestRequest.current = nextMonth;
    try {
      const next = await reportsApi.getCashbackMonthSummary({
        accountId,
        month: nextMonth,
      });
      if (latestRequest.current !== nextMonth) return;
      applySummary(next);
    } catch {
      if (latestRequest.current === nextMonth) {
        toast.error(labels.summaryLoadFailed);
      }
    }
  };

  // After a category mutation both the categories table and the current
  // month's numbers are refetched, so a failed edit reverts its inputs.
  const refreshCurrent = async () => {
    try {
      const nextCategories = await accountApi.listCashbackCategories(accountId);
      applyCategories(nextCategories);
      await loadSummary(summary.month);
    } catch {
      toast.error(labels.summaryLoadFailed);
    }
  };

  return (
    <div className="space-y-6" aria-busy={month !== summary.month}>
      <CashbackMonthCard summary={summary} />
      <CashbackCategoriesCard
        accountId={accountId}
        categories={categories}
        categoriesVersion={categoriesVersion}
        onChanged={refreshCurrent}
      />
    </div>
  );
}
