import { getTableName, SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { DateTime } from "luxon";
import { AccountId, CashbackCategoryId } from "@/modules/shared/domain/identifiers";
import { CashbackCategory } from "../../../domain/cashback-category";
import { DrizzleCashbackCategoryRepository } from "./cashback-category.repository";

interface FakeRow {
  id: string;
  accountId: string;
  name: string;
  rateBps: number;
  capPerMonth: number | null;
  isDefault: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

describe("DrizzleCashbackCategoryRepository", () => {
  let dialect: PgDialect;
  let fakeUpdates: {
    table: string;
    values: Record<string, unknown>;
    sql: string;
    params: unknown[];
  }[];
  let fakeInserts: {
    table: string;
    values: Record<string, unknown>;
    onConflict: { target?: unknown; set?: Record<string, unknown> };
  }[];
  let fakeDeletes: { table: string; sql: string; params: unknown[] }[];
  let fakeFindManys: { sql: string; params: unknown[]; orderBy: string[] }[];
  let fakeFindFirsts: { sql: string; params: unknown[] }[];
  let findManyRows: FakeRow[];
  let findFirstRow: FakeRow | undefined;

  function buildRepository() {
    dialect = new PgDialect();
    fakeUpdates = [];
    fakeInserts = [];
    fakeDeletes = [];
    fakeFindManys = [];
    fakeFindFirsts = [];
    findManyRows = [];
    findFirstRow = undefined;

    const tx = {
      update: jest.fn((table: unknown) => ({
        set: jest.fn((values: Record<string, unknown>) => ({
          where: jest.fn((condition: SQL) => {
            const { sql, params } = dialect.sqlToQuery(condition);
            fakeUpdates.push({
              table: getTableName(table as never),
              values,
              sql,
              params,
            });
            return Promise.resolve();
          }),
        })),
      })),
      insert: jest.fn((table: unknown) => ({
        values: jest.fn((values: Record<string, unknown>) => ({
          onConflictDoUpdate: jest.fn(
            (config: { target?: unknown; set?: Record<string, unknown> }) => {
              fakeInserts.push({
                table: getTableName(table as never),
                values,
                onConflict: config,
              });
              return Promise.resolve();
            }
          ),
        })),
      })),
      delete: jest.fn((table: unknown) => ({
        where: jest.fn((condition: SQL) => {
          const { sql, params } = dialect.sqlToQuery(condition);
          fakeDeletes.push({
            table: getTableName(table as never),
            sql,
            params,
          });
          return Promise.resolve();
        }),
      })),
    };

    const dbInstance = {
      transaction: jest.fn(async (cb: (tx: unknown) => Promise<void>) =>
        cb(tx)
      ),
      query: {
        cashbackCategories: {
          findMany: jest.fn(
            async (args: { where?: SQL; orderBy?: SQL[] }) => {
              const { sql, params } = dialect.sqlToQuery(args.where!);
              fakeFindManys.push({
                sql,
                params,
                orderBy: (args.orderBy ?? []).map(
                  (condition) => dialect.sqlToQuery(condition).sql
                ),
              });
              return findManyRows;
            }
          ),
          findFirst: jest.fn(async (args: { where?: SQL }) => {
            const { sql, params } = dialect.sqlToQuery(args.where!);
            fakeFindFirsts.push({ sql, params });
            return findFirstRow;
          }),
        },
      },
      delete: jest.fn((table: unknown) => ({
        where: jest.fn((condition: SQL) => {
          const { sql, params } = dialect.sqlToQuery(condition);
          fakeDeletes.push({
            table: getTableName(table as never),
            sql,
            params,
          });
          return Promise.resolve();
        }),
      })),
    };

    const repository = new DrizzleCashbackCategoryRepository(
      dbInstance as never
    );
    return { repository, dbInstance };
  }

  it("clears other defaults and upserts a default category in one transaction", async () => {
    const { repository, dbInstance } = buildRepository();
    const accountId = new AccountId("acc-1");
    const category = CashbackCategory.create({
      accountId,
      name: "Groceries",
      rateBps: 500,
      capPerMonth: 100,
      isDefault: true,
    });

    await repository.save(category);

    expect(dbInstance.transaction).toHaveBeenCalledTimes(1);
    expect(fakeUpdates).toHaveLength(1);
    expect(fakeUpdates[0].table).toBe("cashback_categories");
    expect(fakeUpdates[0].values).toEqual(
      expect.objectContaining({ isDefault: false })
    );
    expect(fakeUpdates[0].sql).toContain(
      '"cashback_categories"."account_id" = $1'
    );
    expect(fakeUpdates[0].sql).toContain(
      '"cashback_categories"."is_default" = $2'
    );
    expect(fakeUpdates[0].sql).toContain('"cashback_categories"."id" <> $3');
    expect(fakeUpdates[0].params).toEqual(["acc-1", true, category.id.value]);

    expect(fakeInserts).toHaveLength(1);
    expect(fakeInserts[0].table).toBe("cashback_categories");
    expect(fakeInserts[0].values).toMatchObject({
      id: category.id.value,
      accountId: "acc-1",
      name: "Groceries",
      rateBps: 500,
      capPerMonth: 100,
      isDefault: true,
    });
    expect(fakeInserts[0].onConflict.set).toEqual(
      expect.objectContaining({
        name: "Groceries",
        rateBps: 500,
        capPerMonth: 100,
        isDefault: true,
        position: 0,
      })
    );
    expect(fakeInserts[0].onConflict.set).toHaveProperty("updatedAt");
  });

  it("skips clearing defaults and upserts a non-default category", async () => {
    const { repository, dbInstance } = buildRepository();
    const category = CashbackCategory.create({
      accountId: new AccountId("acc-1"),
      name: "Fuel",
      rateBps: 200,
    });

    await repository.save(category);

    expect(dbInstance.transaction).toHaveBeenCalledTimes(1);
    expect(fakeUpdates).toEqual([]);
    expect(fakeInserts).toHaveLength(1);
    expect(fakeInserts[0].values).toMatchObject({
      id: category.id.value,
      name: "Fuel",
      rateBps: 200,
      capPerMonth: null,
      isDefault: false,
    });
  });

  it("replaces a set in one transaction, deleting removed ids and preserving positions", async () => {
    const { repository, dbInstance } = buildRepository();
    const accountId = new AccountId("acc-1");
    const defaultCategory = CashbackCategory.restore({
      id: new CashbackCategoryId("cat-default"),
      accountId,
      name: "Dining",
      rateBps: 1000,
      isDefault: true,
      position: 1,
      createdAt: DateTime.fromISO("2026-01-01T00:00:00Z", { zone: "utc" }),
      updatedAt: DateTime.fromISO("2026-01-02T00:00:00Z", { zone: "utc" }),
    });
    const plainCategory = CashbackCategory.restore({
      id: new CashbackCategoryId("cat-plain"),
      accountId,
      name: "Everyday",
      rateBps: 30,
      isDefault: false,
      position: 0,
      createdAt: DateTime.fromISO("2026-01-01T00:00:00Z", { zone: "utc" }),
      updatedAt: DateTime.fromISO("2026-01-02T00:00:00Z", { zone: "utc" }),
    });

    await repository.replaceAll(
      accountId,
      [defaultCategory, plainCategory],
      [new CashbackCategoryId("cat-old")]
    );

    expect(dbInstance.transaction).toHaveBeenCalledTimes(1);
    expect(fakeDeletes).toHaveLength(1);
    expect(fakeDeletes[0].table).toBe("cashback_categories");
    expect(fakeDeletes[0].sql).toContain(
      '"cashback_categories"."account_id" = $1'
    );
    expect(fakeDeletes[0].sql).toContain('"cashback_categories"."id" in');
    expect(fakeDeletes[0].params).toEqual(["acc-1", "cat-old"]);
    expect(fakeInserts).toHaveLength(2);
    expect(fakeInserts[0].values).toMatchObject({
      id: "cat-default",
      isDefault: true,
      position: 1,
    });
    expect(fakeInserts[1].values).toMatchObject({
      id: "cat-plain",
      isDefault: false,
      position: 0,
    });
    expect(fakeUpdates).toHaveLength(1);
    expect(fakeUpdates[0].params).toEqual(["acc-1", true, "cat-default"]);
  });

  it("replaces without deleting when no categories were removed", async () => {
    const { repository, dbInstance } = buildRepository();
    const accountId = new AccountId("acc-1");
    const category = CashbackCategory.create({
      accountId,
      name: "Fuel",
      rateBps: 200,
    });

    await repository.replaceAll(accountId, [category], []);

    expect(dbInstance.transaction).toHaveBeenCalledTimes(1);
    expect(fakeDeletes).toEqual([]);
    expect(fakeUpdates).toEqual([]);
    expect(fakeInserts).toHaveLength(1);
  });

  it("finds categories by account ordered by position, created_at then id and maps them", async () => {
    const { repository } = buildRepository();
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    const updatedAt = new Date("2026-01-02T00:00:00.000Z");
    findManyRows = [
      {
        id: "cat-1",
        accountId: "acc-1",
        name: "Groceries",
        rateBps: 500,
        capPerMonth: 100,
        isDefault: true,
        position: 0,
        createdAt,
        updatedAt,
      },
      {
        id: "cat-2",
        accountId: "acc-1",
        name: "Fuel",
        rateBps: 200,
        capPerMonth: null,
        isDefault: false,
        position: 1,
        createdAt,
        updatedAt,
      },
    ];

    const result = await repository.findByAccount(new AccountId("acc-1"));

    expect(fakeFindManys).toHaveLength(1);
    expect(fakeFindManys[0].sql).toContain(
      '"cashback_categories"."account_id" = $1'
    );
    expect(fakeFindManys[0].params).toEqual(["acc-1"]);
    expect(fakeFindManys[0].orderBy).toHaveLength(3);
    expect(fakeFindManys[0].orderBy[0]).toContain(
      '"cashback_categories"."position" asc'
    );
    expect(fakeFindManys[0].orderBy[1]).toContain(
      '"cashback_categories"."created_at" asc'
    );
    expect(fakeFindManys[0].orderBy[2]).toContain(
      '"cashback_categories"."id" asc'
    );
    expect(result).toHaveLength(2);
    expect(result[0]).toBeInstanceOf(CashbackCategory);
    expect(result[0]).toMatchObject({
      id: new CashbackCategoryId("cat-1"),
      accountId: new AccountId("acc-1"),
      name: "Groceries",
      rateBps: 500,
      capPerMonth: 100,
      isDefault: true,
    });
    expect(result[0].createdAt.equals(DateTime.fromJSDate(createdAt, { zone: "utc" }))).toBe(true);
    expect(result[0].updatedAt.equals(DateTime.fromJSDate(updatedAt, { zone: "utc" }))).toBe(true);
    expect(result[1].capPerMonth).toBeUndefined();
  });

  it("finds a category by id", async () => {
    const { repository } = buildRepository();
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    findFirstRow = {
      id: "cat-1",
      accountId: "acc-1",
      name: "Groceries",
      rateBps: 500,
      capPerMonth: null,
      isDefault: false,
      position: 0,
      createdAt,
      updatedAt: createdAt,
    };

    const result = await repository.findById(
      new CashbackCategoryId("cat-1")
    );

    expect(fakeFindFirsts).toHaveLength(1);
    expect(fakeFindFirsts[0].sql).toContain(
      '"cashback_categories"."id" = $1'
    );
    expect(fakeFindFirsts[0].params).toEqual(["cat-1"]);
    expect(result?.name).toBe("Groceries");
    expect(result?.capPerMonth).toBeUndefined();

    findFirstRow = undefined;
    await expect(
      repository.findById(new CashbackCategoryId("missing"))
    ).resolves.toBeUndefined();
  });

  it("deletes a category by id", async () => {
    const { repository } = buildRepository();

    await repository.delete(new CashbackCategoryId("cat-1"));

    expect(fakeDeletes.map((statement) => statement.table)).toEqual([
      "cashback_categories",
    ]);
    expect(fakeDeletes[0].sql).toContain(
      '"cashback_categories"."id" = $1'
    );
    expect(fakeDeletes[0].params).toEqual(["cat-1"]);
  });
});
