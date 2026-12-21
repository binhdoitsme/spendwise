import { I18nProvider } from "@/components/common/i18n";
import { Dialog } from "@/components/ui/dialog";
import { AccountBasicDto } from "@/modules/accounts/application/dto/dtos.types";
import { AuthProvider } from "@/modules/auth/presentation/components/auth-context";
import { JournalApi } from "@/modules/journals/presentation/api/journal.api";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LoaderProvider } from "../../loader.context";
import { AccountDialogContent } from "./account-dialogs";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const linkAccount = jest.fn();
const journalApi = { linkAccount } as unknown as JournalApi;

const linkable: AccountBasicDto[] = [
  {
    id: "acc-1",
    type: "cash",
    isActive: true,
    status: "active",
    name: "Wallet",
    displayName: "Wallet",
    owner: { userId: "u1", firstName: "A", lastName: "B", email: "a@b.com" },
    createdAt: "2026-01-01",
  } as AccountBasicDto,
];

const renderDialog = (handleRefreshJournal: () => void | Promise<void>) =>
  render(
    <AuthProvider>
      <I18nProvider language="en">
        <LoaderProvider>
          <Dialog open>
          <AccountDialogContent
            dialogType="linkAccount"
            setOpen={jest.fn()}
            linkableAccounts={linkable}
            journalApi={journalApi}
            journalId="journal-1"
            accountApi={{} as never}
            handleRefreshJournal={handleRefreshJournal}
            handleRefreshAccounts={jest.fn()}
          />
          </Dialog>
        </LoaderProvider>
      </I18nProvider>
    </AuthProvider>
  );

describe("linking an account", () => {
  beforeEach(() => {
    linkAccount.mockReset().mockResolvedValue(undefined);
  });

  it("calls the API and re-fetches the journal", async () => {
    const handleRefreshJournal = jest.fn();
    renderDialog(handleRefreshJournal);

    fireEvent.click(screen.getByText("Wallet"));

    await waitFor(() =>
      expect(linkAccount).toHaveBeenCalledWith("journal-1", {
        accountId: "acc-1",
      })
    );
    await waitFor(() => expect(handleRefreshJournal).toHaveBeenCalled());
  });
});
