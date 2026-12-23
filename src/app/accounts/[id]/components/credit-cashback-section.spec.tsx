import { I18nProvider } from "@/components/common/i18n";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { CashbackMonthSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { ReportsApi } from "@/modules/reports/presentation/contracts/reports.api";
import { render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { CreditCashbackSection } from "./credit-cashback-section";

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const summarySpy = jest.spyOn(
  ReportsApi.prototype,
  "getCashbackMonthSummary"
);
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

const renderSection = (
  month: string,
  initial: CashbackMonthSummaryDto = summaryFor("2026-12", 100)
) => {
  const ui = (nextMonth: string) => (
    <I18nProvider language="en">
      <CreditCashbackSection
        accountId="acc-1"
        month={nextMonth}
        initialSummary={initial}
      />
    </I18nProvider>
  );
  const result = render(ui(month));
  return {
    ...result,
    rerenderMonth: (nextMonth: string) => result.rerender(ui(nextMonth)),
  };
};

beforeEach(() => {
  summarySpy.mockReset();
  categoriesSpy.mockReset();
});

describe("CreditCashbackSection month sync", () => {
  it("does not refetch when the page month matches the loaded summary", () => {
    renderSection("2026-12");
    expect(summarySpy).not.toHaveBeenCalled();
  });

  it("fetches and renders when the page month changes", async () => {
    summarySpy.mockResolvedValue(summaryFor("2026-11", 555));
    const { rerenderMonth } = renderSection("2026-12");

    rerenderMonth("2026-11");

    await waitFor(() =>
      expect(summarySpy).toHaveBeenCalledWith({
        accountId: "acc-1",
        month: "2026-11",
      })
    );
    expect((await screen.findAllByText(/555/)).length).toBeGreaterThan(0);
  });

  it("ignores a late response for a month the user already left", async () => {
    const november = deferred<CashbackMonthSummaryDto>();
    summarySpy.mockReturnValueOnce(november.promise);
    const { rerenderMonth } = renderSection("2026-12");

    rerenderMonth("2026-11"); // request November
    rerenderMonth("2026-12"); // back to the loaded month
    november.resolve(summaryFor("2026-11", 555));

    // Let the late response settle.
    await waitFor(() => expect(summarySpy).toHaveBeenCalled());
    expect(screen.queryAllByText(/555/)).toHaveLength(0);
    expect(screen.getAllByText(/100/).length).toBeGreaterThan(0);
  });

  it("ignores an older response when a newer month was requested", async () => {
    const november = deferred<CashbackMonthSummaryDto>();
    const january = deferred<CashbackMonthSummaryDto>();
    summarySpy
      .mockReturnValueOnce(november.promise)
      .mockReturnValueOnce(january.promise);
    const { rerenderMonth } = renderSection("2026-12");

    rerenderMonth("2026-11");
    rerenderMonth("2027-01");

    january.resolve(summaryFor("2027-01", 777));
    expect((await screen.findAllByText(/777/)).length).toBeGreaterThan(0);

    november.resolve(summaryFor("2026-11", 555));
    await waitFor(() => expect(screen.queryAllByText(/555/)).toHaveLength(0));
    expect(screen.getAllByText(/777/).length).toBeGreaterThan(0);
  });

  it("toasts when the fetch fails", async () => {
    summarySpy.mockRejectedValueOnce(new Error("boom"));
    const { rerenderMonth } = renderSection("2026-12");

    rerenderMonth("2026-11");

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not load cashback summary")
    );
  });
});
