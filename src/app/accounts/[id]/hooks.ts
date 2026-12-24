import { useI18n } from "@/components/common/i18n";
import { CashbackCategoryDto } from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { CashbackMonthSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { ReportsApi } from "@/modules/reports/presentation/contracts/reports.api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { accountDetailLabels } from "./labels";

export interface UseCashbackResult {
  summary?: CashbackMonthSummaryDto;
  categories: CashbackCategoryDto[];
  categoriesVersion: number;
  isLoading: boolean;
  refreshCurrent: () => Promise<void>;
}

/**
 * The account page's cashback state: the month summary (kept in step with
 * the page's picked month) and the card's categories (refetched after
 * edits). `initialSummary` comes from the server page; without it (non-credit
 * accounts) the hook does nothing.
 */
export function useCashback(
  accountId: string,
  month: string,
  initialSummary?: CashbackMonthSummaryDto
): UseCashbackResult {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];
  const reportsApi = useMemo(() => new ReportsApi(), []);
  const accountApi = useMemo(() => new AccountApi(), []);

  const [summary, setSummary] = useState(initialSummary);
  const [categories, setCategories] = useState<CashbackCategoryDto[]>(() =>
    (initialSummary?.categories ?? []).map((category) => ({
      ...category,
      accountId,
    }))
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
    if (!initialSummary || month === summary?.month) return;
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
  }, [
    initialSummary,
    month,
    summary?.month,
    accountId,
    reportsApi,
    applySummary,
    labels.summaryLoadFailed,
  ]);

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
    if (!initialSummary) return;
    try {
      const nextCategories = await accountApi.listCashbackCategories(accountId);
      applyCategories(nextCategories);
      await loadSummary(summary?.month ?? month);
    } catch {
      toast.error(labels.summaryLoadFailed);
    }
  };

  const isLoading = initialSummary !== undefined && month !== summary?.month;

  return {
    summary,
    categories,
    categoriesVersion,
    isLoading,
    refreshCurrent,
  };
}
