import { I18nProvider } from "@/components/common/i18n";
import { AuthProvider } from "@/modules/auth/presentation/components/auth-context";
import type { AccountSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import type { IndexedDbJournal } from "@/modules/shared/presentation/components/indexed-db";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { journalDetailsPageLabels } from "./labels";
import { TransactionTabV2 } from "./transaction-tab";

const mockState = {
  spentThisMonth: 0,
  transactionsByAccount: [] as { id: string; name: string; value: number }[],
  dialogOpen: false,
};

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("./hooks", () => ({
  useJournalStates: () => ({
    groupedByDate: {},
    currencyFormatter: { format: (amount: number) => String(amount) },
    spentThisMonth: mockState.spentThisMonth,
    spentChange: 0,
    transactionsByAccount: mockState.transactionsByAccount,
    formatDate: (date: string) => date,
    setQuery: jest.fn(),
    transactionsThisMonth: [],
  }),
  useJournalActions: () => ({
    open: mockState.dialogOpen,
    setOpen: jest.fn(),
    dialogType: mockState.dialogOpen ? "new" : null,
    setDialogType: jest.fn(),
    selectedTransaction: undefined,
    actions: {
      showViewTransactionDialog: jest.fn(),
      showEditTransactionDialog: jest.fn(),
      showDuplicateTransactionDialog: jest.fn(),
      showDeleteTransactionDialog: jest.fn(),
      showNewTransactionDialog: jest.fn(),
    },
    selectedAccountId: undefined,
    setSelectedAccountId: jest.fn(),
  }),
}));

jest.mock(
  "../../../modules/spending-categories/presentation/api/spending-category.api",
  () => ({
  SpendingCategoryApi: jest.fn().mockImplementation(() => ({
    getSpendingCategoriesByJournal: jest.fn().mockResolvedValue({
      spendingCategories: [
        {
          id: "category-1",
          name: "Food",
          limit: 100000,
          currency: "VND",
          monthlySpent: {},
        },
      ],
    }),
  })),
}));

jest.mock("../../../modules/reports/presentation/contracts/reports.api", () => ({
  ReportsApi: jest.fn().mockImplementation(() => ({
    getPaymentSummary: jest.fn(),
  })),
}));

jest.mock("../../../modules/reports/presentation/components/monthly-summary", () => ({
  MonthlySummary: () => null,
}));
jest.mock("../../../modules/reports/presentation/components/payment-due", () => ({
  PaymentDueRow: () => null,
}));
jest.mock(
  "../../../modules/journals/presentation/components/transaction/transaction-search",
  () => ({ TransactionSearch: () => null })
);
jest.mock(
  "../../../modules/journals/presentation/components/transaction/transaction-item",
  () => ({ TransactionItem: () => null })
);
jest.mock("../transaction-dialogs", () => ({
  TransactionDialogContent: ({
    dialogType,
    currentUserId,
  }: {
    dialogType: string;
    currentUserId?: string;
  }) =>
    dialogType === "new" ? (
      <div>current user id: {currentUserId ?? "none"}</div>
    ) : null,
}));

jest.mock(
  "../../../modules/spending-categories/presentation/components/spending-category",
  () => ({
    SpendingCategory: ({ category }: { category: { name: string } }) => (
      <div>{category.name}</div>
    ),
  })
);
jest.mock(
  "../../../modules/spending-categories/presentation/components/spending-category-form",
  () => ({ SpendingCategoryForm: () => null })
);

const emptyAccountSummary = {
  upcomingDues: [],
  monthlySpends: [],
} as unknown as AccountSummaryDto;

const journal = {
  id: "journal-1",
  currency: "VND",
  accounts: [
    {
      accountId: "acc-1",
      displayName: "Old Visa",
      status: "active",
      ownerId: "u1",
      isActive: true,
      type: "credit",
    },
    {
      accountId: "acc-2",
      displayName: "Wallet",
      status: "active",
      ownerId: "u1",
      isActive: true,
      type: "cash",
    },
    {
      accountId: "acc-3",
      displayName: "Gym Card",
      status: "inactive",
      ownerId: "u1",
      isActive: false,
      type: "debit",
    },
    {
      accountId: "acc-4",
      displayName: "Closed Card",
      status: "inactive",
      ownerId: "u1",
      isActive: false,
      type: "credit",
    },
  ],
  tags: [],
  collaborators: [],
} as unknown as IndexedDbJournal;

const creditSummary = {
  upcomingDues: [
    {
      account: { id: "acc-1", displayName: "Old Visa", type: "credit" },
      statementPeriod: { start: "2026-11-15", end: "2026-12-14" },
      statementMonth: "202611",
      dueDate: "2027-01-13",
      dueAmount: { amount: 123000, currency: "VND" },
      isPaidOff: false,
    },
  ],
  monthlySpends: [
    {
      account: { displayName: "Old Visa", type: "credit" },
      month: "2026-11",
      spentAmount: { amount: 123000, currency: "VND" },
    },
  ],
} as unknown as AccountSummaryDto;

const currentUser = {
  id: "u1",
  email: "a@b.com",
  profileCompleted: true,
};

const renderTab = (
  accountSummary: AccountSummaryDto,
  user: typeof currentUser | undefined = currentUser
) =>
  render(
    <AuthProvider initialUser={user}>
      <I18nProvider language="en">
        <TransactionTabV2
          journal={journal}
          journalApi={{} as never}
          transactions={[]}
          collaborators={{}}
          owner={{} as never}
          language="en"
          labels={journalDetailsPageLabels.en}
          accountSummary={accountSummary}
          handleRefreshJournal={jest.fn()}
        />
      </I18nProvider>
    </AuthProvider>
  );

describe("TransactionTabV2 new transaction dialog", () => {
  it("passes the signed-in user's id to the transaction form", async () => {
    mockState.dialogOpen = true;
    renderTab(emptyAccountSummary);

    expect(await screen.findByText(/current user id: u1/)).toBeInTheDocument();
    mockState.dialogOpen = false;
  });
});

describe("TransactionTabV2 month spending card", () => {
  it("lists active accounts always and inactive accounts only when used that month", async () => {
    mockState.spentThisMonth = 155000;
    mockState.transactionsByAccount = [
      { id: "acc-1", name: "Old Visa", value: 123000 },
      { id: "acc-2", name: "Wallet", value: 27000 },
      { id: "acc-3", name: "Gym Card", value: 5000 },
    ];
    renderTab(creditSummary);

    expect(await screen.findByText("Old Visa")).toBeInTheDocument();
    expect(screen.getByText("123000")).toBeInTheDocument();
    expect(screen.getByText("Wallet")).toBeInTheDocument();
    expect(screen.getByText("27000")).toBeInTheDocument();
    // Inactive but used this month: listed with its spend.
    expect(screen.getByText("Gym Card")).toBeInTheDocument();
    expect(screen.getByText("5000")).toBeInTheDocument();
    // Inactive and unused this month: not listed.
    expect(screen.queryByText("Closed Card")).toBeNull();
  });
});

describe("TransactionTabV2 spending categories", () => {
  it("shows the category card even without credit or loan account reports", async () => {
    renderTab(emptyAccountSummary);

    await waitFor(() => expect(screen.getByText("Food")).toBeInTheDocument());
    expect(screen.getByText("Spending Categories")).toBeInTheDocument();
    expect(
      screen.queryByText("Add Category")
    ).toBeInTheDocument();
  });
});
