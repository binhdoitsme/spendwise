import { cacheLife, cacheTag } from "next/cache";
import { JournalDetailedDto } from "../../application/dto/dtos.types";
import { provideJournalServices } from "../../journal.module";
import { getCachedJournalDetailed } from "./journal-cache";

jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
}));

jest.mock("../../journal.module", () => ({
  provideJournalServices: jest.fn(),
}));

const getJournalById = jest.fn();

describe("getCachedJournalDetailed", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(provideJournalServices).mockReturnValue({
      getJournalById,
    } as unknown as ReturnType<typeof provideJournalServices>);
  });

  it("returns undefined for a missing journal instead of throwing", async () => {
    getJournalById.mockRejectedValue({
      code: 404,
      message: "Journal not found",
    });
    await expect(
      getCachedJournalDetailed("missing", "user-1")
    ).resolves.toBeUndefined();
    // The cached 404 is tagged so a collaborator invite can invalidate it.
    expect(cacheTag).toHaveBeenCalledWith("journal:missing", "user:user-1");
  });

  it("rethrows a non-404 rejection instead of swallowing it", async () => {
    getJournalById.mockRejectedValue(new Error("database unavailable"));
    await expect(
      getCachedJournalDetailed("journal-1", "user-1")
    ).rejects.toThrow("database unavailable");
    expect(cacheTag).not.toHaveBeenCalled();
  });

  it("tags the entry with the journal, user, accounts and categories", async () => {
    const journal = {
      id: "journal-1",
      accounts: [{ accountId: "a1" }, { accountId: "a2" }],
      transactions: [
        { id: "t1", categoryId: "c1" },
        { id: "t2" },
        { id: "t3", categoryId: "c1" },
      ],
    } as unknown as JournalDetailedDto;
    getJournalById.mockResolvedValue(journal);

    await expect(
      getCachedJournalDetailed("journal-1", "user-1")
    ).resolves.toBe(journal);

    expect(getJournalById).toHaveBeenCalledWith("journal-1", "user-1");
    expect(cacheLife).toHaveBeenCalledWith({ revalidate: 60, expire: 3600 });
    expect(cacheTag).toHaveBeenCalledWith(
      "journal:journal-1",
      "user:user-1",
      "account:a1",
      "account:a2",
      "category:c1"
    );
  });
});
