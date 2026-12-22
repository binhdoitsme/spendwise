import { I18nProvider } from "@/components/common/i18n";
import {
  CashbackCategoryDto,
} from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CashbackCategoriesCard } from "./cashback-categories-card";

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const categories: CashbackCategoryDto[] = [
  {
    id: "food",
    accountId: "acc-1",
    name: "Food",
    rateBps: 1000,
    capPerMonth: 300000,
    isDefault: true,
  },
  {
    id: "travel",
    accountId: "acc-1",
    name: "Travel",
    rateBps: 500,
    isDefault: false,
  },
];

const renderCard = (onChanged = jest.fn().mockResolvedValue(undefined)) =>
  render(
    <I18nProvider language="en">
      <CashbackCategoriesCard
        accountId="acc-1"
        categories={categories}
        onChanged={onChanged}
      />
    </I18nProvider>
  );

describe("CashbackCategoriesCard", () => {
  const editSpy = jest.spyOn(AccountApi.prototype, "editCashbackCategory");
  const createSpy = jest.spyOn(AccountApi.prototype, "createCashbackCategory");
  const deleteSpy = jest.spyOn(AccountApi.prototype, "deleteCashbackCategory");

  beforeEach(() => {
    jest.clearAllMocks();
    editSpy.mockResolvedValue(undefined);
    createSpy.mockResolvedValue({ categoryId: "new" });
    deleteSpy.mockResolvedValue(undefined);
  });

  it("commits a changed name on blur", async () => {
    const onChanged = jest.fn().mockResolvedValue(undefined);
    renderCard(onChanged);

    const name = screen.getByDisplayValue("Food");
    fireEvent.change(name, { target: { value: "Dining" } });
    fireEvent.blur(name);

    await waitFor(() =>
      expect(editSpy).toHaveBeenCalledWith("acc-1", "food", {
        name: "Dining",
      })
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("does not commit an unchanged name", () => {
    renderCard();

    fireEvent.blur(screen.getByDisplayValue("Food"));

    expect(editSpy).not.toHaveBeenCalled();
  });

  it("commits a rate as basis points", async () => {
    renderCard();

    const rate = screen.getByDisplayValue("10");
    fireEvent.change(rate, { target: { value: "12.5" } });
    fireEvent.blur(rate);

    await waitFor(() =>
      expect(editSpy).toHaveBeenCalledWith("acc-1", "food", {
        rateBps: 1250,
      })
    );
  });

  it("removes the cap when No cap is checked", async () => {
    renderCard();

    fireEvent.click(screen.getAllByRole("checkbox")[0]);

    await waitFor(() =>
      expect(editSpy).toHaveBeenCalledWith("acc-1", "food", {
        capPerMonth: null,
      })
    );
  });

  it("adds a category and refreshes", async () => {
    const onChanged = jest.fn().mockResolvedValue(undefined);
    renderCard(onChanged);

    fireEvent.click(screen.getByRole("button", { name: /add category/i }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith("acc-1", {
        name: "New category",
        rateBps: 0,
      })
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("removes a category after confirmation", async () => {
    const onChanged = jest.fn().mockResolvedValue(undefined);
    renderCard(onChanged);

    fireEvent.click(
      screen.getAllByRole("button", { name: "Remove category" })[0]
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Yes, remove category" })
    );

    await waitFor(() =>
      expect(deleteSpy).toHaveBeenCalledWith("acc-1", "food")
    );
    expect(onChanged).toHaveBeenCalled();
  });
});
