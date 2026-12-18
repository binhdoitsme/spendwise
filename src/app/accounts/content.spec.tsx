import { I18nProvider } from "@/components/common/i18n";
import { AccountBasicDto } from "@/modules/accounts/application/dto/dtos.types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderProvider } from "../loader.context";
import { MyAccountPageContent } from "./content";

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const deleteAccount = jest.fn();
const refresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("../../modules/accounts/presentation/api/account.api", () => ({
  AccountApi: jest.fn().mockImplementation(() => ({ deleteAccount })),
}));

const account: AccountBasicDto = {
  id: "acc-1",
  type: "cash",
  isActive: true,
  status: "active",
  displayName: "Wallet",
  owner: {
    userId: "u1",
    firstName: "A",
    lastName: "B",
    email: "a@b.com",
  },
  createdAt: "2026-01-01",
} as AccountBasicDto;

const renderPage = () =>
  render(
    <I18nProvider language="en">
      <LoaderProvider>
        <MyAccountPageContent accounts={[account]} />
      </LoaderProvider>
    </I18nProvider>
  );

const inactiveAccount: AccountBasicDto = {
  ...account,
  id: "acc-2",
  type: "debit",
  isActive: false,
  status: "inactive",
  displayName: "Gym Card",
};
const expiredAccount: AccountBasicDto = {
  ...account,
  id: "acc-3",
  type: "credit",
  status: "expired",
  displayName: "Old Visa",
};

const renderTiers = (accounts: AccountBasicDto[]) =>
  render(
    <I18nProvider language="en">
      <LoaderProvider>
        <MyAccountPageContent accounts={accounts} />
      </LoaderProvider>
    </I18nProvider>
  );

describe("MyAccountPageContent tiers", () => {
  it("hides inactive and expired accounts behind the section toggle", () => {
    renderTiers([account, inactiveAccount, expiredAccount]);

    expect(screen.getByText("Wallet")).toBeInTheDocument();
    expect(screen.queryByText("Gym Card")).toBeNull();
    expect(screen.queryByText("Old Visa")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: /inactive accounts \(2\)/i })
    );

    expect(screen.getByText("Gym Card")).toBeInTheDocument();
    expect(screen.getByText("Old Visa")).toBeInTheDocument();
  });

  it("labels an expired account", () => {
    renderTiers([account, expiredAccount]);

    fireEvent.click(
      screen.getByRole("button", { name: /inactive accounts \(1\)/i })
    );

    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("links the active card to its detail page", () => {
    renderTiers([account]);

    expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute(
      "href",
      "/accounts/acc-1"
    );
  });
});

describe("MyAccountPageContent deletion", () => {
  beforeEach(() => {
    (toast.error as jest.Mock).mockClear();
    deleteAccount.mockReset().mockResolvedValue(undefined);
    refresh.mockReset();
    (useRouter as jest.Mock).mockReturnValue({ refresh });
  });

  it("refreshes the account list after confirming a deletion", async () => {
    renderPage();

    // Open the card's command menu and choose Delete
    const menuTrigger = screen.getByRole("button", { name: /open menu/i });
    fireEvent.keyDown(menuTrigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /delete/i }));

    // Confirm in the dialog
    fireEvent.click(await screen.findByRole("button", { name: "Yes" }));

    await waitFor(() => expect(deleteAccount).toHaveBeenCalledWith("acc-1"));
    // Optimistic removal: the card is gone immediately, before the refresh
    // (router.refresh is mocked and never delivers new props in this test).
    await waitFor(() => expect(screen.queryByText("Wallet")).toBeNull());
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it("keeps the card when the deletion fails", async () => {
    deleteAccount.mockRejectedValue(new Error("boom"));
    renderPage();

    const menuTrigger = screen.getByRole("button", { name: /open menu/i });
    fireEvent.keyDown(menuTrigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /delete/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Yes" }));

    await waitFor(() => expect(deleteAccount).toHaveBeenCalled());
    expect(screen.getByText("Wallet")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("explains a 409 refusal instead of a generic delete failure", async () => {
    deleteAccount.mockRejectedValue(
      new AxiosError(
        "Conflict",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        { status: 409 } as never
      )
    );
    renderPage();

    const menuTrigger = screen.getByRole("button", { name: /open menu/i });
    fireEvent.keyDown(menuTrigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /delete/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Yes" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringMatching(/still used by a journal/i)
      )
    );
    expect(toast.error).not.toHaveBeenCalledWith("Failed to delete account!");
    expect(screen.getByText("Wallet")).toBeInTheDocument();
  });
});
