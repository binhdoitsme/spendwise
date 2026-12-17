import { getTableName, SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { AccountId } from "@/modules/shared/domain/identifiers";
import { DrizzleAccountRepository } from "./account.repository";

describe("DrizzleAccountRepository.delete", () => {
  let dialect: PgDialect;
  let journalLinkCount = 0;
  let transactionCount = 0;
  let repaymentCount = 0;
  let fakeDeletes: { table: string; sql: string; params: unknown[] }[] = [];
  let fakeSelects: { table: string; sql: string; params: unknown[] }[] = [];

  function buildRepository() {
    dialect = new PgDialect();
    fakeDeletes = [];
    fakeSelects = [];

    const tx = {
      select: jest.fn(() => ({
        from: jest.fn((table: unknown) => ({
          where: jest.fn((condition: SQL) => {
            const name = getTableName(table as never);
            const { sql, params } = dialect.sqlToQuery(condition);
            fakeSelects.push({ table: name, sql, params });
            return Promise.resolve([
              {
                count:
                  name === "transactions"
                    ? transactionCount
                    : name === "repayments"
                      ? repaymentCount
                      : journalLinkCount,
              },
            ]);
          }),
        })),
      })),
      delete: jest.fn((table: unknown) => ({
        where: jest.fn((condition: SQL) => {
          const { sql, params } = dialect.sqlToQuery(condition);
          fakeDeletes.push({ table: getTableName(table as never), sql, params });
          return Promise.resolve();
        }),
      })),
    };
    const dbInstance = {
      transaction: jest.fn(async (cb: (tx: unknown) => Promise<void>) =>
        cb(tx)
      ),
    };
    const repository = new DrizzleAccountRepository(dbInstance as never);
    return { repository, dbInstance };
  }

  beforeEach(() => {
    journalLinkCount = 0;
    transactionCount = 0;
    repaymentCount = 0;
  });

  it("refuses to delete an account linked to a journal", async () => {
    const { repository, dbInstance } = buildRepository();
    journalLinkCount = 1;

    await expect(
      repository.delete(new AccountId("acc-1"))
    ).rejects.toMatchObject({
      code: "ACC-003",
      message:
        "This account is still used by 1 journal(s) or has transactions. Unlink it first.",
    });

    expect(dbInstance.transaction).toHaveBeenCalledTimes(1);
    expect(fakeDeletes).toEqual([]);
    expect(fakeSelects.map((s) => s.table)).toEqual([
      "journal_accounts",
      "transactions",
      "repayments",
    ]);
    expect(fakeSelects[0].sql).toContain('"journal_accounts"."account_id" = $1');
    expect(fakeSelects[1].sql).toContain('"transactions"."account" = $1');
    expect(fakeSelects[2].sql).toContain('"repayments"."account_id" = $1');
    for (const statement of fakeSelects) {
      expect(statement.params).toEqual(["acc-1"]);
    }
  });

  it("refuses to delete an account that has transactions", async () => {
    const { repository } = buildRepository();
    transactionCount = 2;

    await expect(
      repository.delete(new AccountId("acc-1"))
    ).rejects.toMatchObject({ code: "ACC-003" });

    expect(fakeDeletes).toEqual([]);
  });

  it("refuses to delete an account that has repayments", async () => {
    const { repository } = buildRepository();
    repaymentCount = 1;

    await expect(
      repository.delete(new AccountId("acc-1"))
    ).rejects.toMatchObject({ code: "ACC-003" });

    expect(fakeDeletes).toEqual([]);
  });

  it("deletes an unlinked account", async () => {
    const { repository, dbInstance } = buildRepository();
    journalLinkCount = 0;

    await repository.delete(new AccountId("acc-1"));

    expect(dbInstance.transaction).toHaveBeenCalledTimes(1);
    expect(fakeDeletes.map((d) => d.table)).toEqual([
      "journal_accounts",
      "accounts",
    ]);
    for (const statement of fakeDeletes) {
      expect(statement.params).toEqual(["acc-1"]);
    }
    expect(fakeDeletes[0].sql).toContain(
      '"journal_accounts"."account_id" = $1'
    );
    expect(fakeDeletes[1].sql).toContain('"accounts"."id" = $1');
  });
});
