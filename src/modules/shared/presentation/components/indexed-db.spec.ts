import { resetSpendwiseIDb, spendwiseIDb } from "./indexed-db";

describe("spendwiseIDb", () => {
  it("stays usable after resetSpendwiseIDb (sign-out then sign-in)", async () => {
    await spendwiseIDb.journals.put({ id: "j1", etag: "e1" } as never);

    await resetSpendwiseIDb();

    // The cache was cleared...
    expect(await spendwiseIDb.journals.count()).toBe(0);
    // ...and the same singleton accepts reads/writes again after re-login.
    await spendwiseIDb.journals.put({ id: "j2", etag: "e2" } as never);
    const row = await spendwiseIDb.journals.where("id").equals("j2").first();
    expect(row?.etag).toBe("e2");
  });
});
