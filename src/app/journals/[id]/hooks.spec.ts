import { renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { useJournalData } from "./hooks";

jest.mock(
  "../../../modules/journals/presentation/api/journal.api",
  () => {
    const getJournalById = jest.fn();
    return {
      JournalApi: jest.fn().mockImplementation(() => ({ getJournalById })),
      __getJournalById: getJournalById,
    };
  }
);

jest.mock(
  "../../../modules/shared/presentation/components/indexed-db",
  () => {
    const mocks = {
      getCachedJournal: jest.fn(),
      put: jest.fn(),
      bulkPut: jest.fn(),
      deleteTransactions: jest.fn(),
    };
    return {
      spendwiseIDb: {
        journals: {
          where: () => ({
            equals: () => ({ first: mocks.getCachedJournal }),
          }),
          put: mocks.put,
        },
        transactions: {
          where: () => ({
            equals: () => ({ delete: mocks.deleteTransactions }),
          }),
          bulkPut: mocks.bulkPut,
        },
      },
      __mocks: mocks,
    };
  }
);

jest.mock("dexie-react-hooks", () => ({
  useLiveQuery: jest.fn(() => undefined),
}));

jest.mock("sonner", () => ({
  toast: { error: jest.fn() },
}));

const { __getJournalById: getJournalById } = jest.requireMock(
  "../../../modules/journals/presentation/api/journal.api"
) as { __getJournalById: jest.Mock };

const { __mocks } = jest.requireMock(
  "../../../modules/shared/presentation/components/indexed-db"
) as {
  __mocks: {
    getCachedJournal: jest.Mock;
    put: jest.Mock;
    bulkPut: jest.Mock;
    deleteTransactions: jest.Mock;
  };
};

const { getCachedJournal, put, bulkPut, deleteTransactions } = __mocks;

const labels = {
  refreshJournalFailed: "Could not refresh the journal. Showing cached data.",
};

describe("useJournalData cache sync", () => {
  beforeEach(() => {
    getJournalById.mockReset();
    put.mockReset().mockResolvedValue(undefined);
    bulkPut.mockReset().mockResolvedValue(undefined);
    deleteTransactions.mockReset().mockResolvedValue(undefined);
    getCachedJournal
      .mockReset()
      .mockResolvedValue({ id: "journal-1", etag: "e1" });
    getJournalById.mockResolvedValue({ notModified: true });
    (toast.error as jest.Mock).mockClear();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    (console.error as jest.Mock).mockRestore?.();
  });

  it("sends the cached etag", async () => {
    renderHook(() => useJournalData("journal-1", labels));
    await waitFor(() =>
      expect(getJournalById).toHaveBeenCalledWith("journal-1", "e1")
    );
  });

  it("fetches without an etag when nothing is cached", async () => {
    getCachedJournal.mockResolvedValue(undefined);
    renderHook(() => useJournalData("journal-1", labels));
    await waitFor(() =>
      expect(getJournalById).toHaveBeenCalledWith("journal-1", undefined)
    );
  });

  it("keeps the cache on 304", async () => {
    getJournalById.mockResolvedValue({ notModified: true });
    renderHook(() => useJournalData("journal-1", labels));
    await waitFor(() => expect(getJournalById).toHaveBeenCalled());
    expect(put).not.toHaveBeenCalled();
  });

  it("replaces journal and transactions on 200", async () => {
    getJournalById.mockResolvedValue({
      journal: { id: "journal-1", transactions: [{ id: "t2" }] },
      etag: "e2",
    });
    renderHook(() => useJournalData("journal-1", labels));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(
        expect.objectContaining({ id: "journal-1", etag: "e2" })
      )
    );
    expect(deleteTransactions).toHaveBeenCalled();
    expect(bulkPut).toHaveBeenCalledWith([
      expect.objectContaining({ id: "t2", journalId: "journal-1" }),
    ]);
  });

  it("shows an error toast instead of an unhandled rejection when the fetch fails", async () => {
    getJournalById.mockRejectedValue(new Error("network down"));

    renderHook(() => useJournalData("journal-1", labels));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect((toast.error as jest.Mock).mock.calls[0][0]).toBe(
      labels.refreshJournalFailed
    );
  });

  it("stays quiet when the sync succeeds", async () => {
    getJournalById.mockResolvedValue({
      journal: { id: "journal-1", transactions: [] },
      etag: "e2",
    });

    renderHook(() => useJournalData("journal-1", labels));

    await waitFor(() =>
      expect(getJournalById).toHaveBeenCalledWith("journal-1", "e1")
    );
    expect(toast.error).not.toHaveBeenCalled();
  });
});
