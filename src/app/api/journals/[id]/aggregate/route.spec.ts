/**
 * @jest-environment node
 */

import { DateTime } from "luxon";
import { NextRequest } from "next/server";
import { JournalAccountResolver } from "@/modules/journals/application/contracts/account-resolver";
import { JournalUserResolver } from "@/modules/journals/application/contracts/user-resolver";
import { JournalServices } from "@/modules/journals/application/services/journal.service";
import { Collaborator } from "@/modules/journals/domain/collaborator";
import { Journal, JournalId } from "@/modules/journals/domain/journal";
import { RichJournal } from "@/modules/journals/domain/rich-journal";
import {
  JournalRepository,
  TransactionRepository,
} from "@/modules/journals/domain/repositories";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { provideReportServices } from "@/modules/reports/reports.module";
import { UserId } from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { POST } from "./route";

jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
  revalidateTag: jest.fn(),
}));

jest.mock("../../../../../modules/journals/journal.module", () => ({
  provideJournalServices: jest.fn(),
}));

jest.mock("../../../../../modules/reports/reports.module", () => ({
  provideReportServices: jest.fn(),
}));

const BODY = {
  journalId: "journal-1",
  month: "202612",
  today: "2026-12-17",
};

function req(headers: Record<string, string> = {}) {
  return new NextRequest(
    "http://localhost/api/journals/journal-1/aggregate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(BODY),
    }
  );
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
      ["reader-1", new Collaborator(new UserId("reader-1"), "read")],
    ]),
    requiresApproval: false,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  });
  const journalRepository = {
    findById: jest.fn().mockResolvedValue(journal),
    findByIdWithTransactions: jest
      .fn()
      .mockImplementation(async () => new RichJournal(journal, [])),
    findByUser: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };
  const transactionRepository = {
    findBy: jest.fn().mockResolvedValue([]),
  };
  const userResolver = {
    resolveMany: jest.fn().mockResolvedValue(
      ["owner-1", "reader-1"].map((id) => ({
        id: new UserId(id),
        email:
          id === "owner-1"
            ? Email.from("owner@example.com")
            : Email.from(`${id}@example.com`),
        firstName: id,
        lastName: "User",
      }))
    ),
  };
  const accountResolver = {
    resolveMany: jest.fn().mockResolvedValue([]),
    resolveCashbackCategories: jest.fn().mockResolvedValue({}),
  };
  return new JournalServices(
    journalRepository as unknown as JournalRepository,
    transactionRepository as unknown as TransactionRepository,
    userResolver as unknown as JournalUserResolver,
    accountResolver as unknown as JournalAccountResolver
  );
}

function useJournalServices(service: JournalServices) {
  jest
    .mocked(provideJournalServices)
    .mockReturnValue(
      service as unknown as ReturnType<typeof provideJournalServices>
    );
}

function useReportServices() {
  const reportServices = {
    getMonthlyAccountSummary: jest
      .fn()
      .mockResolvedValue({ upcomingDues: [], monthlySpends: [] }),
    getMonthlySummary: jest.fn().mockResolvedValue({
      month: "2026-12",
      totalSpent: 0,
      spentChange: 0,
      spendingTags: [],
      accounts: [],
      currency: "VND",
    }),
  };
  jest
    .mocked(provideReportServices)
    .mockReturnValue(
      reportServices as unknown as ReturnType<typeof provideReportServices>
    );
  return reportServices;
}

describe("POST /api/journals/[id]/aggregate", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 200 with the aggregated journal for a member", async () => {
    useJournalServices(makeJournalServices());
    useReportServices();

    const res = await POST(req(userHeader("reader-1")));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      statusCode: 200,
      data: {
        journal: { id: "journal-1", transactions: [] },
        accountSummary: { upcomingDues: [], monthlySpends: [] },
        journalSummary: { month: "2026-12", currency: "VND" },
      },
    });
  });

  it("returns 404 for a non-member", async () => {
    useJournalServices(makeJournalServices());
    useReportServices();

    const res = await POST(req(userHeader("stranger-1")));

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({
      statusCode: 404,
      message: "Journal not found",
    });
  });

  it("returns 401 when the caller is not authenticated", async () => {
    const journalService = makeJournalServices();
    useJournalServices(journalService);
    const reportServices = useReportServices();

    const res = await POST(req());

    expect(res.status).toBe(401);
    expect(reportServices.getMonthlySummary).not.toHaveBeenCalled();
  });
});
