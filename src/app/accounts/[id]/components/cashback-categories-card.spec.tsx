import { I18nProvider } from "@/components/common/i18n";
import {
  CashbackCategoryDto,
} from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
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

const renderCard = (
  onChanged = jest.fn().mockResolvedValue(undefined)
) =>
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
  const saveSpy = jest.spyOn(AccountApi.prototype, "saveCashbackCategories");

  beforeEach(() => {
    jest.clearAllMocks();
    saveSpy.mockImplementation(async (_accountId, items) =>
      items.map((item, index) => ({
        id: item.id ?? `new-${index}`,
        accountId: "acc-1",
        name: item.name,
        rateBps: item.rateBps,
        capPerMonth:
          item.capPerMonth === null || item.capPerMonth === undefined
            ? undefined
            : item.capPerMonth,
        isDefault: item.isDefault ?? false,
      }))
    );
  });

  afterAll(() => {
    saveSpy.mockRestore();
  });

  it("keeps edits as a draft until Save changes is pressed", async () => {
    const onChanged = jest.fn().mockResolvedValue(undefined);
    renderCard(onChanged);
    const saveButton = screen.getByRole("button", { name: "Save changes" });
    expect(saveButton).toBeDisabled();

    fireEvent.change(screen.getByDisplayValue("Food"), {
      target: { value: "Dining" },
    });
    fireEvent.change(screen.getByDisplayValue("10"), {
      target: { value: "12.5" },
    });

    expect(saveSpy).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
    expect(saveButton).toBeEnabled();

    fireEvent.click(saveButton);

    await waitFor(() =>
      expect(saveSpy).toHaveBeenCalledWith("acc-1", [
        {
          id: "food",
          name: "Dining",
          rateBps: 1250,
          capPerMonth: 300000,
          isDefault: true,
        },
        {
          id: "travel",
          name: "Travel",
          rateBps: 500,
          capPerMonth: null,
          isDefault: false,
        },
      ])
    );
    expect(toast.success).toHaveBeenCalledWith("Category saved");
    expect(onChanged).toHaveBeenCalled();
    await waitFor(() => expect(saveButton).toBeDisabled());
  });

  it("does not save an unchanged draft", () => {
    renderCard();

    const saveButton = screen.getByRole("button", { name: "Save changes" });
    expect(saveButton).toBeDisabled();
    fireEvent.click(saveButton);

    expect(saveSpy).not.toHaveBeenCalled();
  });

  it("clears the cap when No cap is checked and saves it", async () => {
    renderCard();

    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    expect(saveSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(saveSpy).toHaveBeenCalledWith(
        "acc-1",
        expect.arrayContaining([
          expect.objectContaining({
            id: "food",
            capPerMonth: null,
          }),
        ])
      )
    );
  });

  it("enables the cap input at zero when No cap is unticked", async () => {
    renderCard();

    fireEvent.click(screen.getAllByRole("checkbox")[1]);
    const capInput = screen.getAllByLabelText("Monthly cap")[1];
    expect(capInput).toBeEnabled();
    expect(capInput).toHaveValue(0);

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(saveSpy).toHaveBeenCalledWith(
        "acc-1",
        expect.arrayContaining([
          expect.objectContaining({
            id: "travel",
            capPerMonth: 0,
          }),
        ])
      )
    );
  });

  it("adds a row as a draft without calling the API", async () => {
    renderCard();

    fireEvent.click(screen.getByRole("button", { name: /add category/i }));
    expect(screen.getByDisplayValue("New category")).toBeInTheDocument();
    expect(saveSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(saveSpy).toHaveBeenCalledWith("acc-1", [
        expect.objectContaining({ id: "food" }),
        expect.objectContaining({ id: "travel" }),
        {
          name: "New category",
          rateBps: 0,
          capPerMonth: null,
          isDefault: false,
        },
      ])
    );
  });

  it("removes a category only from the draft after confirmation", async () => {
    const onChanged = jest.fn().mockResolvedValue(undefined);
    renderCard(onChanged);

    fireEvent.click(
      screen.getAllByRole("button", { name: "Remove category" })[0]
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Yes, remove category" })
    );
    expect(saveSpy).not.toHaveBeenCalled();
    expect(screen.queryByDisplayValue("Food")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(saveSpy).toHaveBeenCalledWith("acc-1", [
        {
          id: "travel",
          name: "Travel",
          rateBps: 500,
          capPerMonth: null,
          isDefault: false,
        },
      ])
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("selects one default locally and saves the choice", async () => {
    renderCard();

    fireEvent.click(screen.getAllByRole("radio", { name: "Default" })[1]);
    expect(saveSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(saveSpy).toHaveBeenCalledWith("acc-1", [
        expect.objectContaining({ id: "food", isDefault: false }),
        expect.objectContaining({ id: "travel", isDefault: true }),
      ])
    );
  });

  it("keeps the draft and shows an error toast when saving fails", async () => {
    saveSpy.mockRejectedValueOnce(new Error("save failed"));
    const onChanged = jest.fn().mockResolvedValue(undefined);
    renderCard(onChanged);

    fireEvent.change(screen.getByDisplayValue("Food"), {
      target: { value: "Dining" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not save category")
    );
    expect(onChanged).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue("Dining")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save changes" })
    ).toBeEnabled();
  });
});
