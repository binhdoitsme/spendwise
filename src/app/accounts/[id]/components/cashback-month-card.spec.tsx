import { I18nProvider } from "@/components/common/i18n";
import { CashbackMonthSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { fireEvent, render, screen } from "@testing-library/react";
import { CashbackMonthCard } from "./cashback-month-card";

const summary: CashbackMonthSummaryDto = {
  month: "2026-12",
  categories: [
    {
      id: "food",
      name: "Food",
      rateBps: 1000,
      capPerMonth: 300000,
      isDefault: true,
    },
    { id: "travel", name: "Travel", rateBps: 500, isDefault: false },
    {
      id: "misc",
      name: "Misc",
      rateBps: 100,
      capPerMonth: 100000,
      isDefault: false,
    },
  ],
  currencies: [
    {
      currency: "VND",
      spent: 1000000,
      cashback: 50000,
      effective: 950000,
      perCategory: [
        { categoryId: "food", earned: 300000, capped: true },
        { categoryId: "travel", earned: 20000, capped: false },
      ],
      transactions: [
        {
          id: "t1",
          title: "Lunch",
          date: "2026-12-02",
          amount: 200000,
          type: "EXPENSE",
          cashbackAmount: 20000,
          categoryId: "food",
          rateBps: 1000,
          fromDefault: true,
          capped: false,
        },
        {
          id: "t2",
          title: "Flight",
          date: "2026-12-03",
          amount: 500000,
          type: "EXPENSE",
          cashbackAmount: 0,
          categoryId: "travel",
          rateBps: 500,
          fromDefault: false,
          capped: true,
        },
        {
          id: "t3",
          title: "Groceries",
          date: "2026-12-04",
          amount: 300000,
          type: "EXPENSE",
          cashbackAmount: 0,
          fromDefault: false,
          capped: false,
        },
        {
          id: "t4",
          title: "Salary",
          date: "2026-12-05",
          amount: 900000,
          type: "INCOME",
          cashbackAmount: 0,
          fromDefault: false,
          capped: false,
        },
      ],
    },
  ],
};

const renderCard = (
  overrides: Partial<CashbackMonthSummaryDto> = {},
  onMonthChange = jest.fn()
) =>
  render(
    <I18nProvider language="en">
      <CashbackMonthCard
        summary={{ ...summary, ...overrides }}
        onMonthChange={onMonthChange}
      />
    </I18nProvider>
  );

describe("CashbackMonthCard", () => {
  it("shows the localized month and switches months", () => {
    const onMonthChange = jest.fn();
    renderCard({}, onMonthChange);

    expect(screen.getByText("December 2026")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(onMonthChange).toHaveBeenCalledWith("2027-01");

    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(onMonthChange).toHaveBeenCalledWith("2026-11");
  });

  it("shows the empty state when the month has no currencies", () => {
    renderCard({ currencies: [] });
    expect(
      screen.getByText("No transactions in this month.")
    ).toBeInTheDocument();
  });

  it("renders the stats, category breakdown and cap meters", () => {
    renderCard();

    expect(screen.getByText("Spent on card")).toBeInTheDocument();
    expect(screen.getByText("Cashback earned")).toBeInTheDocument();
    expect(screen.getByText("Effective cost")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    // Food is the default category and hit its cap.
    expect(screen.getByText("default")).toBeInTheDocument();
    expect(screen.getByText("cap reached")).toBeInTheDocument();
    // Misc has a cap but no earnings yet.
    expect(screen.getByText(/of .*100,000 cap/)).toBeInTheDocument();
  });

  it("renders one pill per cashback outcome", () => {
    renderCard();

    // Matched transaction with cashback, from the default category.
    expect(screen.getByText(/^\+/)).toBeInTheDocument();
    expect(screen.getByText("· Food")).toBeInTheDocument();
    expect(screen.getByText("(default)")).toBeInTheDocument();
    // Matched but capped to zero.
    expect(screen.getByText("capped")).toBeInTheDocument();
    // Expense without a category.
    expect(screen.getByText("no cashback")).toBeInTheDocument();
    // Income gets no cashback pill.
    const salaryRow = screen.getByText("Salary").parentElement!.parentElement!;
    expect(salaryRow).not.toHaveTextContent("no cashback");
    expect(salaryRow).not.toHaveTextContent("capped");
  });
});
