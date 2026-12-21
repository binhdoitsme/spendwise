import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TransactionForm } from "./transaction-form";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const baseProps = {
  language: "en" as const,
  accounts: {
    user1: [{ accountId: "acc1", name: "Cash", status: "active" as const }],
  },
  collaborators: [
    { id: "user1", firstName: "A", lastName: "B", email: "a@b.com" },
  ],
  tags: [],
  onSubmit: jest.fn(),
};

describe("TransactionForm date default", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-16T10:30:00"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("prefills today's date for a new transaction", () => {
    render(<TransactionForm {...baseProps} />);

    const dateInput = document.querySelector(
      "#date-input"
    ) as HTMLInputElement;
    expect(dateInput).not.toBeNull();
    // DateInput formats as yyyy/MM/dd
    expect(dateInput.value).toBe("2026/12/16");
  });

  it("keeps the transaction's own date when editing", () => {
    render(
      <TransactionForm
        {...baseProps}
        transaction={{
          id: "tx1",
          title: "Old lunch",
          amount: 50000,
          date: "2025-01-05",
          paidBy: "user1",
          accountId: "acc1",
          tags: [],
          type: "EXPENSE",
          status: "APPROVED",
          notes: "",
          categoryId: undefined,
        }}
      />
    );

    const dateInput = document.querySelector(
      "#date-input"
    ) as HTMLInputElement;
    expect(dateInput.value).toBe("2025/01/05");
  });

  it("shows a clear button when a category is set", () => {
    render(
      <TransactionForm
        {...baseProps}
        categories={[{ id: "cat-1", journalId: "j1", name: "Food" } as never]}
        transaction={{
          id: "tx1",
          title: "Old lunch",
          amount: 50000,
          date: "2025-01-05",
          paidBy: "user1",
          accountId: "acc1",
          tags: [],
          type: "EXPENSE",
          status: "APPROVED",
          notes: "",
          categoryId: "cat-1",
        }}
      />
    );

    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("clears the category when the clear button is clicked", () => {
    render(
      <TransactionForm
        {...baseProps}
        categories={[{ id: "cat-1", journalId: "j1", name: "Food" } as never]}
        transaction={{
          id: "tx1",
          title: "Old lunch",
          amount: 50000,
          date: "2025-01-05",
          paidBy: "user1",
          accountId: "acc1",
          tags: [],
          type: "EXPENSE",
          status: "APPROVED",
          notes: "",
          categoryId: "cat-1",
        }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /clear/i }));

    expect(
      screen.queryByRole("button", { name: /clear/i })
    ).not.toBeInTheDocument();
  });

  it("hides the clear button for a new transaction with no category", () => {
    render(<TransactionForm {...baseProps} />);

    expect(
      screen.queryByRole("button", { name: /clear/i })
    ).not.toBeInTheDocument();
  });
});

describe("TransactionForm account picker", () => {
  async function openAccountSelect() {
    const accountField = screen
      .getByText("Account")
      .closest('[data-slot="form-item"]') as HTMLElement;
    const trigger = accountField.querySelector(
      'button[role="combobox"]'
    ) as HTMLButtonElement;
    await waitFor(() => expect(trigger).not.toBeDisabled());
    fireEvent.click(trigger);
  }

  const pickerAccounts = {
    user1: [
      { accountId: "acc1", name: "Cash", status: "active" as const },
      { accountId: "acc2", name: "Old Visa", status: "expired" as const },
      { accountId: "acc3", name: "Gym Card", status: "inactive" as const },
    ],
  };

  it("prefills the payer with the current user", async () => {
    render(<TransactionForm {...baseProps} currentUserId="user1" />);

    const paidByField = screen
      .getByText("Paid By")
      .closest('[data-slot="form-item"]') as HTMLElement;
    expect(
      paidByField.querySelector('[data-slot="select-value"]')?.textContent
    ).toMatch(/A B/);
  });

  it("hides expired and inactive accounts for new transactions", async () => {
    render(<TransactionForm {...baseProps} accounts={pickerAccounts} />);
    const paidByField = screen
      .getByText("Paid By")
      .closest('[data-slot="form-item"]') as HTMLElement;
    fireEvent.click(
      paidByField.querySelector('button[role="combobox"]') as HTMLElement
    );
    fireEvent.click(await screen.findByRole("option", { name: /A B/ }));
    await openAccountSelect();
    expect(
      await screen.findByRole("option", { name: "Cash" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Old Visa/ })).toBeNull();
    expect(screen.queryByRole("option", { name: /Gym Card/ })).toBeNull();
  });

  it("keeps the transaction's own expired account visible while editing", async () => {
    render(
      <TransactionForm
        {...baseProps}
        accounts={pickerAccounts}
        transaction={{
          id: "tx1",
          title: "Old lunch",
          amount: 50000,
          date: "2025-01-05",
          paidBy: "user1",
          accountId: "acc2",
          tags: [],
          type: "EXPENSE",
          status: "APPROVED",
          notes: "",
          categoryId: undefined,
        }}
      />
    );
    await openAccountSelect();
    expect(
      await screen.findByRole("option", { name: "Old Visa (expired)" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Gym Card/ })).toBeNull();
  });
});
