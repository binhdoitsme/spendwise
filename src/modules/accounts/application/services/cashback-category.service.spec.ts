import { Account } from "../../domain/account";
import { CashbackCategory } from "../../domain/cashback-category";
import {
  AccountRepository,
  CashbackCategoryRepository,
} from "../../domain/repositories";
import { CashbackCategoryService } from "./cashback-category.service";
import {
  AccountId,
  CashbackCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";

const ownerId = new UserId("user-1");
const foreignUserId = new UserId("user-2");
const accountId = new AccountId("acc-credit");
const otherAccountId = new AccountId("acc-other");
const debitAccountId = new AccountId("acc-debit");
const foreignAccountId = new AccountId("acc-foreign");
const fixedDate = DateTime.fromISO("2026-01-01T00:00:00Z", { zone: "utc" });

function buildCategory(
  overrides: Partial<{
    id: string;
    accountId: AccountId;
    name: string;
    rateBps: number;
    capPerMonth: number | undefined;
    isDefault: boolean;
  }> = {}
): CashbackCategory {
  return CashbackCategory.restore({
    id: new CashbackCategoryId(overrides.id ?? "cat-1"),
    accountId: overrides.accountId ?? accountId,
    name: overrides.name ?? "Groceries",
    rateBps: overrides.rateBps ?? 100,
    capPerMonth: overrides.capPerMonth,
    isDefault: overrides.isDefault ?? false,
    createdAt: fixedDate,
    updatedAt: fixedDate,
  });
}

function buildService(options: { category?: CashbackCategory } = {}) {
  const accounts = [
    Account.credit(
      "Visa",
      "Bank",
      "1234",
      15,
      30,
      DateTime.utc().plus({ years: 1 }),
      ownerId,
      undefined,
      accountId
    ),
    Account.debit(
      "Debit",
      "Bank",
      "1234",
      ownerId,
      debitAccountId
    ),
    Account.credit(
      "Foreign Visa",
      "Bank",
      "1234",
      15,
      30,
      DateTime.utc().plus({ years: 1 }),
      foreignUserId,
      undefined,
      foreignAccountId
    ),
  ];

  const accountRepository = {
    findById: jest.fn(async (id: AccountId) =>
      accounts.find((account) => account.id.equals(id))
    ),
    save: jest.fn(async () => undefined),
    delete: jest.fn(async () => undefined),
  } as unknown as jest.Mocked<AccountRepository>;

  const category = options.category ?? buildCategory();
  const categoryRepository = {
    findByAccount: jest.fn(async (id: AccountId) =>
      id.equals(category.accountId) ? [category] : []
    ),
    findById: jest.fn(async (id: { equals(other: unknown): boolean }) =>
      id.equals(category.id) ? category : undefined
    ),
    save: jest.fn(async () => undefined),
    delete: jest.fn(async () => undefined),
  } as unknown as jest.Mocked<CashbackCategoryRepository>;

  const service = new CashbackCategoryService(
    categoryRepository,
    accountRepository
  );
  return { service, accountRepository, categoryRepository, category };
}

describe("CashbackCategoryService", () => {
  describe("list", () => {
    it("returns DTOs for an owned credit account", async () => {
      const { service } = buildService({
        category: buildCategory({ capPerMonth: 5000 }),
      });

      await expect(service.list(accountId.value, ownerId.value)).resolves.toEqual(
        [
          {
            id: "cat-1",
            accountId: accountId.value,
            name: "Groceries",
            rateBps: 100,
            capPerMonth: 5000,
            isDefault: false,
          },
        ]
      );
    });

    it("rejects a missing account with 404 and does not query categories", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.list("missing-account", ownerId.value)
      ).rejects.toEqual({ code: 404, message: "Account not found" });
      expect(categoryRepository.findByAccount).not.toHaveBeenCalled();
    });

    it("rejects a foreign account with 404 and does not query categories", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.list(foreignAccountId.value, ownerId.value)
      ).rejects.toEqual({ code: 404, message: "Account not found" });
      expect(categoryRepository.findByAccount).not.toHaveBeenCalled();
    });

    it("rejects a non-credit account with ACC-004", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.list(debitAccountId.value, ownerId.value)
      ).rejects.toMatchObject({ code: "ACC-004" });
      expect(categoryRepository.findByAccount).not.toHaveBeenCalled();
    });
  });

  describe("create", () => {
    it("saves a non-default category and returns its id", async () => {
      const { service, categoryRepository } = buildService();

      const result = await service.create(
        accountId.value,
        { name: "Dining", rateBps: 250, capPerMonth: 10000 },
        ownerId.value
      );

      expect(categoryRepository.save).toHaveBeenCalledTimes(1);
      const saved = categoryRepository.save.mock.calls[0][0];
      expect(saved).toBeInstanceOf(CashbackCategory);
      expect(saved.accountId.equals(accountId)).toBe(true);
      expect(saved.name).toBe("Dining");
      expect(saved.rateBps).toBe(250);
      expect(saved.capPerMonth).toBe(10000);
      expect(saved.isDefault).toBe(false);
      expect(result).toEqual({ categoryId: saved.id.value });
    });

    it("rejects an invalid rate with ACC-006 without saving", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.create(
          accountId.value,
          { name: "Dining", rateBps: 10001 },
          ownerId.value
        )
      ).rejects.toMatchObject({ code: "ACC-006" });
      expect(categoryRepository.save).not.toHaveBeenCalled();
    });

    it("rejects a debit account with ACC-004 without saving", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.create(
          debitAccountId.value,
          { name: "Dining", rateBps: 100 },
          ownerId.value
        )
      ).rejects.toMatchObject({ code: "ACC-004" });
      expect(categoryRepository.save).not.toHaveBeenCalled();
    });
  });

  describe("edit", () => {
    it("clears the cap when capPerMonth is null", async () => {
      const { service, categoryRepository, category } = buildService({
        category: buildCategory({ capPerMonth: 1000 }),
      });

      await service.edit(
        accountId.value,
        category.id.value,
        { capPerMonth: null },
        ownerId.value
      );

      expect(categoryRepository.save).toHaveBeenCalledTimes(1);
      const saved = categoryRepository.save.mock.calls[0][0];
      expect(saved.capPerMonth).toBeUndefined();
    });

    it("sets the cap when capPerMonth is a number", async () => {
      const { service, categoryRepository, category } = buildService();

      await service.edit(
        accountId.value,
        category.id.value,
        { capPerMonth: 5000 },
        ownerId.value
      );

      expect(categoryRepository.save).toHaveBeenCalledTimes(1);
      const saved = categoryRepository.save.mock.calls[0][0];
      expect(saved.capPerMonth).toBe(5000);
    });

    it("updates name and rate together", async () => {
      const { service, categoryRepository, category } = buildService();

      await service.edit(
        accountId.value,
        category.id.value,
        { name: "Travel", rateBps: 300 },
        ownerId.value
      );

      expect(categoryRepository.save).toHaveBeenCalledTimes(1);
      const saved = categoryRepository.save.mock.calls[0][0];
      expect(saved.name).toBe("Travel");
      expect(saved.rateBps).toBe(300);
    });

    it("marks the category default when isDefault is true", async () => {
      const { service, categoryRepository, category } = buildService();

      await service.edit(
        accountId.value,
        category.id.value,
        { isDefault: true },
        ownerId.value
      );

      expect(categoryRepository.save).toHaveBeenCalledTimes(1);
      expect(categoryRepository.save.mock.calls[0][0].isDefault).toBe(true);
    });

    it("clears the default flag when isDefault is false", async () => {
      const { service, categoryRepository, category } = buildService({
        category: buildCategory({ isDefault: true }),
      });

      await service.edit(
        accountId.value,
        category.id.value,
        { isDefault: false },
        ownerId.value
      );

      expect(categoryRepository.save).toHaveBeenCalledTimes(1);
      expect(categoryRepository.save.mock.calls[0][0].isDefault).toBe(false);
    });

    it("rejects a blank name with ACC-005 without saving", async () => {
      const { service, categoryRepository, category } = buildService();

      await expect(
        service.edit(
          accountId.value,
          category.id.value,
          { name: "   " },
          ownerId.value
        )
      ).rejects.toMatchObject({ code: "ACC-005" });
      expect(categoryRepository.save).not.toHaveBeenCalled();
    });

    it("rejects a missing category with 404 without saving", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.edit(
          accountId.value,
          "missing-category",
          { name: "Travel" },
          ownerId.value
        )
      ).rejects.toEqual({
        code: 404,
        message: "Cashback category not found",
      });
      expect(categoryRepository.save).not.toHaveBeenCalled();
    });

    it("rejects a category owned by another account with 404 without saving", async () => {
      const { service, categoryRepository } = buildService({
        category: buildCategory({ accountId: otherAccountId }),
      });

      await expect(
        service.edit(
          accountId.value,
          "cat-1",
          { name: "Travel" },
          ownerId.value
        )
      ).rejects.toEqual({
        code: 404,
        message: "Cashback category not found",
      });
      expect(categoryRepository.save).not.toHaveBeenCalled();
    });
  });

  describe("remove", () => {
    it("deletes an owned category", async () => {
      const { service, categoryRepository, category } = buildService();

      await service.remove(accountId.value, category.id.value, ownerId.value);

      expect(categoryRepository.delete).toHaveBeenCalledTimes(1);
      expect(categoryRepository.delete.mock.calls[0][0].equals(category.id)).toBe(
        true
      );
    });

    it("rejects a foreign account with 404 without calling the category repo", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.remove(foreignAccountId.value, "cat-1", ownerId.value)
      ).rejects.toEqual({ code: 404, message: "Account not found" });
      expect(categoryRepository.findById).not.toHaveBeenCalled();
      expect(categoryRepository.delete).not.toHaveBeenCalled();
    });
  });
});
