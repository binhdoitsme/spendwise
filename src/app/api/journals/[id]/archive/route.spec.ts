/**
 * @jest-environment node
 */

import { DateTime } from "luxon";
import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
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
import { DELETE, POST } from "./route";

jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
  revalidateTag: jest.fn(),
}));

jest.mock("../../../../../modules/journals/journal.module", () => ({
  provideJournalServices: jest.fn(),
}));

function req(headers: Record<string, string> = {}, method = "POST") {
  return new NextRequest("http://localhost/api/journals/journal-1/archive", {
    method,
    headers,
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

function ctx(id = "journal-1") {
  return { params: Promise.resolve({ id }) };
}

function makeJournalServices(isArchived = false) {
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
    isArchived,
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

function useJournalServices(service: JournalServices) {
  jest
    .mocked(provideJournalServices)
    .mockReturnValue(
      service as unknown as ReturnType<typeof provideJournalServices>
    );
}

describe("POST /api/journals/[id]/archive", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 200 and archives the journal for a write collaborator", async () => {
    const { journal, journalRepository, service } = makeJournalServices();
    useJournalServices(service);

    const res = await POST(req(userHeader("writer-1")), ctx());

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      statusCode: 200,
      data: { id: "journal-1" },
    });
    expect(journal.isArchived).toBe(true);
    expect(journalRepository.save).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("returns 403 and archives nothing for a read collaborator", async () => {
    const { journal, journalRepository, service } = makeJournalServices();
    useJournalServices(service);

    const res = await POST(req(userHeader("reader-1")), ctx());

    expect(res.status).toBe(403);
    expect(journal.isArchived).toBe(false);
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns 404 and archives nothing for a non-member", async () => {
    const { journal, journalRepository, service } = makeJournalServices();
    useJournalServices(service);

    const res = await POST(req(userHeader("stranger-1")), ctx());

    expect(res.status).toBe(404);
    expect(journal.isArchived).toBe(false);
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns 401 when the caller is not authenticated", async () => {
    const { journalRepository, service } = makeJournalServices();
    useJournalServices(service);

    const res = await POST(req({}), ctx());

    expect(res.status).toBe(401);
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/journals/[id]/archive", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 200 and unarchives the journal for a write collaborator", async () => {
    const { journal, journalRepository, service } = makeJournalServices(true);
    useJournalServices(service);

    const res = await DELETE(
      req(userHeader("writer-1"), "DELETE"),
      ctx()
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      statusCode: 200,
      data: { id: "journal-1" },
    });
    expect(journal.isArchived).toBe(false);
    expect(journalRepository.save).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", {
      expire: 0,
    });
  });

  it("returns 403 and unarchives nothing for a read collaborator", async () => {
    const { journal, journalRepository, service } = makeJournalServices(true);
    useJournalServices(service);

    const res = await DELETE(
      req(userHeader("reader-1"), "DELETE"),
      ctx()
    );

    expect(res.status).toBe(403);
    expect(journal.isArchived).toBe(true);
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns 404 and unarchives nothing for a non-member", async () => {
    const { journal, journalRepository, service } = makeJournalServices(true);
    useJournalServices(service);

    const res = await DELETE(
      req(userHeader("stranger-1"), "DELETE"),
      ctx()
    );

    expect(res.status).toBe(404);
    expect(journal.isArchived).toBe(true);
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
