import { I18nProvider } from "@/components/common/i18n";
import { AccountDetailedDto } from "@/modules/accounts/application/dto/dtos.types";
import { ReportsApi } from "@/modules/reports/presentation/contracts/reports.api";
import { AccountTransactionDto } from "@/modules/journals/application/dto/dtos.types";
import {
  AccountSummaryDto,
  CashbackMonthSummaryDto,
} from "@/modules/reports/application/dto/dtos.types";
import { fireEvent, render, screen } from "@testing-library/react";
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

describe("AccountDetailContent month filter", () => {
  const decPeriod = { start: "2025-12-15", end: "2026-01-14" };
  const novPeriod = { start: "2025-11-15", end: "2025-12-14" };
  const febPeriod = { start: "2026-02-15", end: "2026-03-14" };

  const twoMonthSummary: AccountSummaryDto = {
    monthlySpends: [
      {
        account: { displayName: "Old Visa (**** 1234)", type: "credit" },
        month: "2025-12",
        period: decPeriod,
        spentAmount: { amount: 200000, currency: "VND" },
      },
      {
        account: { displayName: "Old Visa (**** 1234)", type: "credit" },
        month: "2025-11",
        period: novPeriod,
        spentAmount: { amount: 100000, currency: "VND" },
      },
    ],
    upcomingDues: [
      {
        account: { id: "acc-1", displayName: "Dec Due", type: "credit" },
        statementPeriod: decPeriod,
        statementMonth: "202512",
        dueDate: "2026-01-20",
        dueAmount: { amount: 50000, currency: "VND" },
        isPaidOff: false,
      },
      {
        account: { id: "acc-1", displayName: "Feb Due", type: "credit" },
        statementPeriod: febPeriod,
        statementMonth: "202602",
        dueDate: "2026-03-20",
        dueAmount: { amount: 50000, currency: "VND" },
        isPaidOff: false,
      },
    ],
  };

  const monthTransactions: AccountTransactionDto[] = [
    { id: "t-nov", title: "Nov txn", amount: 1000, accountId: "acc-1", date: "2025-11-30", paidBy: "u1", type: "EXPENSE", status: "APPROVED", tags: [], currency: "VND" },
    { id: "t-dec-first", title: "Dec first", amount: 1000, accountId: "acc-1", date: "2025-12-01", paidBy: "u1", type: "EXPENSE", status: "APPROVED", tags: [], currency: "VND" },
    { id: "t-dec-last", title: "Dec last", amount: 1000, accountId: "acc-1", date: "2025-12-31", paidBy: "u1", type: "EXPENSE", status: "APPROVED", tags: [], currency: "VND" },
    { id: "t-jan", title: "Jan txn", amount: 1000, accountId: "acc-1", date: "2026-01-01", paidBy: "u1", type: "EXPENSE", status: "APPROVED", tags: [], currency: "VND" },
  ];

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2025-12-15T10:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens on the cashback summary's month when provided", () => {
    renderContent({
      summary: twoMonthSummary,
      cashback: { month: "2025-11", categories: [], currencies: [] },
    });
    expect(screen.getByText(/100\.000\s*₫/)).toBeInTheDocument();
    expect(screen.queryByText(/200\.000\s*₫/)).toBeNull();
  });

  it("shows the statements and dues overlapping the selected month", () => {
    renderContent({ summary: twoMonthSummary });
    // December overlaps both statement windows (Nov 15 - Dec 14 and
    // Dec 15 - Jan 14), but not February's.
    expect(screen.getByText(/200\.000\s*₫/)).toBeInTheDocument();
    expect(screen.getByText(/100\.000\s*₫/)).toBeInTheDocument();
    expect(screen.getByText("Dec Due")).toBeInTheDocument();
    expect(screen.queryByText("Feb Due")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.queryByText(/200\.000\s*₫/)).toBeNull();
    expect(screen.getByText(/100\.000\s*₫/)).toBeInTheDocument();
    expect(screen.queryByText("Dec Due")).toBeNull();
  });

  it("shows only the selected month's transactions", () => {
    renderContent({ transactions: monthTransactions });
    expect(screen.getByText("Dec first")).toBeInTheDocument();
    expect(screen.getByText("Dec last")).toBeInTheDocument();
    expect(screen.queryByText("Nov txn")).toBeNull();
    expect(screen.queryByText("Jan txn")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByText("Nov txn")).toBeInTheDocument();
    expect(screen.queryByText("Dec first")).toBeNull();
  });

  it("steps months with the shared picker and shows empty states", () => {
    renderContent({
      summary: { monthlySpends: [], upcomingDues: [] },
      transactions: monthTransactions,
    });
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText("No spending recorded yet.")).toBeInTheDocument();
    expect(
      screen.getByText("No transactions recorded for this account yet.")
    ).toBeInTheDocument();
  });

  it("keeps non-credit accounts working without a cashback summary", () => {
    renderContent({
      account: {
        id: "acc-2",
        type: "cash",
        isActive: true,
        status: "active",
        name: "Wallet",
        displayName: "Wallet",
        owner: { userId: "u1", firstName: "A", lastName: "B", email: "a@b.com" },
      } as AccountDetailedDto,
      cashback: undefined,
      transactions: monthTransactions,
    });
    expect(
      screen.getByRole("button", { name: "Previous month" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Cashback")).toBeNull();
    expect(screen.getByText("Dec first")).toBeInTheDocument();
  });
});

describe("AccountDetailContent", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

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
    // Pin the page month to the fixtures' month.
    renderContent({ cashback: cashbackSummary });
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

  it("renders the cashback report for credit cards and the settings behind a tab", () => {
    renderContent({ cashback: cashbackSummary });
    expect(screen.getByText("Cashback")).toBeInTheDocument();
    expect(screen.queryByText("Cashback categories")).toBeNull();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Settings" }));
    expect(screen.getByText("Cashback categories")).toBeInTheDocument();
  });

  it("switches between the report and settings tabs", () => {
    renderContent({ cashback: cashbackSummary });
    expect(screen.getByRole("tab", { name: "Overview" })).toBeInTheDocument();
    expect(screen.getByText("Transaction History")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Settings" }));
    expect(screen.getByText("Cashback categories")).toBeInTheDocument();
    expect(screen.queryByText("Transaction History")).toBeNull();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Overview" }));
    expect(screen.getByText("Transaction History")).toBeInTheDocument();
    expect(screen.queryByText("Cashback categories")).toBeNull();
  });

  it("keeps category state across tab switches without refetching", () => {
    const summarySpy = jest.spyOn(
      ReportsApi.prototype,
      "getCashbackMonthSummary"
    );
    renderContent({
      cashback: {
        month: "2025-12",
        categories: [
          { id: "c1", name: "Dining", rateBps: 1000, isDefault: true },
        ],
        currencies: [],
      },
    });

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Settings" }));
    const nameInput = () =>
      screen.getAllByLabelText("Name")[0] as HTMLInputElement;
    expect(nameInput().value).toBe("Dining");

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Overview" }));
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Settings" }));
    expect(nameInput().value).toBe("Dining");
    expect(summarySpy).not.toHaveBeenCalled();
  });

  it("discards unsaved category edits when leaving the settings tab", () => {
    renderContent({
      cashback: {
        month: "2025-12",
        categories: [
          { id: "c1", name: "Dining", rateBps: 1000, isDefault: true },
        ],
        currencies: [],
      },
    });

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Settings" }));
    const nameInput = () => screen.getByLabelText("Name") as HTMLInputElement;
    fireEvent.change(nameInput(), { target: { value: "Draft name" } });
    expect(nameInput().value).toBe("Draft name");
    expect(
      screen.getByRole("button", { name: "Save changes" })
    ).toBeEnabled();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Overview" }));
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Settings" }));

    expect(nameInput().value).toBe("Dining");
    expect(
      screen.getByRole("button", { name: "Save changes" })
    ).toBeDisabled();
  });

  it("shows no tabs or orphaned tabpanel for non-credit accounts", () => {
    renderContent({
      account: {
        id: "acc-2",
        type: "cash",
        isActive: true,
        status: "active",
        name: "Wallet",
        displayName: "Wallet",
        owner: { userId: "u1", firstName: "A", lastName: "B", email: "a@b.com" },
      } as AccountDetailedDto,
      transactions,
    });
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tabpanel")).toBeNull();
    expect(screen.getByText("Transaction History")).toBeInTheDocument();
  });

  it("shows no tabs or orphaned tabpanel for a credit card without a summary", () => {
    renderContent();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tabpanel")).toBeNull();
    expect(screen.getByText("Transaction History")).toBeInTheDocument();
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
