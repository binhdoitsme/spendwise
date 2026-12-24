import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { CashbackMonthSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { ReportsApi } from "@/modules/reports/presentation/contracts/reports.api";
import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { useCashback } from "./hooks";

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const summarySpy = jest.spyOn(ReportsApi.prototype, "getCashbackMonthSummary");
const categoriesSpy = jest.spyOn(
  AccountApi.prototype,
  "listCashbackCategories"
);

const summaryFor = (
  month: string,
  spent: number
): CashbackMonthSummaryDto => ({
  month,
  categories: [],
  currencies: [
    {
      currency: "VND",
      spent,
      cashback: 0,
      effective: spent,
      perCategory: [],
      transactions: [],
    },
  ],
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const renderCashback = (
  month: string,
  initial: CashbackMonthSummaryDto | undefined = summaryFor("2026-12", 100)
) =>
  renderHook(
    ({ month: nextMonth }: { month: string }) =>
      useCashback("acc-1", nextMonth, initial),
    { initialProps: { month } }
  );

beforeEach(() => {
  summarySpy.mockReset();
  categoriesSpy.mockReset();
  (toast.error as jest.Mock).mockClear();
});

describe("useCashback month sync", () => {
  it("does not refetch when the page month matches the loaded summary", () => {
    renderCashback("2026-12");
    expect(summarySpy).not.toHaveBeenCalled();
  });

  it("fetches and renders when the page month changes", async () => {
    summarySpy.mockResolvedValue(summaryFor("2026-11", 555));
    const { result, rerender } = renderCashback("2026-12");

    rerender({ month: "2026-11" });

    await waitFor(() =>
      expect(summarySpy).toHaveBeenCalledWith({
        accountId: "acc-1",
        month: "2026-11",
      })
    );
    await waitFor(() => expect(result.current.summary?.month).toBe("2026-11"));
  });

  it("ignores a late response for a month the user already left", async () => {
    const november = deferred<CashbackMonthSummaryDto>();
    summarySpy.mockReturnValueOnce(november.promise);
    const { result, rerender } = renderCashback("2026-12");

    rerender({ month: "2026-11" }); // request November
    rerender({ month: "2026-12" }); // back to the loaded month

    await act(async () => {
      november.resolve(summaryFor("2026-11", 555));
      await november.promise;
    });

    expect(result.current.summary?.month).toBe("2026-12");
  });

  it("ignores an older response when a newer month was requested", async () => {
    const november = deferred<CashbackMonthSummaryDto>();
    const january = deferred<CashbackMonthSummaryDto>();
    summarySpy
      .mockReturnValueOnce(november.promise)
      .mockReturnValueOnce(january.promise);
    const { result, rerender } = renderCashback("2026-12");

    rerender({ month: "2026-11" });
    rerender({ month: "2027-01" });

    await act(async () => {
      january.resolve(summaryFor("2027-01", 777));
      await january.promise;
    });
    expect(result.current.summary?.month).toBe("2027-01");

    await act(async () => {
      november.resolve(summaryFor("2026-11", 555));
      await november.promise;
    });
    expect(result.current.summary?.month).toBe("2027-01");
  });

  it("toasts when the fetch fails", async () => {
    summarySpy.mockRejectedValueOnce(new Error("boom"));
    const { rerender } = renderCashback("2026-12");

    rerender({ month: "2026-11" });

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not load cashback summary")
    );
  });

  it("does nothing without an initial summary", async () => {
    const { result } = renderHook(() =>
      useCashback("acc-1", "2026-12", undefined)
    );

    expect(summarySpy).not.toHaveBeenCalled();
    expect(result.current.summary).toBeUndefined();
    expect(result.current.categories).toEqual([]);
    expect(result.current.isLoading).toBe(false);

    await act(async () => {
      await result.current.refreshCurrent();
    });
    expect(categoriesSpy).not.toHaveBeenCalled();
  });

  it("reports loading while the picked month has not loaded yet", async () => {
    const november = deferred<CashbackMonthSummaryDto>();
    summarySpy.mockReturnValueOnce(november.promise);
    const { result, rerender } = renderCashback("2026-12");

    expect(result.current.isLoading).toBe(false);
    rerender({ month: "2026-11" });
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      november.resolve(summaryFor("2026-11", 555));
      await november.promise;
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });
});

describe("useCashback refreshCurrent", () => {
  it("refetches categories and the loaded month's summary", async () => {
    const category = {
      id: "c1",
      accountId: "acc-1",
      name: "Dining",
      rateBps: 1000,
      isDefault: true,
    };
    const updatedSummary: CashbackMonthSummaryDto = {
      ...summaryFor("2026-12", 300),
      categories: [
        {
          id: "c1",
          name: "Dining",
          rateBps: 1000,
          isDefault: true,
        },
      ],
    };
    categoriesSpy.mockResolvedValueOnce([category]);
    summarySpy.mockResolvedValueOnce(updatedSummary);
    const { result } = renderCashback("2026-12");
    const initialVersion = result.current.categoriesVersion;

    await act(async () => {
      await result.current.refreshCurrent();
    });

    expect(categoriesSpy).toHaveBeenCalledWith("acc-1");
    expect(summarySpy).toHaveBeenCalledWith({
      accountId: "acc-1",
      month: "2026-12",
    });
    expect(result.current.summary).toEqual(updatedSummary);
    expect(result.current.categories).toEqual([category]);
    expect(result.current.categoriesVersion).toBeGreaterThan(initialVersion);
  });

  it("toasts when the refresh fails", async () => {
    categoriesSpy.mockRejectedValueOnce(new Error("boom"));
    const { result } = renderCashback("2026-12");

    await act(async () => {
      await result.current.refreshCurrent();
    });

    expect(toast.error).toHaveBeenCalledWith("Could not load cashback summary");
  });
});
