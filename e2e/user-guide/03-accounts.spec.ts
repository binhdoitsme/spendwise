// Chapter 3 of docs/user-guide.md — personal accounts and linking them to a journal.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ensureSignedIn } from "../helpers/auth";
import { ACCOUNTS } from "../helpers/demo-data";
import { openAccountsPage, openJournal } from "../helpers/navigation";
import { snap } from "../helpers/snap";

const CHAPTER = "03-accounts";

function accountCard(page: Page, displayName: string): Locator {
  // Next.js keeps previously visited routes mounted but hidden; only the
  // visible card is the one on screen.
  return page
    .locator('[data-slot="card"]')
    .filter({ hasText: displayName })
    .filter({ visible: true });
}

async function chooseType(
  page: Page,
  dialog: Locator,
  typeLabel: string
): Promise<void> {
  await dialog.getByRole("combobox").click();
  await page.getByRole("option", { name: typeLabel, exact: true }).click();
}

async function createAccount(
  page: Page,
  build: (dialog: Locator) => Promise<void>
): Promise<void> {
  await page.getByRole("button", { name: "Tạo tài khoản mới" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await build(dialog);
  await dialog
    .getByRole("button", { name: "Lưu tài khoản", exact: true })
    .click();
  await expect(dialog).toBeHidden();
}

test("Chapter 3: Set up your accounts", async ({ page }) => {
  await test.step("Open the accounts page", async () => {
    await ensureSignedIn(page);
    await openAccountsPage(page);
    await expect(
      page.getByText("Không có tài khoản nào trong mục này")
    ).toBeVisible();
    await snap(page, CHAPTER, 1, "accounts-empty");
  });

  await test.step("Create the cash wallet", async () => {
    await createAccount(page, async (dialog) => {
      await dialog
        .getByLabel("Tên tài khoản", { exact: true })
        .fill(ACCOUNTS.cash.name);
    });
    const card = accountCard(page, ACCOUNTS.cash.displayName);
    await expect(card).toBeVisible();
    await snap(page, CHAPTER, 2, "cash-created", { targets: card });
  });

  await test.step("Create the VCB debit card", async () => {
    await createAccount(page, async (dialog) => {
      await chooseType(page, dialog, "Thẻ ghi nợ");
      await dialog
        .getByLabel("Tên tài khoản", { exact: true })
        .fill(ACCOUNTS.debit.name);
      await dialog
        .getByLabel("Ngân hàng", { exact: true })
        .fill("Vietcombank");
      await dialog.getByLabel("4 số cuối", { exact: true }).fill("1234");
    });
    const card = accountCard(page, ACCOUNTS.debit.displayName);
    await expect(card).toBeVisible();
    await snap(page, CHAPTER, 3, "debit-created", { targets: card });
  });

  await test.step("Create the Techcombank Visa credit card", async () => {
    await page.getByRole("button", { name: "Tạo tài khoản mới" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await chooseType(page, dialog, "Thẻ tín dụng");
    await dialog
      .getByLabel("Tên tài khoản", { exact: true })
      .fill(ACCOUNTS.credit.name);
    await dialog.getByLabel("Ngân hàng", { exact: true }).fill("Techcombank");
    await dialog.getByLabel("4 số cuối", { exact: true }).fill("5678");
    await dialog.getByLabel("Ngày sao kê", { exact: true }).fill("5");
    await dialog.getByLabel("Số ngày miễn lãi", { exact: true }).fill("25");
    await dialog
      .getByLabel("Hạn mức tín dụng", { exact: true })
      .fill("20000000");
    await dialog
      .getByLabel("Expiration", { exact: true })
      .fill("2027-12-31");
    await snap(page, CHAPTER, 4, "credit-form");
    await dialog
      .getByRole("button", { name: "Lưu tài khoản", exact: true })
      .click();
    await expect(dialog).toBeHidden();
    const card = accountCard(page, ACCOUNTS.credit.displayName);
    await expect(card).toBeVisible();
    await snap(page, CHAPTER, 4, "credit-created", { targets: card });
  });

  await test.step("Create the home loan", async () => {
    await page.getByRole("button", { name: "Tạo tài khoản mới" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await chooseType(page, dialog, "Khoản vay");
    await dialog
      .getByLabel("Tên tài khoản", { exact: true })
      .fill(ACCOUNTS.loan.name);
    await dialog.getByLabel("Ngân hàng", { exact: true }).fill("BIDV");
    await dialog
      .getByLabel("Ngày bắt đầu vay", { exact: true })
      .fill("2026-01-01");
    await dialog
      .getByLabel("Ngày kết thúc vay", { exact: true })
      .fill("2031-01-01");
    const amountInput = dialog.getByLabel("Số tiền gốc", { exact: true });
    await amountInput.fill("500000000");
    await dialog
      .getByRole("button", { name: "Lưu tài khoản", exact: true })
      .click();

    // Known issue: the loan form hands the amount to the schema as a string,
    // so the browser form refuses to save. Documented in the guide.
    const validationError = dialog.getByText(
      "Invalid input: expected number, received string"
    );
    await expect(validationError).toBeVisible();
    await snap(page, CHAPTER, 5, "loan-form-error", {
      targets: [amountInput, validationError],
    });

    // Work around through the API, then reload the accounts page.
    const response = await page.request.post("/api/accounts", {
      data: {
        type: "loan",
        name: ACCOUNTS.loan.name,
        bankName: "BIDV",
        loanStartDate: "2026-01-01",
        loanEndDate: "2031-01-01",
        originalAmount: 500000000,
      },
    });
    expect(response.status(), await response.text()).toBe(201);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Tài khoản của tôi" })
    ).toBeVisible();
    const card = accountCard(page, ACCOUNTS.loan.displayName);
    await expect(card).toBeVisible();
    await snap(page, CHAPTER, 5, "loan-created", { targets: card });
  });

  await test.step("See all four accounts", async () => {
    for (const account of [
      ACCOUNTS.cash,
      ACCOUNTS.debit,
      ACCOUNTS.credit,
      ACCOUNTS.loan,
    ]) {
      await expect(accountCard(page, account.displayName)).toBeVisible();
    }
    await snap(page, CHAPTER, 6, "accounts-all");
  });

  await test.step("Open the credit card's detail page", async () => {
    await page
      .getByRole("link", { name: ACCOUNTS.credit.displayName })
      .click();
    await expect(page).toHaveURL(/\/accounts\/[^/]+$/);
    await expect(
      page.getByRole("heading", { name: ACCOUNTS.credit.displayName })
    ).toBeVisible();
    await expect(page.getByText("Tổng quan chi tiêu")).toBeVisible();
    await expect(
      page.getByText("Chưa có chi tiêu nào được ghi nhận.")
    ).toBeVisible();
    await snap(page, CHAPTER, 7, "credit-detail-empty");
    await page.getByRole("link", { name: "Quay lại tài khoản" }).click();
    await expect(page).toHaveURL(/\/accounts$/);
  });

  await test.step("Edit the debit card", async () => {
    const card = accountCard(page, ACCOUNTS.debit.displayName);
    await card.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("menuitem", { name: "Chỉnh sửa" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Chỉnh sửa tài khoản")).toBeVisible();
    const bankInput = dialog.getByLabel("Ngân hàng", { exact: true });
    await expect(bankInput).toHaveValue("Vietcombank");
    await bankInput.fill("Vietcombank North");
    await dialog
      .getByRole("button", { name: "Lưu tài khoản", exact: true })
      .click();
    await expect(dialog).toBeHidden();

    // Re-open in read-only View to show the saved bank name.
    await card.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("menuitem", { name: "Xem" }).click();
    const viewDialog = page.getByRole("dialog");
    await expect(viewDialog.getByText("Xem tài khoản")).toBeVisible();
    const savedBank = viewDialog.getByLabel("Ngân hàng", { exact: true });
    await expect(savedBank).toHaveValue("Vietcombank North");
    await snap(page, CHAPTER, 8, "debit-edited", { targets: savedBank });
    await page.keyboard.press("Escape");
    await expect(viewDialog).toBeHidden();
  });

  await test.step("Deactivate and reactivate the loan", async () => {
    const activeLoanCard = accountCard(page, ACCOUNTS.loan.displayName);
    await activeLoanCard
      .getByRole("switch", { name: "Đang hoạt động" })
      .click();
    await expect(activeLoanCard).toBeHidden();

    await page
      .getByRole("tab", { name: "Không hoạt động", exact: true })
      .click();
    const inactiveLoanCard = accountCard(page, ACCOUNTS.loan.displayName);
    await expect(inactiveLoanCard).toBeVisible();
    await expect(
      inactiveLoanCard.getByText("Không hoạt động", { exact: true }).first()
    ).toBeVisible();
    await snap(page, CHAPTER, 9, "loan-deactivated", {
      targets: inactiveLoanCard,
    });

    await inactiveLoanCard
      .getByRole("switch", { name: "Đang hoạt động" })
      .click();
    await expect(inactiveLoanCard).toBeHidden();
    await page
      .getByRole("tab", { name: "Đang hoạt động", exact: true })
      .click();
    await expect(accountCard(page, ACCOUNTS.loan.displayName)).toBeVisible();
  });

  await test.step("Link accounts into the journal", async () => {
    await openJournal(page);
    await page.getByRole("tab", { name: "Tài khoản", exact: true }).click();
    await expect(
      page.getByText("Chưa có tài khoản nào được thêm")
    ).toBeVisible();

    const linkable = [
      ACCOUNTS.cash,
      ACCOUNTS.debit,
      ACCOUNTS.credit,
      ACCOUNTS.loan,
    ];
    for (const account of linkable) {
      await page.getByRole("button", { name: "Liên kết tài khoản" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText("Link your Account")).toBeVisible();
      await dialog.getByText(account.displayName, { exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(
        page.getByText("Successfully linked account to journal!").last()
      ).toBeVisible();
    }

    await expect(
      page.getByText("Successfully linked account to journal!")
    ).toHaveCount(0, { timeout: 15_000 });
    for (const account of linkable) {
      await expect(accountCard(page, account.displayName)).toBeVisible();
    }
    await snap(page, CHAPTER, 10, "journal-accounts-linked");
  });

  await test.step("Unlink and delete a spare account", async () => {
    // Create the spare card on the accounts page.
    await openAccountsPage(page);
    await createAccount(page, async (dialog) => {
      await chooseType(page, dialog, "Thẻ ghi nợ");
      await dialog
        .getByLabel("Tên tài khoản", { exact: true })
        .fill(ACCOUNTS.spare.name);
      await dialog
        .getByLabel("Ngân hàng", { exact: true })
        .fill("Vietcombank");
      await dialog.getByLabel("4 số cuối", { exact: true }).fill("9999");
    });
    await expect(accountCard(page, ACCOUNTS.spare.displayName)).toBeVisible();

    // Link it into the journal, then unlink it again.
    await openJournal(page);
    await page.getByRole("tab", { name: "Tài khoản", exact: true }).click();
    await page.getByRole("button", { name: "Liên kết tài khoản" }).click();
    const linkDialog = page.getByRole("dialog");
    await expect(linkDialog.getByText("Link your Account")).toBeVisible();
    await linkDialog
      .getByText(ACCOUNTS.spare.displayName, { exact: true })
      .click();
    await expect(linkDialog).toBeHidden();

    const spareCard = accountCard(page, ACCOUNTS.spare.displayName);
    await expect(spareCard).toBeVisible();
    await expect(
      page.getByText("Successfully linked account to journal!")
    ).toHaveCount(0, { timeout: 15_000 });

    await spareCard.getByRole("button", { name: "Open menu" }).click();
    const unlinkItem = page.getByRole("menuitem", { name: "Hủy liên kết" });
    await expect(unlinkItem).toBeVisible();
    await snap(page, CHAPTER, 11, "spare-unlink-menu", { targets: unlinkItem });
    await unlinkItem.click();
    await expect(spareCard).toBeHidden();
    await expect(
      page.getByText("Successfully unlinked account from journal!").last()
    ).toBeVisible();

    // Delete the now-unlinked spare account from the accounts page.
    await openAccountsPage(page);
    const spareOnAccounts = accountCard(page, ACCOUNTS.spare.displayName);
    await expect(spareOnAccounts).toBeVisible();
    await expect(
      page.getByText("Successfully unlinked account from journal!")
    ).toHaveCount(0, { timeout: 15_000 });
    await spareOnAccounts.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("menuitem", { name: "Xóa" }).click();
    const deleteDialog = page.getByRole("dialog");
    await expect(deleteDialog.getByText("Xác nhận xóa tài khoản")).toBeVisible();
    const yesButton = deleteDialog.getByRole("button", {
      name: "Có",
      exact: true,
    });
    await snap(page, CHAPTER, 11, "spare-delete-confirm", {
      targets: yesButton,
    });
    await yesButton.click();
    await expect(deleteDialog).toBeHidden();
    await expect(spareOnAccounts).toHaveCount(0);
    await snap(page, CHAPTER, 11, "spare-deleted");
  });
});
