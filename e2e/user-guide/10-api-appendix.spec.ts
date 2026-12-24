// Chapter 10 of docs/user-guide.md — API-only features, executed for truth.
import { expect, test } from "@playwright/test";
import { DateTime } from "luxon";
import {
  COLLABORATOR_EMAIL,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  JOURNAL_CURRENCY,
  JOURNAL_TITLE,
} from "../helpers/demo-data";

const SCRATCH_TITLE = "API Scratch Pad";
const SCRATCH_RENAMED = "API Scratch Pad (renamed)";

test("Chapter 10: API-only features", async ({ page }) => {
  const api = page.request;
  let scratchId = "";
  let accountId = "";
  let userId = "";
  let demoJournalId = "";

  await test.step("Sign in via the API", async () => {
    const response = await api.post("/api/sessions", {
      data: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
    });
    expect(response.status()).toBe(201);
  });

  await test.step("Locate the demo journal", async () => {
    await page.goto("/journals");
    await expect(
      page.getByRole("heading", { name: "Sổ chi tiêu của tôi" })
    ).toBeVisible();
    await page
      .locator('[data-slot="card"]')
      .filter({ hasText: JOURNAL_TITLE })
      .filter({ visible: true })
      .click();
    await expect(page).toHaveURL(/\/journals\/[^/]+$/);
    demoJournalId = new URL(page.url()).pathname.split("/").pop()!;
    expect(demoJournalId.length).toBeGreaterThan(0);
  });

  await test.step("Create a scratch journal via the API", async () => {
    const response = await api.post("/api/journals", {
      data: { title: SCRATCH_TITLE, currency: JOURNAL_CURRENCY },
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    scratchId = body.data.id;
    expect(scratchId).toBeTruthy();
    expect(body.data.title).toBe(SCRATCH_TITLE);
    expect(body.data.currency).toBe(JOURNAL_CURRENCY);
  });

  await test.step("Rename the scratch journal", async () => {
    const response = await api.put(`/api/journals/${scratchId}`, {
      data: { title: SCRATCH_RENAMED },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.title).toBe(SCRATCH_RENAMED);
  });

  await test.step("Archive the scratch journal", async () => {
    const response = await api.post(`/api/journals/${scratchId}/archive`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data).toEqual({ id: scratchId });

    const journalResponse = await api.get(`/api/journals/${scratchId}`);
    expect(journalResponse.status()).toBe(200);
    const journalBody = await journalResponse.json();
    expect(journalBody.data.isArchived).toBe(true);
  });

  await test.step("Confirm archived journals refuse new transactions", async () => {
    const accountsResponse = await api.get("/api/accounts");
    expect(accountsResponse.ok()).toBeTruthy();
    const accountsBody = await accountsResponse.json();
    const activeAccount = (
      accountsBody.data.accounts as { id: string; status: string }[]
    ).find((account) => account.status === "active");
    expect(activeAccount).toBeTruthy();
    accountId = activeAccount!.id;

    const meResponse = await api.get("/api/me");
    expect(meResponse.status()).toBe(200);
    const meBody = await meResponse.json();
    userId = meBody.data.id;

    const response = await api.post(
      `/api/journals/${scratchId}/transactions`,
      {
        data: {
          title: "Rejected entry",
          amount: 1000,
          date: DateTime.now().toISO(),
          account: accountId,
          tags: ["archive-check"],
          type: "EXPENSE",
          paidBy: userId,
        },
      }
    );
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Bad Request");
    expect(body.data.code).toBe("TX-001");
    expect(body.data.message).toBe(
      "Cannot add transactions to an archived journal"
    );
  });

  await test.step("Unarchive the scratch journal", async () => {
    const response = await api.delete(`/api/journals/${scratchId}/archive`);
    expect(response.status()).toBe(200);
    const journalResponse = await api.get(`/api/journals/${scratchId}`);
    const journalBody = await journalResponse.json();
    expect(journalBody.data.isArchived).toBe(false);
  });

  await test.step("Delete the scratch journal", async () => {
    const response = await api.delete(`/api/journals/${scratchId}`);
    expect(response.status()).toBe(204);
    const goneResponse = await api.get(`/api/journals/${scratchId}`);
    expect(goneResponse.status()).toBe(404);
  });

  await test.step("Fetch the aggregated journal report", async () => {
    const month = DateTime.now().toFormat("yyyyMM");
    const today = DateTime.now().toISODate()!;
    const response = await api.post(
      `/api/journals/${demoJournalId}/aggregate`,
      { data: { journalId: demoJournalId, month, today } }
    );
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.journal.id).toBe(demoJournalId);
    expect(body.data.journalSummary.month).toBe(month);
    // Server-side summary counts expenses only: 1,200,000 + 250,000 (chapters
    // 4-5) + 200,000 + 100,000 (chapter 9).
    expect(body.data.journalSummary.totalSpent).toBe(1750000);
    expect(body.data.journalSummary.currency).toBe(JOURNAL_CURRENCY);
    expect(body.data.journalSummary.spendingTags).toEqual(
      expect.arrayContaining([{ name: "Food-drink", amount: 1750000 }])
    );
    expect(Array.isArray(body.data.accountSummary.upcomingDues)).toBe(true);
  });

  await test.step("Invite a read-only collaborator via the API", async () => {
    // The Access tab always grants "write"; the API also accepts "read".
    const invite = await api.post(
      `/api/journals/${demoJournalId}/collaborators`,
      { data: { email: COLLABORATOR_EMAIL, permission: "read" } }
    );
    expect(invite.status()).toBe(201);

    const journalResponse = await api.get(`/api/journals/${demoJournalId}`);
    expect(journalResponse.status()).toBe(200);
    const journalBody = await journalResponse.json();
    const collaborator = (
      journalBody.data.collaborators as {
        user: { id: string; email: string };
        permission: string;
      }[]
    ).find(({ user }) => user.email === COLLABORATOR_EMAIL);
    expect(collaborator).toBeTruthy();
    expect(collaborator!.permission).toBe("read");

    // Clean up so the demo journal ends the run as it started.
    const remove = await api.delete(
      `/api/journals/${demoJournalId}/collaborators`,
      { data: { userId: collaborator!.user.id } }
    );
    expect(remove.status()).toBe(204);
  });
});
