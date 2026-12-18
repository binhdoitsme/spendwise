import { fireEvent, render, screen } from "@testing-library/react";
import { TransactionForm } from "./transaction-form";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const baseProps = {
  language: "en" as const,
  accounts: {
    user1: [{ accountId: "acc1", name: "Cash", isActive: true }],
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
