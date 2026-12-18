import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import type { IndexedDbJournal } from "@/modules/shared/presentation/components/indexed-db";
import type { JournalDetailedDto } from "@/modules/journals/application/dto/dtos.types";
import type { JournalApi } from "@/modules/journals/presentation/api/journal.api";
import { useJournalActions, useJournalData, useTransactionActions } from "./hooks";

jest.mock(
  "../../../modules/journals/presentation/api/journal.api",
  () => {
    const getJournalById = jest.fn();
    const addTags = jest.fn();
    return {
      JournalApi: jest.fn().mockImplementation(() => ({ getJournalById, addTags })),
      __getJournalById: getJournalById,
      __addTags: addTags,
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
      transaction: jest.fn(),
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
        // Runs the callback immediately, like a real Dexie transaction that
        // succeeds; rejects (without running it) when told to fail.
        transaction: mocks.transaction,
      },
      __mocks: mocks,
    };
  }
);

jest.mock("dexie-react-hooks", () => ({
  useLiveQuery: jest.fn(() => undefined),
}));

jest.mock("sonner", () => {
  const toast = Object.assign(jest.fn(), { error: jest.fn() });
  return { toast };
});

const { __getJournalById: getJournalById, __addTags: addTags } = jest.requireMock(
  "../../../modules/journals/presentation/api/journal.api"
) as {
  __getJournalById: jest.Mock;
  __addTags: jest.Mock;
};

const { __mocks } = jest.requireMock(
  "../../../modules/shared/presentation/components/indexed-db"
) as {
  __mocks: {
    getCachedJournal: jest.Mock;
    put: jest.Mock;
    bulkPut: jest.Mock;
    deleteTransactions: jest.Mock;
    transaction: jest.Mock;
  };
};

const { getCachedJournal, put, bulkPut, deleteTransactions, transaction } =
  __mocks;

const labels = {
  refreshJournalFailed: "Could not refresh the journal. Showing cached data.",
};

const baseArgs = {
  journal: { id: "journal-1" } as unknown as JournalDetailedDto,
  journalApi: { addTags } as unknown as JournalApi,
  labels,
  setOpen: jest.fn(),
  setDialogType: jest.fn(),
  setSelectedTransaction: jest.fn(),
  setSelectedAccountId: jest.fn(),
};

describe("useJournalData cache sync", () => {
  beforeEach(() => {
    getJournalById.mockReset();
    put.mockReset().mockResolvedValue(undefined);
    bulkPut.mockReset().mockResolvedValue(undefined);
    deleteTransactions.mockReset().mockResolvedValue(undefined);
    transaction
      .mockReset()
      .mockImplementation(
        async (
          _mode: string,
          _journals: unknown,
          _transactions: unknown,
          callback: () => Promise<void>
        ) => callback()
      );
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
    // The replacement must be one atomic Dexie transaction.
    expect(transaction).toHaveBeenCalledWith(
      "rw",
      expect.anything(),
      expect.anything(),
      expect.any(Function)
    );
  });

  it("does not persist a new etag when the cache transaction fails", async () => {
    getJournalById.mockResolvedValue({
      journal: { id: "journal-1", transactions: [{ id: "t2" }] },
      etag: "e2",
    });
    transaction.mockRejectedValue(new Error("quota exceeded"));

    renderHook(() => useJournalData("journal-1", labels));

    await waitFor(() => expect(transaction).toHaveBeenCalled());
    // The callback never ran, so the etag was not written without its
    // transactions.
    expect(put).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(labels.refreshJournalFailed);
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

describe("journal mutation refresh", () => {
  beforeEach(() => {
    addTags.mockReset().mockResolvedValue(undefined);
  });

  it("refreshes the journal after adding a tag", async () => {
    const handleRefreshJournal = jest.fn();
    const { result } = renderHook(() =>
      useTransactionActions({ ...baseArgs, handleRefreshJournal })
    );
    await act(() => result.current.handleAddTag("food"));
    expect(addTags).toHaveBeenCalledWith("journal-1", ["food"]);
    expect(handleRefreshJournal).toHaveBeenCalled();
  });

  it("threads the refresh callback through useJournalActions", async () => {
    const handleRefreshJournal = jest.fn();
    const { result } = renderHook(() =>
      useJournalActions({
        journal: { id: "journal-1" } as unknown as IndexedDbJournal,
        labels,
        handleRefreshJournal,
      })
    );
    await act(() => result.current.actions.handleAddTag("food"));
    expect(addTags).toHaveBeenCalledWith("journal-1", ["food"]);
    expect(handleRefreshJournal).toHaveBeenCalled();
  });
});
