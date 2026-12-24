// Chapter 9 of docs/user-guide.md — credit-card cashback categories and the
// monthly cashback / effective-cost view.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ensureSignedIn } from "../helpers/auth";
import { ACCOUNTS } from "../helpers/demo-data";
import { openAccountsPage, openJournal } from "../helpers/navigation";
import { snap } from "../helpers/snap";

const CHAPTER = "09-card-cashback";

const SAVED_TOAST = "Đã lưu danh mục";
const CREATE_TOAST = "Tạo giao dịch thành công!";

function visible(locator: Locator): Locator {
  return locator.filter({ visible: true });
}

/** The cashback month card, identified by its stats labels. */
function monthCard(page: Page): Locator {
  return visible(
    page.locator('[data-slot="card"]').filter({ hasText: "Chi tiêu trên thẻ" })
  );
}

/** The cashback categories card, identified by its add button. */
function categoriesCard(page: Page): Locator {
  return page
    .getByRole("button", { name: "Thêm danh mục" })
    .locator("xpath=ancestor::div[@data-slot='card'][1]");
}

/** One category row: the parent of the nth name input. */
function categoryRow(page: Page, index: number): Locator {
  return page
    .locator('input[aria-label="Tên"]')
    .nth(index)
    .locator("xpath=..");
}

async function openCreditCard(page: Page): Promise<void> {
  await openAccountsPage(page);
  await page.getByRole("link", { name: ACCOUNTS.credit.displayName }).click();
  await expect(page).toHaveURL(/\/accounts\/[^/]+$/);
  // Known issue KI-06: the client router cache can serve a previous visit's
  // payload after a mutation, showing stale cashback numbers. The API is
  // already fresh, so reload to read the card's latest values.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: ACCOUNTS.credit.displayName })
  ).toBeVisible();
}

/** The stats grid at the top of the cashback month card. */
function monthStats(page: Page): Locator {
  return monthCard(page).locator("div.grid").first();
}

const SUMMARY_REFRESH_PATH = "/api/reports/cashback";

function savedToast(page: Page): Locator {
  return page.getByText(SAVED_TOAST).last();
}

async function clearSavedToasts(page: Page): Promise<void> {
  // Sonner queues toasts beyond its visible limit, so a burst of saved
  // toasts drains slowly (about four seconds each); only clear them right
  // before a screenshot that must not contain toasts.
  await expect(page.getByText(SAVED_TOAST)).toHaveCount(0, {
    timeout: 90_000,
  });
}

/**
 * Runs a category action and waits for the summary refetch that
 * `refreshCurrent` fires after the categories list reloads and applies.
 * That proves the mutation settled and the rows remounted before the next
 * field edit.
 */
async function refreshAfterAction(
  page: Page,
  action: () => Promise<void>
): Promise<void> {
  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === SUMMARY_REFRESH_PATH &&
      response.request().method() === "POST" &&
      response.ok()
  );
  await action();
  const response = await refreshed;
  await response.finished().catch(() => undefined);
}

/**
 * Commits one inline field and waits until its refetch-driven row remount,
 * so the next edit never races the remount.
 */
async function commitField(
  page: Page,
  input: Locator,
  value: string
): Promise<void> {
  await input.fill(value);
  await input.evaluate((el) => el.setAttribute("data-e2e-stale", "true"));
  await refreshAfterAction(page, () => input.press("Enter"));
  await expect(savedToast(page)).toBeVisible();
  // The refetch bumps the rows' key; a fresh unmarked input proves the
  // remount happened before the next edit.
  await expect
    .poll(() => input.evaluate((el) => !el.hasAttribute("data-e2e-stale")))
    .toBe(true);
  await expect(input).toHaveValue(value);
}

async function openSettingsTab(page: Page): Promise<void> {
  await page.getByRole("tab", { name: "Cài đặt" }).click();
  await expect(page.getByRole("tab", { name: "Cài đặt" })).toHaveAttribute(
    "data-state",
    "active"
  );
}

/** Transaction row titles (the h4 in each row). */
function txTitles(page: Page, title: string): Locator {
  return visible(
    page.getByRole("heading", { level: 4, name: title, exact: true })
  );
}

async function openNewTransactionDialog(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Tạo giao dịch mới" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Tạo giao dịch mới")).toBeVisible();
  return dialog;
}

/**
 * The transaction form has three selects in DOM order:
 * 0 = category (Quỹ), 1 = paid by (Người thanh toán), 2 = account (Tài khoản).
 * For a credit account the cashback select is appended after the account one.
 */
const ACCOUNT_SELECT = 2;
const CASHBACK_SELECT = 3;

async function chooseOption(
  page: Page,
  dialog: Locator,
  selectIndex: number,
  optionName: string
): Promise<void> {
  await dialog.getByRole("combobox").nth(selectIndex).click();
  await page.getByRole("option", { name: optionName, exact: true }).click();
}

/** Opens the tags multi-select and picks an existing tag. */
async function selectExistingTag(
  page: Page,
  dialog: Locator,
  tag: string
): Promise<void> {
  await dialog.getByRole("button").filter({ hasText: "Ví dụ: Ăn uống" }).click();
  const search = page.getByPlaceholder("Search...");
  await search.fill(tag);
  const tagOption = page
    .getByRole("option")
    .filter({ hasText: new RegExp(`^${tag}$`, "i") });
  await expect(tagOption).toBeVisible();
  await tagOption.click();
  await page.keyboard.press("Escape");
  await expect(search).toBeHidden();
}

async function submitTransaction(dialog: Locator): Promise<void> {
  await dialog
    .getByRole("button", { name: "Lưu giao dịch", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(dialog.page().getByText(CREATE_TOAST).last()).toBeVisible();
}

async function clearToasts(page: Page, text: string): Promise<void> {
  await expect(page.getByText(text)).toHaveCount(0, { timeout: 90_000 });
}

test("Chapter 9: Track card cashback", async ({ page }) => {
  await test.step("Open the credit card's cashback section", async () => {
    await ensureSignedIn(page);
    await openCreditCard(page);

    // The page splits the month's report from the card's settings.
    await expect(page.getByRole("tab", { name: "Tổng quan" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Cài đặt" })).toBeVisible();

    const month = monthCard(page);
    await expect(month.getByText("Hoàn tiền", { exact: true })).toBeVisible();
    await expect(month.getByText("Chi tiêu trên thẻ")).toBeVisible();
    await expect(month.getByText("Hoàn tiền nhận được")).toBeVisible();
    await expect(month.getByText("Chi phí thực tế")).toBeVisible();
    // No categories yet: the existing team dinner earns nothing.
    await expect(month).toContainText(/1\.200\.000\s*₫/);
    await expect(month).toContainText(/−0\s*₫/);
    await expect(month.getByText("không hoàn tiền")).toBeVisible();

    await snap(page, CHAPTER, 1, "cashback-section", {
      targets: [monthStats(page), page.getByRole("tablist")],
    });
  });

  await test.step("Add cashback categories", async () => {
    await openSettingsTab(page);
    const categories = categoriesCard(page);
    const addButton = categories.getByRole("button", {
      name: "Thêm danh mục",
    });
    await expect(
      categories.getByRole("radio", { name: "Không có mặc định" })
    ).toBeChecked();
    await expect(page.locator('input[aria-label="Tên"]')).toHaveCount(0);

    // Dining: 10% with a 20,000 ₫ monthly cap.
    await refreshAfterAction(page, () => addButton.click());
    await expect(savedToast(page)).toBeVisible();
    await expect(page.locator('input[aria-label="Tên"]')).toHaveCount(1);
    await commitField(
      page,
      categoryRow(page, 0).locator('input[aria-label="Tên"]'),
      "Dining"
    );
    await commitField(
      page,
      categoryRow(page, 0).locator('input[aria-label="Tỷ lệ"]'),
      "10"
    );
    await refreshAfterAction(page, () =>
      categoryRow(page, 0)
        .getByRole("checkbox", { name: "Không giới hạn" })
        .click()
    );
    await expect(savedToast(page)).toBeVisible();
    await expect(
      categoryRow(page, 0).getByRole("checkbox", { name: "Không giới hạn" })
    ).not.toBeChecked();
    await commitField(
      page,
      categoryRow(page, 0).locator('input[aria-label="Hạn mức tháng"]'),
      "20000"
    );

    // Everyday: 0.3% with no cap, made the card's default.
    await refreshAfterAction(page, () => addButton.click());
    await expect(savedToast(page)).toBeVisible();
    await expect(page.locator('input[aria-label="Tên"]')).toHaveCount(2);
    await commitField(
      page,
      categoryRow(page, 1).locator('input[aria-label="Tên"]'),
      "Everyday"
    );
    await commitField(
      page,
      categoryRow(page, 1).locator('input[aria-label="Tỷ lệ"]'),
      "0.3"
    );
    await refreshAfterAction(page, () =>
      categoryRow(page, 1).getByRole("radio", { name: "Mặc định" }).click()
    );
    await expect(savedToast(page)).toBeVisible();
    await expect(
      categoryRow(page, 1).getByRole("radio", { name: "Mặc định" })
    ).toBeChecked();

    // The table keeps the saved values and the default radio.
    const names = page.locator('input[aria-label="Tên"]');
    await expect(names.nth(0)).toHaveValue("Dining");
    await expect(names.nth(1)).toHaveValue("Everyday");
    await expect(
      categoryRow(page, 0).locator('input[aria-label="Hạn mức tháng"]')
    ).toHaveValue("20000");
    await expect(
      categoryRow(page, 0).getByRole("checkbox", { name: "Không giới hạn" })
    ).not.toBeChecked();
    await expect(
      categoryRow(page, 1).getByRole("checkbox", { name: "Không giới hạn" })
    ).toBeChecked();
    await expect(
      categoryRow(page, 1).getByRole("radio", { name: "Mặc định" })
    ).toBeChecked();
    await expect(
      categories.getByRole("radio", { name: "Không có mặc định" })
    ).not.toBeChecked();

    await clearSavedToasts(page);
    await snap(page, CHAPTER, 2, "categories", {
      targets: [addButton, categoryRow(page, 0), categoryRow(page, 1)],
    });

    // No reload: switching back to Overview must show the summary refetched
    // after the category edits — the team dinner now earns Everyday's 0.3%.
    await page.getByRole("tab", { name: "Tổng quan" }).click();
    await expect(page.getByRole("tab", { name: "Tổng quan" })).toHaveAttribute(
      "data-state",
      "active"
    );
    const refreshedMonth = monthCard(page);
    await expect(refreshedMonth).toContainText(/1\.200\.000\s*₫/);
    await expect(refreshedMonth).toContainText(/−3\.600\s*₫/);
    await expect(refreshedMonth).toContainText(/1\.196\.400\s*₫/);
    const refreshedDinner = refreshedMonth
      .getByText("Team dinner & karaoke")
      .locator("xpath=../..");
    await expect(refreshedDinner).toContainText(/\+3\.600\s*₫/);
    await expect(refreshedDinner).toContainText("Everyday");
    await expect(refreshedDinner).toContainText("(mặc định)");
  });

  await test.step("Record an expense with a cashback category", async () => {
    await openJournal(page);
    const dialog = await openNewTransactionDialog(page);
    await dialog
      .getByLabel("Tiêu đề", { exact: true })
      .fill("Lunch with clients");
    await dialog.getByLabel("Số tiền", { exact: true }).fill("200000");
    await chooseOption(
      page,
      dialog,
      ACCOUNT_SELECT,
      ACCOUNTS.credit.displayName
    );

    const cashbackSelect = dialog.getByRole("combobox").nth(CASHBACK_SELECT);
    await expect(cashbackSelect).toBeVisible();
    // The card's default is preselected; pick Dining explicitly.
    await chooseOption(page, dialog, CASHBACK_SELECT, "Dining · 10%");
    const estimate = dialog.getByText(
      /≈ \+20\.000\s*₫ hoàn tiền · Dining 10%/
    );
    await expect(estimate).toBeVisible();

    await selectExistingTag(page, dialog, "food-drink");
    await snap(page, CHAPTER, 3, "transaction-dialog", {
      targets: [cashbackSelect, estimate],
    });

    await submitTransaction(dialog);
    await expect(txTitles(page, "Lunch with clients")).toBeVisible();
    await clearToasts(page, CREATE_TOAST);
  });

  await test.step("Read the month's cashback and effective cost", async () => {
    await openCreditCard(page);
    const month = monthCard(page);
    // 1,200,000 + 200,000 spent; 3,600 (Everyday) + 20,000 (Dining) cashback.
    await expect(month).toContainText(/1\.400\.000\s*₫/);
    await expect(month).toContainText(/−23\.600\s*₫/);
    await expect(month).toContainText(/1\.376\.400\s*₫/);
    // Dining earned its full 20,000 ₫ cap; Everyday is the default.
    await expect(month).toContainText(/trên hạn mức 20\.000\s*₫/);
    await expect(month.getByText("mặc định", { exact: true })).toBeVisible();
    await expect(month.getByText("20.000 ₫", { exact: true })).toBeVisible();
    await expect(month.getByText("3.600 ₫", { exact: true })).toBeVisible();

    // Per-transaction pills.
    const lunchRow = month
      .getByText("Lunch with clients")
      .locator("xpath=../..");
    await expect(lunchRow).toContainText(/\+20\.000\s*₫/);
    await expect(lunchRow).toContainText("Dining");
    const dinnerRow = month
      .getByText("Team dinner & karaoke")
      .locator("xpath=../..");
    await expect(dinnerRow).toContainText(/\+3\.600\s*₫/);
    await expect(dinnerRow).toContainText("Everyday");
    await expect(dinnerRow).toContainText("(mặc định)");

    await snap(page, CHAPTER, 4, "month-summary", {
      targets: [
        monthStats(page),
        month
          .getByText("Hoàn tiền theo danh mục tháng này")
          .locator("xpath=.."),
      ],
    });
  });

  await test.step("Watch a category hit its monthly cap", async () => {
    await openJournal(page);
    const dialog = await openNewTransactionDialog(page);
    await dialog.getByLabel("Tiêu đề", { exact: true }).fill("Coffee beans bulk");
    await dialog.getByLabel("Số tiền", { exact: true }).fill("100000");
    await chooseOption(
      page,
      dialog,
      ACCOUNT_SELECT,
      ACCOUNTS.credit.displayName
    );
    await chooseOption(page, dialog, CASHBACK_SELECT, "Dining · 10%");
    await selectExistingTag(page, dialog, "food-drink");
    await submitTransaction(dialog);
    await expect(txTitles(page, "Coffee beans bulk")).toBeVisible();
    await clearToasts(page, CREATE_TOAST);

    await openCreditCard(page);
    const month = monthCard(page);
    // Dining's cap is already exhausted, so the new expense earns nothing.
    await expect(month).toContainText(/1\.500\.000\s*₫/);
    await expect(month).toContainText(/−23\.600\s*₫/);
    await expect(month).toContainText(/1\.476\.400\s*₫/);
    const capLabel = month.getByText("đã đạt hạn mức", { exact: true });
    await expect(capLabel).toBeVisible();
    await expect(capLabel).toHaveClass(/text-amber-600/);

    const coffeeRow = month
      .getByText("Coffee beans bulk")
      .locator("xpath=../..");
    await expect(coffeeRow).toContainText("hết hạn mức");
    await snap(page, CHAPTER, 5, "cap-reached", {
      targets: [capLabel, coffeeRow],
    });
  });

  await test.step("Switch to another month", async () => {
    const month = monthCard(page);
    await page.getByRole("button", { name: "Tháng trước" }).click();

    // November: the groceries fall back to the default Everyday category.
    await expect(month).toContainText(/2\.300\.000\s*₫/);
    await expect(month).toContainText(/−6\.900\s*₫/);
    await expect(month).toContainText(/2\.293\.100\s*₫/);
    const groceryRow = month
      .getByText("November groceries")
      .locator("xpath=../..");
    await expect(groceryRow).toContainText(/\+6\.900\s*₫/);
    await expect(groceryRow).toContainText("Everyday");
    await expect(groceryRow).toContainText("(mặc định)");

    // The per-category breakdown stays visible.
    const breakdown = month
      .getByText("Hoàn tiền theo danh mục tháng này")
      .locator("xpath=..");
    await expect(breakdown).toContainText("Dining");
    await expect(breakdown).toContainText("Everyday");
    await expect(breakdown.getByText("6.900 ₫", { exact: true })).toBeVisible();

    await snap(page, CHAPTER, 6, "previous-month", {
      targets: [
        page.getByRole("button", { name: "Tháng trước" }),
        monthStats(page),
        breakdown,
      ],
    });
  });
});
