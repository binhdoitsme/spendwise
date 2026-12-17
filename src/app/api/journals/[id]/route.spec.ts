/**
 * @jest-environment node
 */

import { NextRequest } from "next/server";
import { JournalDetailedDto } from "@/modules/journals/application/dto/dtos.types";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { GET } from "./route";

jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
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

function req(headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost/api/journals/journal-1", {
    headers: { ...USER_HEADER, ...headers },
  });
}

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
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
