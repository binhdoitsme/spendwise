// Chapter 2 of docs/user-guide.md — create and open a finance journal.
import { expect, test } from "@playwright/test";
import { ensureSignedIn } from "../helpers/auth";
import { JOURNAL_CURRENCY, JOURNAL_TITLE } from "../helpers/demo-data";
import { snap } from "../helpers/snap";

const CHAPTER = "02-journals";

test("Chapter 2: Create a finance journal", async ({ page }) => {
  await test.step("Open the journals page", async () => {
    await ensureSignedIn(page);
    await expect(page.getByText("Chưa có sổ chi tiêu nào")).toBeVisible();
    await snap(page, CHAPTER, 1, "journals-empty");
  });

  await test.step("Start creating a journal", async () => {
    await page.getByRole("button", { name: "Tạo sổ chi tiêu mới" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await snap(page, CHAPTER, 2, "new-journal-dialog");
  });

  await test.step("Create the Weekend Getaways journal", async () => {
    const dialog = page.getByRole("dialog");
    await dialog
      .getByLabel("Tên sổ chi tiêu", { exact: true })
      .fill(JOURNAL_TITLE);
    await dialog.getByRole("combobox").click();
    await page
      .getByRole("option", { name: JOURNAL_CURRENCY, exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "Tạo sổ chi tiêu", exact: true })
      .click();

    const createdCard = page.getByText(JOURNAL_TITLE, { exact: true });
    const toast = page.getByText("Successfully created journal!");
    await expect(createdCard).toBeVisible();
    await expect(toast).toBeVisible();
    await snap(page, CHAPTER, 3, "journal-created", {
      targets: [createdCard, toast],
    });
    // Let the toast clear so the journal page shot stays clean.
    await expect(toast).toBeHidden({ timeout: 15_000 });
  });

  await test.step("Open the journal", async () => {
    await page.getByText(JOURNAL_TITLE, { exact: true }).click();
    await expect(page).toHaveURL(/\/journals\/[^/]+$/);
    await expect(page.getByRole("tab", { name: "Giao dịch" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Tài khoản" })).toBeVisible();
    await expect(
      page.getByRole("tab", { name: "Quyền truy cập" })
    ).toBeVisible();
    await expect(page.getByText("Chưa có giao dịch nào").first()).toBeVisible();
    await snap(page, CHAPTER, 4, "journal-detail-empty");
  });
});
