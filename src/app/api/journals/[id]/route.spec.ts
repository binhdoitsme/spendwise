/**
 * @jest-environment node
 */

import { DateTime } from "luxon";
import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import { JournalDetailedDto } from "@/modules/journals/application/dto/dtos.types";
import { JournalServices } from "@/modules/journals/application/services/journal.service";
import { JournalUserResolver } from "@/modules/journals/application/contracts/user-resolver";
import { JournalAccountResolver } from "@/modules/journals/application/contracts/account-resolver";
import { Collaborator } from "@/modules/journals/domain/collaborator";
import { Journal, JournalId } from "@/modules/journals/domain/journal";
import {
  JournalRepository,
  TransactionRepository,
} from "@/modules/journals/domain/repositories";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { UserId } from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DELETE, GET, PUT } from "./route";

jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
  revalidateTag: jest.fn(),
}));

jest.mock("../../../../modules/journals/journal.module", () => ({
  provideJournalServices: jest.fn(),
}));

const journal: JournalDetailedDto = {
  id: "journal-1",
  ownerId: "user-1",
  ownerEmail: "owner@example.com",
  ownerFirstName: "Owner",
  ownerLastName: "User",
  title: "Trip",
  currency: "VND",
  isArchived: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  tags: [],
  accounts: [],
  collaborators: [],
  transactions: [],
  repayments: [],
};

const USER_HEADER = {
  "X-User-ID": JSON.stringify({
    userId: "member-1",
    email: "member@example.com",
    firstName: "Member",
    lastName: "User",
  }),
};

function req(
  headers: Record<string, string> = {},
  init: { method?: string; body?: unknown } = {}
) {
  return new NextRequest("http://localhost/api/journals/journal-1", {
    method: init.method,
    headers: { ...USER_HEADER, ...headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

function userHeader(userId: string) {
  return {
    "X-User-ID": JSON.stringify({
      userId,
      email: `${userId}@example.com`,
      firstName: "Test",
      lastName: "User",
    }),
  };
}

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

function makeJournalServices() {
  const now = DateTime.utc();
  const journal = Journal.restore({
    id: new JournalId("journal-1"),
    ownerId: new UserId("owner-1"),
    ownerEmail: Email.from("owner@example.com"),
    title: "Trip",
    currency: "VND",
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
    findByIdWithTransactions: jest.fn().mockResolvedValue(undefined),
    findByUser: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  const service = new JournalServices(
    journalRepository as unknown as JournalRepository,
    {} as unknown as TransactionRepository,
    {} as unknown as JournalUserResolver,
    {} as unknown as JournalAccountResolver
  );
  return { journal, journalRepository, service };
}

describe("GET /api/journals/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(provideJournalServices).mockReturnValue({
      getJournalById: jest.fn().mockResolvedValue(journal),
    } as unknown as ReturnType<typeof provideJournalServices>);
  });

  it("returns 200 with an ETag when no If-None-Match is sent", async () => {
    const res = await GET(req({}), ctx("journal-1"));
    expect(res.status).toBe(200);
    expect(res.headers.get("etag")).toMatch(/^"[0-9a-f]{64}"$/);
    expect(res.headers.get("cache-control")).toBe("no-cache");
  });

  it("returns 304 with no body when If-None-Match matches", async () => {
    const first = await GET(req({}), ctx("journal-1"));
    const etag = first.headers.get("etag")!;
    const second = await GET(req({ "if-none-match": etag }), ctx("journal-1"));
    expect(second.status).toBe(304);
    expect(await second.text()).toBe("");
    expect(second.headers.get("etag")).toBe(etag);
    expect(second.headers.get("cache-control")).toBe("no-cache");
  });

  it("returns 200 when If-None-Match does not match", async () => {
    const res = await GET(req({ "if-none-match": '"stale"' }), ctx("journal-1"));
    expect(res.status).toBe(200);
    expect(res.headers.get("etag")).toMatch(/^"[0-9a-f]{64}"$/);
  });

  it("returns 404 without an ETag when the caller is not a member", async () => {
    const getJournalById = jest
      .fn()
      .mockRejectedValue({ code: 404, message: "Journal not found" });
    jest.mocked(provideJournalServices).mockReturnValue({
      getJournalById,
    } as unknown as ReturnType<typeof provideJournalServices>);

    const res = await GET(
      req({ "X-User-ID": JSON.stringify({ userId: "stranger-1" }) }),
      ctx("journal-1")
    );

    expect(res.status).toBe(404);
    expect(res.headers.get("etag")).toBeNull();
    expect(getJournalById).toHaveBeenCalledWith("journal-1", "stranger-1");
  });

  it("returns 404 when the journal does not exist", async () => {
    jest.mocked(provideJournalServices).mockReturnValue({
      getJournalById: jest
        .fn()
        .mockRejectedValue({ code: 404, message: "Journal not found" }),
    } as unknown as ReturnType<typeof provideJournalServices>);
    const res = await GET(req({}), ctx("missing"));
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({
      statusCode: 404,
      message: "Journal not found: missing",
    });
  });

  it("returns 500 when the journal read fails for a non-404 reason", async () => {
    jest.mocked(provideJournalServices).mockReturnValue({
      getJournalById: jest.fn().mockRejectedValue(new Error("database down")),
    } as unknown as ReturnType<typeof provideJournalServices>);
    const res = await GET(req({}), ctx("journal-1"));
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({
      statusCode: 500,
      error: "Internal Server Error",
    });
  });
});

describe("PUT /api/journals/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 200 when a write collaborator updates the journal", async () => {
    const { journal, journalRepository, service } = makeJournalServices();
    jest
      .mocked(provideJournalServices)
      .mockReturnValue(
        service as unknown as ReturnType<typeof provideJournalServices>
      );

    const res = await PUT(
      req(userHeader("writer-1"), {
        method: "PUT",
        body: { title: "Renamed" },
      }),
      ctx("journal-1")
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      statusCode: 200,
      data: { id: "journal-1", title: "Renamed" },
    });
    expect(journal.title).toBe("Renamed");
    expect(journalRepository.save).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("returns 403 and saves nothing when a read collaborator updates the journal", async () => {
    const { journal, journalRepository, service } = makeJournalServices();
    jest
      .mocked(provideJournalServices)
      .mockReturnValue(
        service as unknown as ReturnType<typeof provideJournalServices>
      );

    const res = await PUT(
      req(userHeader("reader-1"), {
        method: "PUT",
        body: { title: "Nope" },
      }),
      ctx("journal-1")
    );

    expect(res.status).toBe(403);
    expect(journal.title).toBe("Trip");
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/journals/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 204 and deletes the journal for its owner", async () => {
    const { journalRepository, service } = makeJournalServices();
    jest
      .mocked(provideJournalServices)
      .mockReturnValue(
        service as unknown as ReturnType<typeof provideJournalServices>
      );

    const res = await DELETE(
      req(userHeader("owner-1"), { method: "DELETE" }),
      ctx("journal-1")
    );

    expect(res.status).toBe(204);
    expect(journalRepository.delete).toHaveBeenCalledTimes(1);
    const deletedId = journalRepository.delete.mock
      .calls[0][0] as JournalId;
    expect(deletedId).toBeInstanceOf(JournalId);
    expect(deletedId.value).toBe("journal-1");
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("returns 403 and deletes nothing when a write collaborator deletes", async () => {
    const { journalRepository, service } = makeJournalServices();
    jest
      .mocked(provideJournalServices)
      .mockReturnValue(
        service as unknown as ReturnType<typeof provideJournalServices>
      );

    const res = await DELETE(
      req(userHeader("writer-1"), { method: "DELETE" }),
      ctx("journal-1")
    );

    expect(res.status).toBe(403);
    expect(journalRepository.delete).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns 404 and deletes nothing when a non-member deletes", async () => {
    const { journalRepository, service } = makeJournalServices();
    jest
      .mocked(provideJournalServices)
      .mockReturnValue(
        service as unknown as ReturnType<typeof provideJournalServices>
      );

    const res = await DELETE(
      req(userHeader("stranger-1"), { method: "DELETE" }),
      ctx("journal-1")
    );

    expect(res.status).toBe(404);
    expect(journalRepository.delete).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
