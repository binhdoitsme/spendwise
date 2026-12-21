import { I18nProvider } from "@/components/common/i18n";
import { AccountBasicDto } from "@/modules/accounts/application/dto/dtos.types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AuthProvider } from "@/modules/auth/presentation/components/auth-context";
import { LoaderProvider } from "../loader.context";
import { MyAccountPageContent } from "./content";

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const deleteAccount = jest.fn();
const editAccount = jest.fn();
const getAccount = jest.fn();
const refresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("../../modules/accounts/presentation/api/account.api", () => ({
  AccountApi: jest
    .fn()
    .mockImplementation(() => ({ deleteAccount, editAccount, getAccount })),
}));

const account: AccountBasicDto = {
  id: "acc-1",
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
  createdAt: "2026-01-01",
} as AccountBasicDto;

const renderPage = () =>
  render(
    <AuthProvider initialUser={{ id: "u1", email: "a@b.com" } as never}>
      <I18nProvider language="en">
        <LoaderProvider>
          <MyAccountPageContent accounts={[account]} />
        </LoaderProvider>
      </I18nProvider>
    </AuthProvider>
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

const renderTiers = (
  accounts: AccountBasicDto[],
  monthlySpending: Record<string, { amount: number; currency: string }> = {}
) =>
  render(
    <AuthProvider initialUser={{ id: "u1", email: "a@b.com" } as never}>
      <I18nProvider language="en">
        <LoaderProvider>
          <MyAccountPageContent
            accounts={accounts}
            monthlySpending={monthlySpending}
          />
        </LoaderProvider>
      </I18nProvider>
    </AuthProvider>
  );

describe("MyAccountPageContent tiers", () => {

  beforeEach(() => {
    editAccount.mockReset().mockResolvedValue(undefined);
    refresh.mockReset();
    (useRouter as jest.Mock).mockReturnValue({ refresh });
  });

  it("filters accounts by active state with tabs", () => {
    renderTiers([account, inactiveAccount, expiredAccount]);

    expect(screen.getByText("Wallet")).toBeInTheDocument();
    expect(screen.queryByText("Gym Card")).toBeNull();
    expect(screen.queryByText("Old Visa")).toBeNull();

    fireEvent.mouseDown(
      screen.getByRole("tab", { name: /inactive/i })
    );

    expect(screen.getByText("Gym Card")).toBeInTheDocument();
    expect(screen.getByText("Old Visa")).toBeInTheDocument();
    expect(screen.queryByText("Wallet")).toBeNull();
  });

  it("labels an expired account", () => {
    renderTiers([account, expiredAccount]);

    fireEvent.mouseDown(screen.getByRole("tab", { name: /inactive/i }));

    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("shows the account status as a badge", () => {
    renderTiers([account, inactiveAccount]);

    expect(
      document.querySelector('[data-slot="badge"]')?.textContent
    ).toBe("Active");

    fireEvent.mouseDown(screen.getByRole("tab", { name: /inactive/i }));

    expect(
      document.querySelector('[data-slot="badge"]')?.textContent
    ).toBe("Inactive");
  });

  it("lists every account under the All tab", () => {
    renderTiers([account, inactiveAccount]);

    fireEvent.mouseDown(screen.getByRole("tab", { name: /^all$/i }));

    expect(screen.getByText("Wallet")).toBeInTheDocument();
    expect(screen.getByText("Gym Card")).toBeInTheDocument();
  });

  it("shows an empty message when a tab has no accounts", () => {
    renderTiers([account]);

    fireEvent.mouseDown(screen.getByRole("tab", { name: /inactive/i }));

    expect(
      screen.getByText("No accounts match this category")
    ).toBeInTheDocument();
  });

  it("shows each account's spend for the current month", () => {
    renderTiers([account], {
      "acc-1": { amount: 250000, currency: "VND" },
    });

    expect(screen.getByText(/spent this month/i)).toBeInTheDocument();
    expect(screen.getByText(/250[.,]000/)).toBeInTheDocument();
  });

  it("does not repeat the owner on the account cards", () => {
    renderTiers([account, inactiveAccount]);

    expect(screen.queryByText(/owner/i)).toBeNull();
  });

  it("links the active card to its detail page", () => {
    renderTiers([account]);

    expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute(
      "href",
      "/accounts/acc-1"
    );
  });

  it("deactivates an active account from a switch on its card", async () => {
    renderTiers([account]);

    const toggle = screen.getByRole("switch", { name: /active/i });
    expect(toggle).toHaveAttribute("aria-checked", "true");

    fireEvent.click(toggle);

    await waitFor(() =>
      expect(editAccount).toHaveBeenCalledWith(
        "acc-1",
        expect.objectContaining({ isActive: false })
      )
    );
  });
});

describe("MyAccountPageContent editing", () => {
  beforeEach(() => {
    getAccount.mockReset().mockResolvedValue({
      id: "acc-1",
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
    });
    editAccount.mockReset().mockResolvedValue(undefined);
    refresh.mockReset();
    (useRouter as jest.Mock).mockReturnValue({ refresh });
  });

  it("prefills the edit form with the account's name and saves it", async () => {
    renderPage();

    const menuTrigger = screen.getByRole("button", { name: /open menu/i });
    fireEvent.keyDown(menuTrigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /edit/i }));

    const nameInput = await screen.findByDisplayValue("Wallet");
    expect(nameInput).toBeInTheDocument();

    fireEvent.change(nameInput, { target: { value: "Everyday Wallet" } });
    fireEvent.click(screen.getByRole("button", { name: /save account/i }));

    await waitFor(() =>
      expect(editAccount).toHaveBeenCalledWith(
        "acc-1",
        expect.objectContaining({ name: "Everyday Wallet" })
      )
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
