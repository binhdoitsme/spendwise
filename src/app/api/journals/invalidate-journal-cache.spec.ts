import { revalidateTag } from "next/cache";
import { invalidateJournalCache } from "./invalidate-journal-cache";

jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
}));

describe("invalidateJournalCache", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("revalidates the journal tag with immediate expiry", () => {
    invalidateJournalCache("journal-1");
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("revalidates extra tags without duplicates", () => {
    invalidateJournalCache(undefined, ["account:a1", "account:a1"]);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("account:a1", { expire: 0 });
  });

  it("revalidates the journal tag and extra tags together", () => {
    invalidateJournalCache("journal-1", ["account:a1", "category:c1"]);
    expect(revalidateTag).toHaveBeenCalledTimes(3);
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
    expect(revalidateTag).toHaveBeenCalledWith("account:a1", { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith("category:c1", { expire: 0 });
  });

  it("continues revalidating tags when one tag fails", () => {
    const errorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    jest.mocked(revalidateTag).mockImplementationOnce(() => {
      throw new Error("rate limited");
    });

    expect(() =>
      invalidateJournalCache("journal-1", ["account:a1"])
    ).not.toThrow();
    expect(revalidateTag).toHaveBeenCalledTimes(2);
    expect(revalidateTag).toHaveBeenCalledWith("account:a1", { expire: 0 });
    errorSpy.mockRestore();
  });
});
