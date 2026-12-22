// Chapter 7 of docs/user-guide.md — sharing a journal with collaborators.
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  completeProfileViaApi,
  ensureSignedIn,
  registerUser,
} from "../helpers/auth";
import {
  COLLABORATOR_EMAIL,
  COLLABORATOR_PASSWORD,
  COLLABORATOR_PROFILE,
} from "../helpers/demo-data";
import { openJournal } from "../helpers/navigation";
import { snap } from "../helpers/snap";

const CHAPTER = "07-access";
const COLLABORATOR_NAME = `${COLLABORATOR_PROFILE.firstName} ${COLLABORATOR_PROFILE.lastName} (${COLLABORATOR_EMAIL})`;
const INVITED_TOAST = "Collaborator invited successfully!";

function visible(locator: Locator): Locator {
  return locator.filter({ visible: true });
}

function collabRow(page: Page, email: string): Locator {
  return visible(page.locator("ul li").filter({ hasText: email }));
}

test("Chapter 7: Share the journal", async ({ page, request }) => {
  await test.step("Register the second demo user via the API", async () => {
    // The invitee must already have a SpendWise account.
    await registerUser(request, COLLABORATOR_EMAIL, COLLABORATOR_PASSWORD);
    await completeProfileViaApi(
      request,
      COLLABORATOR_EMAIL,
      COLLABORATOR_PASSWORD,
      COLLABORATOR_PROFILE
    );
  });

  await test.step("Open the Access tab", async () => {
    await ensureSignedIn(page);
    await openJournal(page);
    await page
      .getByRole("tab", { name: "Quyền truy cập", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Mời", exact: true })
    ).toBeVisible();
    // Only the owner is on the list so far.
    await expect(
      visible(page.locator("ul li").filter({ hasText: "@spendwise.dev" }))
    ).toHaveCount(1);
    await expect(collabRow(page, COLLABORATOR_EMAIL)).toHaveCount(0);
    await snap(page, CHAPTER, 1, "access-owner-only");
  });

  await test.step("Invite a collaborator", async () => {
    await page.getByRole("button", { name: "Mời", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Chia sẻ sổ chi tiêu")).toBeVisible();
    await dialog.getByLabel("Email", { exact: true }).fill(COLLABORATOR_EMAIL);
    const shareButton = dialog.getByRole("button", {
      name: "Chia sẻ",
      exact: true,
    });
    await snap(page, CHAPTER, 2, "invite-dialog", { targets: shareButton });
    await shareButton.click();
    await expect(dialog).toBeHidden();
    const toast = page.getByText(INVITED_TOAST);
    await expect(toast).toBeVisible();
    const row = collabRow(page, COLLABORATOR_EMAIL);
    await expect(row).toContainText(COLLABORATOR_NAME);
    await expect(row).toContainText("write");
    await snap(page, CHAPTER, 2, "collaborator-invited", {
      targets: [row, toast],
    });
  });

  await test.step("Remove the collaborator", async () => {
    await expect(page.getByText(INVITED_TOAST)).toHaveCount(0, {
      timeout: 15_000,
    });
    const row = collabRow(page, COLLABORATOR_EMAIL);
    await row.getByRole("button").click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByText("Xác nhận xóa quyền truy cập")
    ).toBeVisible();
    await expect(dialog).toContainText(COLLABORATOR_NAME);
    const confirm = dialog.getByRole("button", {
      name: "Có, xóa quyền truy cập",
      exact: true,
    });
    await snap(page, CHAPTER, 3, "remove-confirm", { targets: confirm });
    await confirm.click();
    await expect(dialog).toBeHidden();
    // Known issue: removing a collaborator does not refresh the cached
    // journal, so the list stays stale until the journal data is loaded
    // again (reload).
    await page.reload();
    await page
      .getByRole("tab", { name: "Quyền truy cập", exact: true })
      .click();
    await expect(collabRow(page, COLLABORATOR_EMAIL)).toHaveCount(0);
    await expect(
      visible(page.locator("ul li").filter({ hasText: "@spendwise.dev" }))
    ).toHaveCount(1);
    await snap(page, CHAPTER, 3, "collaborator-removed");
  });
});
