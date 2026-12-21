// Chapter 5 of docs/user-guide.md — per-journal spending categories (budgets).
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ensureSignedIn } from "../helpers/auth";
import { openJournal } from "../helpers/navigation";
import { snap } from "../helpers/snap";

const CHAPTER = "05-spending-categories";

const CATEGORY_NAME = "Food & Drinks";
const CATEGORY_LIMIT = "2000000";

function visible(locator: Locator): Locator {
  return locator.filter({ visible: true });
}

function txRowTitle(page: Page, title: string): Locator {
  return visible(
    page.getByRole("heading", { level: 4, name: title, exact: true })
  );
}

function categoryBox(page: Page, name: string): Locator {
  return visible(
    page.locator("div.space-y-1.rounded-lg").filter({ hasText: name })
  );
}

test("Chapter 5: Budget with spending categories", async ({ page }) => {
  await test.step("See the empty spending categories card", async () => {
    await ensureSignedIn(page);
    await openJournal(page);
    await expect(page.getByText("Quỹ chi tiêu", { exact: true })).toBeVisible();
    await expect(page.getByText("Chưa có quỹ chi tiêu nào.")).toBeVisible();
    await snap(page, CHAPTER, 1, "categories-empty");
  });

  await test.step("Create the Food & Drinks category", async () => {
    await page.getByRole("button", { name: "Thêm quỹ" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Thêm quỹ")).toBeVisible();
    await dialog.getByLabel("Tên quỹ", { exact: true }).fill(CATEGORY_NAME);
    await dialog
      .getByLabel("Hạn mức", { exact: true })
      .fill(CATEGORY_LIMIT);
    await snap(page, CHAPTER, 2, "add-category-dialog", {
      targets: dialog.getByRole("button", { name: "Lưu quỹ", exact: true }),
    });
    await dialog.getByRole("button", { name: "Lưu quỹ", exact: true }).click();
    await expect(dialog).toBeHidden();
    const toast = page.getByText("Category created successfully!");
    await expect(toast).toBeVisible();
    await expect(categoryBox(page, CATEGORY_NAME)).toBeVisible();
    await snap(page, CHAPTER, 2, "category-created", {
      targets: categoryBox(page, CATEGORY_NAME),
    });
    await expect(toast).toBeHidden({ timeout: 15_000 });
  });

  await test.step("Assign the category to a transaction", async () => {
    const title = txRowTitle(page, "Team dinner & karaoke");
    const row = title.locator(
      "xpath=ancestor::div[contains(concat(' ', normalize-space(@class), ' '), ' grid-cols-9 ')][1]"
    );
    await row.getByRole("button", { name: "Open menu" }).click();
    await page
      .getByRole("menuitem", { name: "Chỉnh sửa", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Chỉnh sửa giao dịch")).toBeVisible();
    // Combobox 0 is the category select (Quỹ).
    const categorySelect = dialog.getByRole("combobox").nth(0);
    await categorySelect.click();
    await page
      .getByRole("option", { name: CATEGORY_NAME, exact: true })
      .click();
    await snap(page, CHAPTER, 3, "category-assigned", {
      targets: categorySelect,
    });
    await dialog
      .getByRole("button", { name: "Lưu giao dịch", exact: true })
      .click();
    await expect(dialog).toBeHidden();
  });

  await test.step("Watch the progress bar track spending", async () => {
    const box = categoryBox(page, CATEGORY_NAME);
    await expect(box).toBeVisible();
    // 1,200,000 of 2,000,000 = 60% — the yellow band. The Progress wrapper
    // renders the fill through the indicator's translateX (100 - 60 = 40%).
    await expect(box.getByRole("progressbar")).toHaveClass(/bg-yellow-400/);
    await expect(
      box.locator('[data-slot="progress-indicator"]')
    ).toHaveAttribute("style", /translateX\(-40%\)/);
    await expect(box).toContainText(/1\.200\.000\s*₫\s*\/\s*2\.000\.000\s*₫/);
    await expect(box).toContainText(/Còn lại:\s*800\.000\s*₫/);
    await snap(page, CHAPTER, 4, "category-progress", { targets: box });
  });

  await test.step("Delete the category", async () => {
    const box = categoryBox(page, CATEGORY_NAME);
    await box.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("menuitem", { name: "Xoá", exact: true }).click();
    const toast = page.getByText("Category deleted successfully!");
    await expect(toast).toBeVisible();
    await expect(categoryBox(page, CATEGORY_NAME)).toHaveCount(0);
    await expect(page.getByText("Chưa có quỹ chi tiêu nào.")).toBeVisible();
    // The transaction survives the category's deletion.
    const survivor = txRowTitle(page, "Team dinner & karaoke");
    await expect(survivor).toBeVisible();
    await snap(page, CHAPTER, 5, "category-deleted", { targets: survivor });
  });
});
