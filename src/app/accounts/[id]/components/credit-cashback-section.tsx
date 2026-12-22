"use client";

import { useI18n } from "@/components/common/i18n";
import { CashbackCategoryDto } from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { CashbackMonthSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { ReportsApi } from "@/modules/reports/presentation/contracts/reports.api";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { accountDetailLabels } from "../labels";
import { CashbackCategoriesCard } from "./cashback-categories-card";
import { CashbackMonthCard } from "./cashback-month-card";

export interface CreditCashbackSectionProps {
  accountId: string;
  initialSummary: CashbackMonthSummaryDto;
}

export function CreditCashbackSection({
  accountId,
  initialSummary,
}: CreditCashbackSectionProps) {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];
  const reportsApi = useMemo(() => new ReportsApi(), []);
  const accountApi = useMemo(() => new AccountApi(), []);

  const [month, setMonth] = useState(initialSummary.month);
  const [summary, setSummary] = useState(initialSummary);
  const [categories, setCategories] = useState<CashbackCategoryDto[]>(() =>
    initialSummary.categories.map((category) => ({ ...category, accountId }))
  );
  // Bumped on every refetch so the editable rows remount and drop stale drafts.
  const [categoriesVersion, setCategoriesVersion] = useState(0);
  const [loading, setLoading] = useState(false);

  const applyCategories = (next: CashbackCategoryDto[]) => {
    setCategories(next);
    setCategoriesVersion((version) => version + 1);
  };

  const loadSummary = async (nextMonth: string) => {
    setLoading(true);
    try {
      const next = await reportsApi.getCashbackMonthSummary({
        accountId,
        month: nextMonth,
      });
      setMonth(next.month);
      setSummary(next);
      applyCategories(
        next.categories.map((category) => ({ ...category, accountId }))
      );
    } catch {
      toast.error(labels.summaryLoadFailed);
    } finally {
      setLoading(false);
    }
  };

  // After a category mutation both the categories table and the current
  // month's numbers are refetched, so a failed edit reverts its inputs.
  const refreshCurrent = async () => {
    try {
      const [, nextCategories] = await Promise.all([
        loadSummary(month),
        accountApi.listCashbackCategories(accountId),
      ]);
      applyCategories(nextCategories);
    } catch {
      toast.error(labels.summaryLoadFailed);
    }
  };

  return (
    <div className="space-y-6" aria-busy={loading}>
      <CashbackMonthCard summary={summary} onMonthChange={loadSummary} />
      <CashbackCategoriesCard
        accountId={accountId}
        categories={categories}
        categoriesVersion={categoriesVersion}
        onChanged={refreshCurrent}
      />
    </div>
  );
}
