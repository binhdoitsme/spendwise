import { I18nProvider } from "@/components/common/i18n";
import { AccountDetailedDto } from "@/modules/accounts/application/dto/dtos.types";
import { AccountTransactionDto } from "@/modules/journals/application/dto/dtos.types";
import {
  AccountSummaryDto,
  CashbackMonthSummaryDto,
} from "@/modules/reports/application/dto/dtos.types";
import { render, screen } from "@testing-library/react";
import { DateTime } from "luxon";
import { AccountDetailContent } from "./content";

const expiredCard: AccountDetailedDto = {
  id: "acc-1",
  type: "credit",
  isActive: true,
  status: "expired",
  displayName: "Old Visa (**** 1234)",
  owner: { userId: "u1", firstName: "A", lastName: "B", email: "a@b.com" },
  bankName: "Bank",
  last4: "1234",
  statementDay: 15,
  gracePeriodInDays: 30,
  expiration: "2025-12-31",
} as AccountDetailedDto;

const summary: AccountSummaryDto = {
  monthlySpends: [
    {
      account: { displayName: "Old Visa (**** 1234)", type: "credit" },
      month: "2025-12",
      period: { start: "2025-12-01", end: "2025-12-31" },
      spentAmount: { amount: 100000, currency: "VND" },
    },
  ],
  upcomingDues: [],
};

const transactions: AccountTransactionDto[] = [
  {
    id: "t2",
    title: "Dinner",
    amount: 20000,
    accountId: "acc-1",
    date: "2025-12-10",
    paidBy: "u1",
    type: "EXPENSE",
    status: "APPROVED",
    tags: [],
    currency: "VND",
  },
  {
    id: "t1",
    title: "Coffee",
    amount: 5000,
    accountId: "acc-1",
    date: "2025-12-09",
    paidBy: "u1",
    type: "EXPENSE",
    status: "APPROVED",
    tags: [],
    currency: "VND",
  },
];

const cashbackSummary: CashbackMonthSummaryDto = {
  month: "2025-12",
  categories: [],
  currencies: [],
};

const renderContent = (
  props: Partial<Parameters<typeof AccountDetailContent>[0]> = {}
) =>
  render(
    <I18nProvider language="en">
      <AccountDetailContent
        account={expiredCard}
        summary={summary}
        transactions={transactions}
        {...props}
      />
    </I18nProvider>
  );

describe("AccountDetailContent", () => {
  it("shows the card heading, expired badge and back link", () => {
    renderContent();
    expect(
      screen.getByRole("heading", { name: /Old Visa/ })
    ).toBeInTheDocument();
    expect(screen.getByText("Expired")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /back to accounts/i })
    ).toHaveAttribute("href", "/accounts");
  });

  it("renders the monthly summary above the transaction history", () => {
    renderContent();
    expect(screen.getByText("Spending Summary")).toBeInTheDocument();
    const history = screen.getByText("Transaction History");
    expect(screen.getByText("Coffee")).toBeInTheDocument();
    expect(screen.getByText("Dinner")).toBeInTheDocument();
    // Summary heading appears before history heading in document order
    expect(
      screen.getByText("Spending Summary").compareDocumentPosition(history) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("shows only dues that are still upcoming", () => {
    const today = DateTime.now();
    const due = (displayName: string, dueDate: DateTime) => ({
      account: { id: "acc-1", displayName, type: "credit" },
      statementPeriod: {
        start: dueDate.minus({ months: 1 }).toISODate()!,
        end: dueDate.minus({ days: 1 }).toISODate()!,
      },
      statementMonth: dueDate.toFormat("yyyyMM"),
      dueDate: dueDate.toISODate()!,
      dueAmount: { amount: 50000, currency: "VND" as const },
      isPaidOff: false,
    });

    renderContent({
      summary: {
        monthlySpends: [],
        upcomingDues: [
          due("Past Due Card", today.minus({ days: 5 })),
          due("Future Due Card", today.plus({ days: 5 })),
        ],
      },
    });

    expect(screen.queryByText("Past Due Card")).toBeNull();
    expect(screen.getByText("Future Due Card")).toBeInTheDocument();
  });

  it("shows empty states when the card has no history", () => {
    renderContent({
      summary: { monthlySpends: [], upcomingDues: [] },
      transactions: [],
    });
    expect(screen.getByText("No spending recorded yet.")).toBeInTheDocument();
    expect(
      screen.getByText("No transactions recorded for this account yet.")
    ).toBeInTheDocument();
  });

  it("keeps the page content in a scroll container", () => {
    // The root layout pins the body to h-screen with overflow hidden, so a
    // page taller than the viewport only scrolls through a container like
    // this one (the journal pages do the same).
    const { container } = renderContent();
    expect(container.firstElementChild).toHaveClass("overflow-auto");
  });

  it("renders the cashback section for credit cards when a summary is provided", () => {
    renderContent({ cashback: cashbackSummary });
    expect(screen.getByText("Cashback")).toBeInTheDocument();
    expect(screen.getByText("Cashback categories")).toBeInTheDocument();
  });

  it("does not render cashback for non-credit accounts", () => {
    renderContent({
      account: {
        id: "acc-2",
        type: "cash",
        isActive: true,
        status: "active",
        name: "Wallet",
        displayName: "Wallet",
        owner: {
          userId: "u1",
          firstName: "A",
          lastName: "B",
          email: "a@b.com",
        },
      } as AccountDetailedDto,
      cashback: cashbackSummary,
    });
    expect(screen.queryByText("Cashback categories")).toBeNull();
  });
});
