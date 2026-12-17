import { JournalId } from "@/modules/journals/domain/journal";
import { JournalAccessChecker } from "../contracts/journal-access-checker";
import { SpendingCategoryRepository } from "../../domain/repositories";
import {
  SpendingCategory,
  SpendingCategoryType,
} from "../../domain/spending-category";
import { SpendingCategoryServices } from "./spending-category.service";

function makeServices() {
  const journalAccessChecker = {
    ensureAccess: jest.fn().mockResolvedValue(undefined),
  } as unknown as JournalAccessChecker & { ensureAccess: jest.Mock };
  const category = SpendingCategory.new(
    new JournalId("journal-1"),
    "Food",
    SpendingCategoryType.Monthly,
    { amount: 100, currency: "VND" }
  );
  const spendingCategoryRepository = {
    findById: jest.fn().mockResolvedValue(category),
    findByJournal: jest.fn().mockResolvedValue([category]),
    save: jest.fn().mockResolvedValue(undefined),
    deleteById: jest.fn().mockResolvedValue(undefined),
  } as unknown as SpendingCategoryRepository & {
    findById: jest.Mock;
    findByJournal: jest.Mock;
    save: jest.Mock;
    deleteById: jest.Mock;
  };
  const service = new SpendingCategoryServices(
    spendingCategoryRepository,
    journalAccessChecker
  );
  return {
    category,
    journalAccessChecker,
    spendingCategoryRepository,
    service,
  };
}

describe("SpendingCategoryServices journal access", () => {
  it("checks read access before listing categories", async () => {
    const { journalAccessChecker, spendingCategoryRepository, service } =
      makeServices();

    await service.getSpendingCategoriesByJournal("journal-1", "reader-1");

    expect(journalAccessChecker.ensureAccess).toHaveBeenCalledWith(
      "journal-1",
      "reader-1"
    );
    expect(spendingCategoryRepository.findByJournal).toHaveBeenCalled();
  });

  it("does not list categories when the access check fails", async () => {
    const { journalAccessChecker, spendingCategoryRepository, service } =
      makeServices();
    journalAccessChecker.ensureAccess.mockRejectedValue({ code: 404 });

    await expect(
      service.getSpendingCategoriesByJournal("journal-1", "stranger-1")
    ).rejects.toEqual({ code: 404 });
    expect(spendingCategoryRepository.findByJournal).not.toHaveBeenCalled();
  });

  it("checks write access before adding a category", async () => {
    const { journalAccessChecker, spendingCategoryRepository, service } =
      makeServices();

    await service.addSpendingCategory(
      "journal-1",
      "Food",
      100,
      "VND",
      "writer-1"
    );

    expect(journalAccessChecker.ensureAccess).toHaveBeenCalledWith(
      "journal-1",
      "writer-1",
      { write: true }
    );
    expect(spendingCategoryRepository.save).toHaveBeenCalled();
  });

  it("does not save a category when the write check fails", async () => {
    const { journalAccessChecker, spendingCategoryRepository, service } =
      makeServices();
    journalAccessChecker.ensureAccess.mockRejectedValue({ code: 403 });

    await expect(
      service.addSpendingCategory("journal-1", "Food", 100, "VND", "reader-1")
    ).rejects.toEqual({ code: 403 });
    expect(spendingCategoryRepository.save).not.toHaveBeenCalled();
  });

  it("resolves the category's journal before checking write access on delete", async () => {
    const {
      category,
      journalAccessChecker,
      spendingCategoryRepository,
      service,
    } = makeServices();

    await service.deleteSpendingCategory(category.id.value, "writer-1");

    expect(journalAccessChecker.ensureAccess).toHaveBeenCalledWith(
      "journal-1",
      "writer-1",
      { write: true }
    );
    expect(spendingCategoryRepository.deleteById).toHaveBeenCalled();
  });

  it("does not delete a category when the write check fails", async () => {
    const {
      category,
      journalAccessChecker,
      spendingCategoryRepository,
      service,
    } = makeServices();
    journalAccessChecker.ensureAccess.mockRejectedValue({ code: 403 });

    await expect(
      service.deleteSpendingCategory(category.id.value, "reader-1")
    ).rejects.toEqual({ code: 403 });
    expect(spendingCategoryRepository.deleteById).not.toHaveBeenCalled();
  });

  it("does not check access for a missing category", async () => {
    const { journalAccessChecker, spendingCategoryRepository, service } =
      makeServices();
    spendingCategoryRepository.findById.mockResolvedValue(undefined);

    await expect(
      service.deleteSpendingCategory("missing", "user-1")
    ).rejects.toThrow("Spending category not found");
    expect(journalAccessChecker.ensureAccess).not.toHaveBeenCalled();
  });
});
