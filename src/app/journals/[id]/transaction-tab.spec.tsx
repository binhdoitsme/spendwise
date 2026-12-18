import { I18nProvider } from "@/components/common/i18n";
import type { AccountSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import type { IndexedDbJournal } from "@/modules/shared/presentation/components/indexed-db";
import { render, screen, waitFor } from "@testing-library/react";
import { journalDetailsPageLabels } from "./labels";
import { TransactionTabV2 } from "./transaction-tab";

jest.mock("./hooks", () => ({
  useJournalStates: () => ({
    groupedByDate: {},
    currencyFormatter: (amount: number) => String(amount),
    spentThisMonth: 0,
    spentChange: 0,
    transactionsByAccount: [],
    formatDate: (date: string) => date,
    setQuery: jest.fn(),
    transactionsThisMonth: [],
  }),
  useJournalActions: () => ({
    open: false,
    setOpen: jest.fn(),
    dialogType: null,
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
  accounts: [],
  tags: [],
} as unknown as IndexedDbJournal;

describe("TransactionTabV2 spending categories", () => {
  it("shows the category card even without credit or loan account reports", async () => {
    render(
      <I18nProvider language="en">
        <TransactionTabV2
          journal={journal}
          journalApi={{} as never}
          transactions={[]}
          collaborators={{}}
          owner={{} as never}
          language="en"
          labels={journalDetailsPageLabels.en}
          authContext={{}}
          accountSummary={emptyAccountSummary}
          handleRefreshJournal={jest.fn()}
        />
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByText("Food")).toBeInTheDocument());
    expect(screen.getByText("Spending Categories")).toBeInTheDocument();
    expect(
      screen.queryByText("Add Category")
    ).toBeInTheDocument();
  });
});
