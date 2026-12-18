import { I18nProvider } from "@/components/common/i18n";
import { AuthProvider } from "@/modules/auth/presentation/components/auth-context";
import type { IndexedDbJournal } from "@/modules/shared/presentation/components/indexed-db";
import type { AccountSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { act, render } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FinanceJournalPageContent } from "./content";

let mockHandleRefreshJournal: (() => Promise<void>) | undefined;

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("./hooks", () => ({
  useJournalData: jest.fn(),
}));

jest.mock("./transaction-tab", () => ({
  TransactionTabV2: function MockTransactionTab({
    handleRefreshJournal,
  }: {
    handleRefreshJournal: () => Promise<void>;
  }) {
    mockHandleRefreshJournal = handleRefreshJournal;
    return null;
  },
}));

jest.mock("./account-tab", () => ({ AccountTab: () => null }));
jest.mock("./access-tab", () => ({ AccessTab: () => null }));

jest.mock("../../../modules/accounts/presentation/api/account.api", () => ({
  AccountApi: jest.fn().mockImplementation(() => ({
    listAccounts: jest.fn().mockResolvedValue([]),
  })),
}));

jest.mock("../../../modules/journals/presentation/api/journal.api", () => ({
  JournalApi: jest.fn().mockImplementation(() => ({})),
}));

jest.mock("sonner", () => {
  const toast = Object.assign(jest.fn(), { error: jest.fn() });
  return { toast };
});

const { useJournalData } = jest.requireMock("./hooks") as {
  useJournalData: jest.Mock;
};

const refresh = jest.fn();

const journal = {
  id: "journal-1",
  title: "Groceries",
  ownerId: "u1",
  ownerEmail: "a@b.com",
  ownerFirstName: "A",
  ownerLastName: "B",
  collaborators: [],
  accounts: [],
} as unknown as IndexedDbJournal;

const renderPage = () =>
  render(
    <AuthProvider>
      <I18nProvider language="en">
        <FinanceJournalPageContent
          id="journal-1"
          accountSummary={{} as AccountSummaryDto}
        />
      </I18nProvider>
    </AuthProvider>
  );

describe("FinanceJournalPageContent refresh", () => {
  beforeEach(() => {
    refresh.mockReset();
    (useRouter as jest.Mock).mockReturnValue({ refresh });
    (toast as unknown as jest.Mock).mockClear();
    (toast.error as jest.Mock).mockClear();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    (console.error as jest.Mock).mockRestore?.();
  });

  it("resolves and reports the failure when revalidation fails", async () => {
    const revalidate = jest.fn().mockRejectedValue(new Error("network down"));
    useJournalData.mockReturnValue({ journal, transactions: [], revalidate });

    renderPage();

    await act(async () => {
      await expect(mockHandleRefreshJournal!()).resolves.toBeUndefined();
    });
    expect(refresh).toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      "Could not refresh the journal. Showing cached data."
    );
  });

  it("does not report an error when revalidation succeeds", async () => {
    const revalidate = jest.fn().mockResolvedValue(undefined);
    useJournalData.mockReturnValue({ journal, transactions: [], revalidate });

    renderPage();

    await act(async () => {
      await mockHandleRefreshJournal!();
    });
    expect(revalidate).toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
