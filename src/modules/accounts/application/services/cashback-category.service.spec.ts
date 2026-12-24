import { Account } from "../../domain/account";
import { CashbackCategory } from "../../domain/cashback-category";
import { CashbackCategorySaveInput } from "../dto/dtos.types";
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
    position: number;
  }> = {}
): CashbackCategory {
  return CashbackCategory.restore({
    id: new CashbackCategoryId(overrides.id ?? "cat-1"),
    accountId: overrides.accountId ?? accountId,
    name: overrides.name ?? "Groceries",
    rateBps: overrides.rateBps ?? 100,
    capPerMonth: overrides.capPerMonth,
    isDefault: overrides.isDefault ?? false,
    position: overrides.position ?? 0,
    createdAt: fixedDate,
    updatedAt: fixedDate,
  });
}

function buildService(
  options: {
    category?: CashbackCategory;
    categories?: CashbackCategory[];
  } = {}
) {
  const seeded = options.categories ?? [options.category ?? buildCategory()];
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

  const category = seeded[0];
  const categoryRepository = {
    findByAccount: jest.fn(async (id: AccountId) =>
      seeded.filter((entry) => entry.accountId.equals(id))
    ),
    findById: jest.fn(async (id: CashbackCategoryId) =>
      seeded.find((entry) => entry.id.equals(id))
    ),
    save: jest.fn(async () => undefined),
    replaceAll: jest.fn(async () => undefined),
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
      expect(saved.position).toBe(1);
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

  describe("saveAll", () => {
    it("replaces the full set with edited, new and removed categories", async () => {
      const first = buildCategory({
        id: "cat-1",
        name: "Groceries",
        rateBps: 100,
        isDefault: true,
      });
      const second = buildCategory({
        id: "cat-2",
        name: "Travel",
        rateBps: 200,
      });
      const { service, categoryRepository } = buildService({
        categories: [first, second],
      });

      const result = await service.saveAll(
        accountId.value,
        {
          categories: [
            {
              id: "cat-1",
              name: "Dining",
              rateBps: 1000,
              capPerMonth: 20000,
              isDefault: true,
            },
            {
              name: "Everyday",
              rateBps: 30,
              capPerMonth: null,
            },
          ],
        },
        ownerId.value
      );

      expect(categoryRepository.replaceAll).toHaveBeenCalledTimes(1);
      const [replacedAccountId, desired, removedIds] =
        categoryRepository.replaceAll.mock.calls[0];
      expect(replacedAccountId.equals(accountId)).toBe(true);
      expect(desired).toHaveLength(2);
      expect(desired[0]).toBe(first);
      expect(desired[0]).toMatchObject({
        position: 0,
        name: "Dining",
        rateBps: 1000,
        capPerMonth: 20000,
        isDefault: true,
      });
      expect(desired[1].id.equals(first.id)).toBe(false);
      expect(desired[1]).toMatchObject({
        accountId,
        position: 1,
        name: "Everyday",
        rateBps: 30,
        capPerMonth: undefined,
        isDefault: false,
      });
      expect(removedIds).toEqual([second.id]);
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: "cat-1",
        accountId: accountId.value,
        name: "Dining",
        rateBps: 1000,
        capPerMonth: 20000,
        isDefault: true,
      });
      expect(result[1]).toMatchObject({
        accountId: accountId.value,
        name: "Everyday",
        rateBps: 30,
        isDefault: false,
      });
      expect(result[1].capPerMonth).toBeUndefined();
      expect(categoryRepository.save).not.toHaveBeenCalled();
    });

    it("clears a previously default category when isDefault is omitted", async () => {
      const category = buildCategory({ id: "cat-1", isDefault: true });
      const { service, categoryRepository } = buildService({ category });

      await service.saveAll(
        accountId.value,
        {
          categories: [
            { id: "cat-1", name: "Groceries", rateBps: 100 },
          ],
        },
        ownerId.value
      );

      expect(categoryRepository.replaceAll).toHaveBeenCalledTimes(1);
      expect(category.isDefault).toBe(false);
    });

    it("rejects more than one default with ACC-008 without replacing", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.saveAll(
          accountId.value,
          {
            categories: [
              {
                name: "Dining",
                rateBps: 1000,
                isDefault: true,
              },
              {
                name: "Everyday",
                rateBps: 30,
                isDefault: true,
              },
            ],
          },
          ownerId.value
        )
      ).rejects.toMatchObject({ code: "ACC-008" });
      expect(categoryRepository.replaceAll).not.toHaveBeenCalled();
    });

    it("rejects a missing or foreign category id with 404 without replacing", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.saveAll(
          accountId.value,
          {
            categories: [
              { id: "missing", name: "Dining", rateBps: 1000 },
            ],
          },
          ownerId.value
        )
      ).rejects.toEqual({
        code: 404,
        message: "Cashback category not found",
      });
      expect(categoryRepository.replaceAll).not.toHaveBeenCalled();
    });

    it("rejects duplicate category ids with ACC-009 without replacing", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.saveAll(
          accountId.value,
          {
            categories: [
              { id: "cat-1", name: "Dining", rateBps: 1000 },
              { id: "cat-1", name: "Everyday", rateBps: 30 },
            ],
          },
          ownerId.value
        )
      ).rejects.toMatchObject({ code: "ACC-009" });
      expect(categoryRepository.replaceAll).not.toHaveBeenCalled();
    });

    it("rejects a non-credit account with ACC-004 without replacing", async () => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.saveAll(
          debitAccountId.value,
          { categories: [] },
          ownerId.value
        )
      ).rejects.toMatchObject({ code: "ACC-004" });
      expect(categoryRepository.replaceAll).not.toHaveBeenCalled();
    });

    it.each([
      null,
      {},
      { categories: null },
      { categories: [null] },
      { categories: [{ name: "Dining", rateBps: "100" }] },
      { categories: [{ name: "Dining", rateBps: 100, isDefault: "yes" }] },
    ])("rejects malformed input %p with ACC-010 without replacing", async (input) => {
      const { service, categoryRepository } = buildService();

      await expect(
        service.saveAll(
          accountId.value,
          input as unknown as CashbackCategorySaveInput,
          ownerId.value
        )
      ).rejects.toMatchObject({ code: "ACC-010" });
      expect(categoryRepository.replaceAll).not.toHaveBeenCalled();
    });

    it.each([
      ["ACC-005", { name: "   ", rateBps: 100 }],
      ["ACC-006", { name: "Dining", rateBps: 20000 }],
      ["ACC-007", { name: "Dining", rateBps: 100, capPerMonth: -1 }],
    ])(
      "rejects an invalid item with %s without replacing",
      async (code, item) => {
        const { service, categoryRepository } = buildService();

        await expect(
          service.saveAll(
            accountId.value,
            { categories: [item] },
            ownerId.value
          )
        ).rejects.toMatchObject({ code });
        expect(categoryRepository.replaceAll).not.toHaveBeenCalled();
      }
    );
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
