// Chapter 4 of docs/user-guide.md — recording, editing and finding transactions.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { DateTime } from "luxon";
import { ensureSignedIn } from "../helpers/auth";
import { ACCOUNTS } from "../helpers/demo-data";
import { openAccountsPage, openJournal } from "../helpers/navigation";
import { snap } from "../helpers/snap";

const CHAPTER = "04-transactions";

const PREV_MONTH_DATE_INPUT = DateTime.now()
  .minus({ months: 1 })
  .set({ day: 20 })
  .toFormat("yyyy/MM/dd");

const CREATE_TOAST = "Tạo giao dịch thành công!";

function visible(locator: Locator): Locator {
  return locator.filter({ visible: true });
}

/** Transaction row titles (the h4 in each row). */
function txTitles(page: Page, title: string): Locator {
  return visible(
    page.getByRole("heading", { level: 4, name: title, exact: true })
  );
}

function rowOf(titleLocator: Locator): Locator {
  return titleLocator.locator(
    "xpath=ancestor::div[contains(concat(' ', normalize-space(@class), ' '), ' grid-cols-9 ')][1]"
  );
}

function txRow(page: Page, title: string): Locator {
  return rowOf(txTitles(page, title).first());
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
 */
const CATEGORY_SELECT = 0;
const ACCOUNT_SELECT = 2;

async function chooseOption(
  page: Page,
  dialog: Locator,
  selectIndex: number,
  optionName: string
): Promise<void> {
  await dialog.getByRole("combobox").nth(selectIndex).click();
  await page
    .getByRole("option", { name: optionName, exact: true })
    .click();
}

/** Opens the tags multi-select and adds (and selects) a brand-new tag. */
async function addAndSelectTag(
  page: Page,
  dialog: Locator,
  tag: string
): Promise<void> {
  await dialog.getByRole("button").filter({ hasText: "Ví dụ: Ăn uống" }).click();
  const search = page.getByPlaceholder("Search...");
  await search.fill(tag);
  const addOption = page
    .getByRole("option")
    .filter({ hasText: `Add "${tag}" to list` });
  await expect(addOption).toBeVisible();
  await addOption.click();
  // The domain title-cases tag names: "food-drink" is stored as "Food-drink".
  const tagOption = page
    .getByRole("option")
    .filter({ hasText: new RegExp(`^${tag}$`, "i") });
  await expect(tagOption).toBeVisible();
  await tagOption.click();
  await page.keyboard.press("Escape");
  await expect(search).toBeHidden();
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
  await expect(
    dialog.page().getByText(CREATE_TOAST).last(),
  ).toBeVisible();
}

async function clearToasts(page: Page, text: string): Promise<void> {
  await expect(page.getByText(text)).toHaveCount(0, { timeout: 15_000 });
}

test("Chapter 4: Record transactions", async ({ page }) => {
  await test.step("Open the transactions tab", async () => {
    await ensureSignedIn(page);
    await openJournal(page);
    await expect(
      page.getByRole("tab", { name: "Giao dịch", exact: true })
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      visible(page.getByText("Chưa có giao dịch nào"))
    ).toBeVisible();
    await snap(page, CHAPTER, 1, "transactions-empty");
  });

  await test.step("Create the Team dinner expense", async () => {
    const dialog = await openNewTransactionDialog(page);
    await dialog.getByLabel("Tiêu đề", { exact: true }).fill("Team dinner");
    await dialog.getByLabel("Số tiền", { exact: true }).fill("1200000");
    await chooseOption(
      page,
      dialog,
      ACCOUNT_SELECT,
      ACCOUNTS.credit.displayName
    );
    await addAndSelectTag(page, dialog, "food-drink");
    await dialog
      .getByLabel("Ghi chú", { exact: true })
      .fill("Monthly team dinner");
    await snap(page, CHAPTER, 2, "new-transaction-dialog", {
      targets: dialog.getByRole("button", {
        name: "Lưu giao dịch",
        exact: true,
      }),
    });

    await submitTransaction(dialog);
    const title = txTitles(page, "Team dinner");
    await expect(title).toBeVisible();
    await snap(page, CHAPTER, 2, "team-dinner-created", {
      targets: [title, page.getByText(CREATE_TOAST).last()],
    });
    await clearToasts(page, CREATE_TOAST);
  });

  await test.step("Create the Coffee beans expense", async () => {
    const dialog = await openNewTransactionDialog(page);
    await dialog.getByLabel("Tiêu đề", { exact: true }).fill("Coffee beans");
    await dialog.getByLabel("Số tiền", { exact: true }).fill("250000");
    await chooseOption(page, dialog, ACCOUNT_SELECT, ACCOUNTS.cash.displayName);
    await selectExistingTag(page, dialog, "food-drink");
    await submitTransaction(dialog);
    const title = txTitles(page, "Coffee beans");
    await expect(title).toBeVisible();
    await snap(page, CHAPTER, 3, "coffee-created", {
      targets: [title, page.getByText(CREATE_TOAST).last()],
    });
    await clearToasts(page, CREATE_TOAST);
  });

  await test.step("Record freelance income", async () => {
    const dialog = await openNewTransactionDialog(page);
    await dialog.getByRole("radio", { name: "Thu nhập" }).click();
    await dialog
      .getByLabel("Tiêu đề", { exact: true })
      .fill("Freelance payment");
    await dialog.getByLabel("Số tiền", { exact: true }).fill("5000000");
    await chooseOption(
      page,
      dialog,
      ACCOUNT_SELECT,
      ACCOUNTS.debit.displayName
    );
    await addAndSelectTag(page, dialog, "income");
    await submitTransaction(dialog);
    const title = txTitles(page, "Freelance payment");
    await expect(title).toBeVisible();
    await snap(page, CHAPTER, 4, "income-created", {
      targets: [title, page.getByText(CREATE_TOAST).last()],
    });
    await clearToasts(page, CREATE_TOAST);
  });

  await test.step("Record last month's groceries", async () => {
    const dialog = await openNewTransactionDialog(page);
    await dialog
      .getByLabel("Tiêu đề", { exact: true })
      .fill("November groceries");
    await dialog.getByLabel("Số tiền", { exact: true }).fill("2300000");
    const dateInput = dialog.getByPlaceholder("yyyy/MM/dd");
    await dateInput.fill(PREV_MONTH_DATE_INPUT);
    await chooseOption(
      page,
      dialog,
      ACCOUNT_SELECT,
      ACCOUNTS.credit.displayName
    );
    await addAndSelectTag(page, dialog, "groceries");
    await snap(page, CHAPTER, 5, "backdated-date", { targets: dateInput });
    await submitTransaction(dialog);
    await clearToasts(page, CREATE_TOAST);
  });

  await test.step("Browse to the previous month", async () => {
    const summaryCard = visible(
      page.locator('[data-slot="card"]').filter({ hasText: "Tóm tắt hàng tháng" })
    );
    const prevButton = summaryCard.getByRole("button").first();
    const nextButton = summaryCard.getByRole("button").last();

    await prevButton.click();
    await expect(txTitles(page, "November groceries")).toBeVisible();
    await expect(txTitles(page, "Team dinner & karaoke")).toHaveCount(0);
    await expect(txTitles(page, "Coffee beans")).toHaveCount(0);
    await snap(page, CHAPTER, 6, "previous-month");

    await nextButton.click();
    await expect(txTitles(page, "Coffee beans")).toBeVisible();
  });

  await test.step("Search transactions by title", async () => {
    const search = page.getByPlaceholder("Tìm kiếm...");
    await search.fill("coffee");
    await expect(txTitles(page, "Coffee beans")).toBeVisible();
    await expect(txTitles(page, "Team dinner")).toHaveCount(0);
    await snap(page, CHAPTER, 7, "search-filtered", {
      targets: [search, txTitles(page, "Coffee beans")],
    });
    await search.fill("");
    await expect(txTitles(page, "Team dinner")).toBeVisible();
  });

  await test.step("Filter by account", async () => {
    await page.getByRole("button", { name: "Lọc theo tài khoản" }).click();
    const cashRadio = page.getByRole("radio", {
      name: ACCOUNTS.cash.displayName,
      exact: true,
    });
    await cashRadio.click();
    await expect(txTitles(page, "Coffee beans")).toBeVisible();
    await expect(txTitles(page, "Team dinner")).toHaveCount(0);
    await snap(page, CHAPTER, 8, "account-filtered", {
      targets: [cashRadio, txTitles(page, "Coffee beans")],
    });
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(txTitles(page, "Team dinner")).toBeVisible();
    await page.keyboard.press("Escape");
  });

  await test.step("View a transaction's details", async () => {
    await txRow(page, "Team dinner")
      .getByRole("button", { name: "Open menu" })
      .click();
    await page
      .getByRole("menuitem", { name: "Chi tiết", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Chi tiết giao dịch")).toBeVisible();
    await expect(
      dialog.getByLabel("Tiêu đề", { exact: true })
    ).toHaveValue("Team dinner");
    await snap(page, CHAPTER, 9, "view-dialog");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  await test.step("Edit the Team dinner transaction", async () => {
    await txRow(page, "Team dinner")
      .getByRole("button", { name: "Open menu" })
      .click();
    await page
      .getByRole("menuitem", { name: "Chỉnh sửa", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Chỉnh sửa giao dịch")).toBeVisible();
    const titleInput = dialog.getByLabel("Tiêu đề", { exact: true });
    await titleInput.fill("Team dinner & karaoke");
    await snap(page, CHAPTER, 10, "edit-dialog", { targets: titleInput });
    await dialog
      .getByRole("button", { name: "Lưu giao dịch", exact: true })
      .click();
    await expect(dialog).toBeHidden();
    const editedTitle = txTitles(page, "Team dinner & karaoke");
    await expect(editedTitle).toBeVisible();
    await snap(page, CHAPTER, 10, "edited-row", { targets: editedTitle });
  });

  await test.step("Duplicate a transaction", async () => {
    await txRow(page, "Team dinner & karaoke")
      .getByRole("button", { name: "Open menu" })
      .click();
    await page
      .getByRole("menuitem", { name: "Tạo bản sao", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Tạo bản sao giao dịch")).toBeVisible();
    await submitTransaction(dialog);
    const titles = txTitles(page, "Team dinner & karaoke");
    await expect(titles).toHaveCount(2);
    await snap(page, CHAPTER, 11, "duplicate-created", {
      targets: [titles.nth(0), titles.nth(1)],
    });
    await clearToasts(page, CREATE_TOAST);
  });

  await test.step("Delete the duplicate", async () => {
    const firstRow = rowOf(txTitles(page, "Team dinner & karaoke").nth(0));
    await firstRow.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("menuitem", { name: "Xóa", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Xác nhận xóa giao dịch")).toBeVisible();
    const confirmButton = dialog.getByRole("button", {
      name: "Có, xóa giao dịch",
      exact: true,
    });
    await snap(page, CHAPTER, 12, "delete-confirm", {
      targets: confirmButton,
    });
    await confirmButton.click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByText("Successfully deleted transaction").last()
    ).toBeVisible();
    const remaining = txTitles(page, "Team dinner & karaoke");
    await expect(remaining).toHaveCount(1);
    await clearToasts(page, "Successfully deleted transaction");
    await snap(page, CHAPTER, 12, "after-delete", { targets: remaining });
  });

  await test.step("Deleting an in-use account is refused", async () => {
    await openAccountsPage(page);
    const creditCard = visible(
      page.locator('[data-slot="card"]').filter({
        hasText: ACCOUNTS.credit.displayName,
      })
    );
    await creditCard.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("menuitem", { name: "Xóa", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Xác nhận xóa tài khoản")).toBeVisible();
    await dialog.getByRole("button", { name: "Có", exact: true }).click();
    const refusal = page.getByText(
      "Tài khoản này vẫn đang được một sổ chi tiêu sử dụng hoặc có giao dịch. Hãy gỡ liên kết trước."
    );
    await expect(refusal.last()).toBeVisible();
    await snap(page, CHAPTER, 13, "delete-refused", {
      targets: refusal.last(),
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await clearToasts(
      page,
      "Tài khoản này vẫn đang được một sổ chi tiêu sử dụng hoặc có giao dịch. Hãy gỡ liên kết trước."
    );
  });

  await test.step("Unlinking an in-use account is refused", async () => {
    await openJournal(page);
    await page.getByRole("tab", { name: "Tài khoản", exact: true }).click();
    const cashCard = visible(
      page.locator('[data-slot="card"]').filter({
        hasText: ACCOUNTS.cash.displayName,
      })
    );
    await cashCard.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("menuitem", { name: "Hủy liên kết" }).click();
    const refusalText =
      "Could not unlink selected account: Account is already in use in some transactions or repayments";
    const refusal = page.getByText(refusalText);
    await expect(refusal.last()).toBeVisible();
    await snap(page, CHAPTER, 14, "unlink-refused", {
      targets: refusal.last(),
    });
    await clearToasts(page, refusalText);
  });
});
