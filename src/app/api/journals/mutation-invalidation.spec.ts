/**
 * @jest-environment node
 */

import { DateTime } from "luxon";
import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import { provideAccountServices } from "@/modules/accounts/account.module";
import { JournalAccountResolver } from "@/modules/journals/application/contracts/account-resolver";
import { JournalUserResolver } from "@/modules/journals/application/contracts/user-resolver";
import { JournalServices } from "@/modules/journals/application/services/journal.service";
import { Collaborator } from "@/modules/journals/domain/collaborator";
import { Journal, JournalId } from "@/modules/journals/domain/journal";
import {
  JournalRepository,
  TransactionRepository,
} from "@/modules/journals/domain/repositories";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { UserId } from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { provideSpendingCategoryServices } from "@/modules/spending-categories/spending-category.module";
import { provideUserServices } from "@/modules/users/users.module";
import * as accountRoute from "../accounts/[id]/route";
import * as meRoute from "../me/route";
import * as journalAccountsRoute from "./[id]/accounts/route";
import * as categoriesRoute from "./[id]/categories/route";
import * as collaboratorsRoute from "./[id]/collaborators/route";
import * as repaymentsRoute from "./[id]/repayments/route";
import * as tagsRoute from "./[id]/tags/route";
import * as transactionRoute from "./[id]/transactions/[transactionId]/route";
import * as transactionsListRoute from "./[id]/transactions/list/route";
import * as transactionsRoute from "./[id]/transactions/route";

jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
}));

jest.mock("../../../modules/journals/journal.module", () => ({
  provideJournalServices: jest.fn(),
}));

jest.mock("../../../modules/accounts/account.module", () => ({
  provideAccountServices: jest.fn(),
}));

jest.mock("../../../modules/spending-categories/spending-category.module", () => ({
  provideSpendingCategoryServices: jest.fn(),
}));

jest.mock("../../../modules/users/users.module", () => ({
  provideUserServices: jest.fn(),
}));

const mockJournalService = {
  createTransaction: jest.fn(),
  editTransaction: jest.fn(),
  deleteTransaction: jest.fn(),
  getTransactionsByJournalId: jest.fn(),
  addTags: jest.fn(),
  linkAccount: jest.fn(),
  unlinkAccount: jest.fn(),
  inviteCollaborator: jest.fn(),
  removeCollaborator: jest.fn(),
  createRepayment: jest.fn(),
  ensureJournalAccess: jest.fn(),
};

const mockAccountService = {
  editAccount: jest.fn(),
  deleteAccount: jest.fn(),
  createAccount: jest.fn(),
};

const mockSpendingCategoryServices = {
  addSpendingCategory: jest.fn(),
  deleteSpendingCategory: jest.fn(),
};

const mockUserService = {
  updateUserProfile: jest.fn(),
};

const USER_HEADER = {
  "X-User-ID": JSON.stringify({
    userId: "user-1",
    email: "user@example.com",
    firstName: "User",
    lastName: "One",
  }),
};

function request(
  path: string,
  method: string,
  body?: unknown,
  headers: Record<string, string> = USER_HEADER
) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function journalCtx(id = "journal-1") {
  return { params: Promise.resolve({ id }) };
}

function transactionCtx() {
  return {
    params: Promise.resolve({ id: "journal-1", transactionId: "tx-1" }),
  };
}

function userHeader(userId: string) {
  return { "X-User-ID": JSON.stringify({ userId }) };
}

function makeJournalServicesWithReaderAndWriter() {
  const now = DateTime.utc();
  const journal = Journal.restore({
    id: new JournalId("journal-1"),
    ownerId: new UserId("owner-1"),
    ownerEmail: Email.from("owner@example.com"),
    title: "Trip",
    currency: "USD",
    repayments: [],
    tags: new Map(),
    accounts: new Map(),
    collaborators: new Map<string, Collaborator>([
      ["owner-1", new Collaborator(new UserId("owner-1"), "owner")],
      ["writer-1", new Collaborator(new UserId("writer-1"), "write")],
      ["reader-1", new Collaborator(new UserId("reader-1"), "read")],
    ]),
    requiresApproval: false,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  });
  const journalRepository = {
    findById: jest.fn().mockResolvedValue(journal),
    save: jest.fn().mockResolvedValue(undefined),
  };
  const service = new JournalServices(
    journalRepository as unknown as JournalRepository,
    {} as unknown as TransactionRepository,
    {} as unknown as JournalUserResolver,
    {} as unknown as JournalAccountResolver
  );
  return { journal, journalRepository, service };
}

let consoleLogSpy: jest.SpyInstance;

beforeEach(() => {
  jest.resetAllMocks();
  consoleLogSpy = jest.spyOn(console, "log").mockImplementation(() => undefined);
  jest.mocked(provideJournalServices).mockReturnValue(
    mockJournalService as unknown as ReturnType<typeof provideJournalServices>
  );
  jest.mocked(provideAccountServices).mockReturnValue(
    mockAccountService as unknown as ReturnType<typeof provideAccountServices>
  );
  jest
    .mocked(provideSpendingCategoryServices)
    .mockReturnValue(
      mockSpendingCategoryServices as unknown as ReturnType<
        typeof provideSpendingCategoryServices
      >
    );
  jest.mocked(provideUserServices).mockReturnValue(
    mockUserService as unknown as ReturnType<typeof provideUserServices>
  );
});

afterEach(() => {
  consoleLogSpy.mockRestore();
});

describe("journal mutation cache invalidation", () => {
  it("invalidates the journal after creating a transaction", async () => {
    mockJournalService.createTransaction.mockResolvedValue({ id: "tx-1" });

    const res = await transactionsRoute.POST(
      request("/api/journals/journal-1/transactions", "POST", {
        amount: 10,
      }),
      journalCtx()
    );

    expect(res.status).toBe(201);
    expect(mockJournalService.createTransaction).toHaveBeenCalledWith(
      "journal-1",
      { amount: 10 },
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("does not invalidate when creating a transaction fails", async () => {
    const errorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    mockJournalService.createTransaction.mockRejectedValue(
      new Error("invalid transaction")
    );

    const res = await transactionsRoute.POST(
      request("/api/journals/journal-1/transactions", "POST", {}),
      journalCtx()
    );

    expect(res.status).toBe(500);
    expect(revalidateTag).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("invalidates the journal after editing a transaction", async () => {
    mockJournalService.editTransaction.mockResolvedValue(undefined);

    const res = await transactionRoute.PATCH(
      request("/api/journals/journal-1/transactions/tx-1", "PATCH", {
        amount: 20,
      }),
      transactionCtx()
    );

    expect(res.status).toBe(204);
    expect(mockJournalService.editTransaction).toHaveBeenCalledWith(
      "tx-1",
      { amount: 20 },
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("invalidates the journal after deleting a transaction", async () => {
    mockJournalService.deleteTransaction.mockResolvedValue(undefined);

    const res = await transactionRoute.DELETE(
      request("/api/journals/journal-1/transactions/tx-1", "DELETE"),
      transactionCtx()
    );

    expect(res.status).toBe(204);
    expect(mockJournalService.deleteTransaction).toHaveBeenCalledWith(
      "user-1",
      "tx-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("invalidates the journal after adding tags", async () => {
    mockJournalService.addTags.mockResolvedValue(undefined);

    const res = await tagsRoute.POST(
      request("/api/journals/journal-1/tags", "POST", {
        tags: ["trip"],
      }),
      journalCtx()
    );

    expect(res.status).toBe(201);
    expect(mockJournalService.addTags).toHaveBeenCalledWith(
      "journal-1",
      ["trip"],
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("refuses adding tags for a read collaborator with 403 and no save", async () => {
    const { journalRepository, service } =
      makeJournalServicesWithReaderAndWriter();
    jest
      .mocked(provideJournalServices)
      .mockReturnValue(
        service as unknown as ReturnType<typeof provideJournalServices>
      );

    const res = await tagsRoute.POST(
      request(
        "/api/journals/journal-1/tags",
        "POST",
        { tags: ["trip"] },
        userHeader("reader-1")
      ),
      journalCtx()
    );

    expect(res.status).toBe(403);
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("allows adding tags for a write collaborator with 201", async () => {
    const { journal, journalRepository, service } =
      makeJournalServicesWithReaderAndWriter();
    const addTags = jest.spyOn(service, "addTags");
    jest
      .mocked(provideJournalServices)
      .mockReturnValue(
        service as unknown as ReturnType<typeof provideJournalServices>
      );

    const res = await tagsRoute.POST(
      request(
        "/api/journals/journal-1/tags",
        "POST",
        { tags: ["trip"] },
        userHeader("writer-1")
      ),
      journalCtx()
    );

    expect(res.status).toBe(201);
    expect(addTags).toHaveBeenCalledWith("journal-1", ["trip"], "writer-1");
    expect(journalRepository.save).toHaveBeenCalledTimes(1);
    expect(journal.hasTag("trip")).toBe(true);
  });

  it("invalidates the journal after linking an account", async () => {
    mockJournalService.linkAccount.mockResolvedValue(undefined);

    const res = await journalAccountsRoute.POST(
      request("/api/journals/journal-1/accounts", "POST", {
        accountId: "account-1",
      }),
      journalCtx()
    );

    expect(res.status).toBe(201);
    expect(mockJournalService.linkAccount).toHaveBeenCalledWith(
      {
        id: "journal-1",
        accountId: "account-1",
        ownerId: "user-1",
      },
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("does not create an account when the journal write guard rejects", async () => {
    mockJournalService.ensureJournalAccess.mockRejectedValue({
      code: 403,
      message: "You do not have write access to this journal",
    });

    const res = await journalAccountsRoute.POST(
      request("/api/journals/journal-1/accounts", "POST", {
        account: { type: "cash", name: "Wallet", userId: "user-1" },
      }),
      journalCtx()
    );

    expect(res.status).toBe(403);
    expect(mockAccountService.createAccount).not.toHaveBeenCalled();
    expect(mockJournalService.linkAccount).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("invalidates the journal after unlinking an account", async () => {
    mockJournalService.unlinkAccount.mockResolvedValue(undefined);

    const res = await journalAccountsRoute.DELETE(
      request("/api/journals/journal-1/accounts", "DELETE", {
        accountId: "account-1",
      }),
      journalCtx()
    );

    expect(res.status).toBe(204);
    expect(mockJournalService.unlinkAccount).toHaveBeenCalledWith(
      "journal-1",
      "account-1",
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("invalidates the journal after inviting a collaborator", async () => {
    mockJournalService.inviteCollaborator.mockResolvedValue(undefined);

    const res = await collaboratorsRoute.POST(
      request("/api/journals/journal-1/collaborators", "POST", {
        email: "friend@example.com",
        permission: "editor",
      }),
      journalCtx()
    );

    expect(res.status).toBe(201);
    expect(mockJournalService.inviteCollaborator).toHaveBeenCalledWith({
      journalId: "journal-1",
      userId: "user-1",
      email: "friend@example.com",
      permission: "editor",
    });
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("invalidates the journal after removing a collaborator", async () => {
    mockJournalService.removeCollaborator.mockResolvedValue(undefined);

    const res = await collaboratorsRoute.DELETE(
      request("/api/journals/journal-1/collaborators", "DELETE", {
        userId: "user-2",
      }),
      journalCtx()
    );

    expect(res.status).toBe(204);
    expect(mockJournalService.removeCollaborator).toHaveBeenCalledWith(
      "journal-1",
      "user-2",
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("invalidates the journal after creating a repayment", async () => {
    mockJournalService.createRepayment.mockResolvedValue({
      id: "repayment-1",
    });

    const res = await repaymentsRoute.POST(
      request("/api/journals/journal-1/repayments", "POST", {
        amount: 100,
      }),
      journalCtx()
    );

    expect(res.status).toBe(200);
    expect(mockJournalService.createRepayment).toHaveBeenCalledWith(
      {
        amount: 100,
        journalId: "journal-1",
      },
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("passes the caller to getTransactionsByJournalId", async () => {
    mockJournalService.getTransactionsByJournalId.mockResolvedValue([]);

    const res = await transactionsListRoute.POST(
      request("/api/journals/journal-1/transactions/list", "POST", {
        specs: {},
        options: { orderBy: "date", orderDesc: true },
      }),
      journalCtx()
    );

    expect(res.status).toBe(200);
    expect(mockJournalService.getTransactionsByJournalId).toHaveBeenCalledWith(
      "journal-1",
      {},
      { orderBy: "date", orderDesc: true },
      "user-1"
    );
  });

  it("returns 404 when a non-member lists transactions", async () => {
    mockJournalService.getTransactionsByJournalId.mockRejectedValue({
      code: 404,
      message: "Journal not found",
    });

    const res = await transactionsListRoute.POST(
      request("/api/journals/journal-1/transactions/list", "POST", {
        specs: {},
        options: { orderBy: "date", orderDesc: true },
      }),
      journalCtx()
    );

    expect(res.status).toBe(404);
  });

  it("invalidates the account tag after editing an account", async () => {
    mockAccountService.editAccount.mockResolvedValue(undefined);

    const res = await accountRoute.PATCH(
      request("/api/accounts/account-1", "PATCH", { name: "Wallet" }),
      journalCtx("account-1")
    );

    expect(res.status).toBe(204);
    expect(mockAccountService.editAccount).toHaveBeenCalledWith(
      "account-1",
      {
        name: "Wallet",
      },
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("account:account-1", {
      expire: 0,
    });
  });

  it("invalidates the account tag after deleting an account", async () => {
    mockAccountService.deleteAccount.mockResolvedValue(undefined);

    const res = await accountRoute.DELETE(
      request("/api/accounts/account-1", "DELETE"),
      journalCtx("account-1")
    );

    expect(res.status).toBe(204);
    expect(mockAccountService.deleteAccount).toHaveBeenCalledWith(
      "account-1",
      "user-1"
    );
    expect(revalidateTag).toHaveBeenCalledWith("account:account-1", {
      expire: 0,
    });
  });

  it("invalidates the journal after adding a spending category", async () => {
    mockSpendingCategoryServices.addSpendingCategory.mockResolvedValue({
      id: "category-1",
    });

    const res = await categoriesRoute.POST(
      request("/api/journals/journal-1/categories", "POST", {
        name: "Food",
        limit: 100,
        currency: "VND",
      }),
      journalCtx()
    );

    expect(res.status).toBe(200);
    expect(
      mockSpendingCategoryServices.addSpendingCategory
    ).toHaveBeenCalledWith("journal-1", "Food", 100, "VND", "user-1");
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("invalidates the category tag after deleting a spending category", async () => {
    mockSpendingCategoryServices.deleteSpendingCategory.mockResolvedValue(
      undefined
    );

    const res = await categoriesRoute.DELETE(
      request("/api/journals/journal-1/categories?categoryId=category-1", "DELETE")
    );

    expect(res.status).toBe(204);
    expect(
      mockSpendingCategoryServices.deleteSpendingCategory
    ).toHaveBeenCalledWith("category-1", "user-1");
    expect(revalidateTag).toHaveBeenCalledWith("category:category-1", {
      expire: 0,
    });
  });

  it("invalidates the user tag after updating the profile", async () => {
    mockUserService.updateUserProfile.mockResolvedValue(undefined);

    const res = await meRoute.PATCH(
      request("/api/me", "PATCH", { firstName: "New" })
    );

    expect(res.status).toBe(200);
    expect(mockUserService.updateUserProfile).toHaveBeenCalledWith("user-1", {
      firstName: "New",
    });
    expect(revalidateTag).toHaveBeenCalledWith("user:user-1", {
      expire: 0,
    });
  });

  it("still returns the mutation response when invalidation fails", async () => {
    const errorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    mockJournalService.addTags.mockResolvedValue(undefined);
    jest.mocked(revalidateTag).mockImplementation(() => {
      throw new Error("rate limited");
    });

    const res = await tagsRoute.POST(
      request("/api/journals/journal-1/tags", "POST", { tags: ["trip"] }),
      journalCtx()
    );

    expect(res.status).toBe(201);
    errorSpy.mockRestore();
  });
});
