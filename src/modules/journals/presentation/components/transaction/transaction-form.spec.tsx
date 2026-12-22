import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TransactionDetailedDto } from "@/modules/journals/application/dto/dtos.types";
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

describe("TransactionForm cashback field", () => {
  const dining = {
    id: "c-dining",
    name: "Dining",
    rateBps: 1000,
    isDefault: false,
  };
  const everyday = {
    id: "c-everyday",
    name: "Everyday",
    rateBps: 30,
    isDefault: true,
  };
  const travel = {
    id: "c-travel",
    name: "Travel",
    rateBps: 500,
    isDefault: true,
  };

  const creditAccount = {
    accountId: "credit1",
    name: "Visa",
    status: "active" as const,
    type: "credit",
    cashbackCategories: [dining, everyday],
  };
  const otherCreditAccount = {
    accountId: "credit2",
    name: "Mastercard",
    status: "active" as const,
    type: "credit",
    cashbackCategories: [travel],
  };
  const noDefaultAccount = {
    accountId: "credit3",
    name: "Basic",
    status: "active" as const,
    type: "credit",
    cashbackCategories: [
      { id: "c-misc", name: "Misc", rateBps: 100, isDefault: false },
    ],
  };
  const debitAccount = {
    accountId: "debit1",
    name: "Cash",
    status: "active" as const,
    type: "debit",
  };

  const rewardProps = {
    language: "en" as const,
    accounts: {
      user1: [
        creditAccount,
        otherCreditAccount,
        noDefaultAccount,
        debitAccount,
      ],
    },
    collaborators: [
      { id: "user1", firstName: "A", lastName: "B", email: "a@b.com" },
    ],
    tags: [{ id: "food", name: "Food", color: { text: "", bg: "" } }],
    currentUserId: "user1",
  };

  const baseTransaction: TransactionDetailedDto = {
    id: "tx1",
    title: "Lunch",
    amount: 1_000_000,
    date: "2025-01-05",
    paidBy: "user1",
    accountId: "credit1",
    tags: ["food"],
    type: "EXPENSE",
    status: "APPROVED",
    notes: "",
    categoryId: undefined,
  };

  const makeTransaction = (
    overrides: Partial<TransactionDetailedDto> = {}
  ): TransactionDetailedDto => ({ ...baseTransaction, ...overrides });

  const fieldFor = (label: string) =>
    screen.getByText(label).closest('[data-slot="form-item"]') as HTMLElement;

  const comboboxFor = (label: string) =>
    fieldFor(label).querySelector(
      'button[role="combobox"]'
    ) as HTMLButtonElement;

  async function chooseOption(label: string, option: string | RegExp) {
    fireEvent.click(comboboxFor(label));
    fireEvent.click(await screen.findByRole("option", { name: option }));
  }

  it("shows the cashback field for a credit account, preselecting the card default with an estimate", () => {
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={jest.fn()}
        transaction={makeTransaction()}
      />
    );

    expect(screen.getByText("Cashback category")).toBeInTheDocument();
    expect(comboboxFor("Cashback category")).toHaveTextContent(
      "Everyday · 0.3%"
    );
    const field = fieldFor("Cashback category");
    expect(field).toHaveTextContent("≈ +₫3,000 cashback · Everyday 0.3%");
    expect(field).toHaveTextContent("(card default)");
  });

  it("hides the cashback field for a debit account", () => {
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={jest.fn()}
        transaction={makeTransaction({ accountId: "debit1" })}
      />
    );

    expect(screen.queryByText("Cashback category")).not.toBeInTheDocument();
  });

  it("hides the cashback field for income and clears it on submit", async () => {
    const onSubmit = jest.fn();
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={onSubmit}
        transaction={makeTransaction()}
      />
    );

    expect(screen.getByText("Cashback category")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("radio")[1]);
    await waitFor(() =>
      expect(screen.queryByText("Cashback category")).not.toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole("button", { name: "Save Transaction" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].cashbackCategoryId).toBeUndefined();
  });

  it("updates the estimate to the selected category without the card-default suffix", async () => {
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={jest.fn()}
        transaction={makeTransaction()}
      />
    );

    await chooseOption("Cashback category", /Dining/);

    const field = fieldFor("Cashback category");
    expect(field).toHaveTextContent("≈ +₫100,000 cashback · Dining 10%");
    expect(field).not.toHaveTextContent("(card default)");
  });

  it("resets to the new card's default when switching accounts", async () => {
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={jest.fn()}
        transaction={makeTransaction()}
      />
    );

    expect(comboboxFor("Cashback category")).toHaveTextContent("Everyday");
    await chooseOption("Account", "Mastercard");

    expect(comboboxFor("Cashback category")).toHaveTextContent("Travel · 5%");
    expect(fieldFor("Cashback category")).toHaveTextContent("(card default)");
  });

  it("hides the field and clears it on submit when switching to a non-credit account", async () => {
    const onSubmit = jest.fn();
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={onSubmit}
        transaction={makeTransaction()}
      />
    );

    await chooseOption("Account", "Cash");
    await waitFor(() =>
      expect(screen.queryByText("Cashback category")).not.toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole("button", { name: "Save Transaction" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].cashbackCategoryId).toBeUndefined();
  });

  it("preselects a stored category when editing, without the card-default suffix", () => {
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={jest.fn()}
        transaction={makeTransaction({ cashbackCategoryId: "c-dining" })}
      />
    );

    expect(comboboxFor("Cashback category")).toHaveTextContent("Dining · 10%");
    const field = fieldFor("Cashback category");
    expect(field).toHaveTextContent("≈ +₫100,000 cashback · Dining 10%");
    expect(field).not.toHaveTextContent("(card default)");
  });

  it("falls back to the default estimate when choosing the none option", async () => {
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={jest.fn()}
        transaction={makeTransaction()}
      />
    );

    await chooseOption("Cashback category", "No cashback category");

    expect(comboboxFor("Cashback category")).toHaveTextContent(
      "No cashback category"
    );
    const field = fieldFor("Cashback category");
    expect(field).toHaveTextContent("≈ +₫3,000 cashback · Everyday 0.3%");
    expect(field).toHaveTextContent("(card default)");
  });

  it("shows the none option and no-default hint when the card has no default category", () => {
    render(
      <TransactionForm
        {...rewardProps}
        onSubmit={jest.fn()}
        transaction={makeTransaction({ accountId: "credit3" })}
      />
    );

    expect(comboboxFor("Cashback category")).toHaveTextContent(
      "No cashback category"
    );
    const field = fieldFor("Cashback category");
    expect(field).toHaveTextContent("No cashback category set → earns nothing");
    expect(field).not.toHaveTextContent("≈");
  });
});
