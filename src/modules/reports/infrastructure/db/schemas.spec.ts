import { getViewConfig, PgDialect } from "drizzle-orm/pg-core";
import { monthlyAccountReports } from "./schemas";

function viewSql(): string {
  const { query } = getViewConfig(monthlyAccountReports);
  return new PgDialect().sqlToQuery(query).sql;
}

describe("monthly_account_reports view", () => {
  it("does not join or group by journals linked to the account", () => {
    const sql = viewSql();
    expect(sql).not.toContain("journal_accounts");
    expect(sql).not.toMatch(/AS\s+"?journal_id/i);
    expect(sql).not.toMatch(/AS\s+"?transaction_type/i);
  });

  it("groups per account, currency and statement period", () => {
    const sql = viewSql();
    const groupBy = sql.slice(sql.lastIndexOf("GROUP BY"));
    expect(groupBy).not.toContain("journal_id");
    expect(groupBy).not.toContain("t.type");
    expect(groupBy).toContain("currency");
  });

  it("derives currency from the transaction's journal", () => {
    expect(viewSql()).toMatch(
      /JOIN\s+"?journals"?\s+j\s+ON\s+j\.id\s*=\s*t\.journal_id/i
    );
  });
});
