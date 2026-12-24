// Chapter 8 of docs/user-guide.md — monthly summaries and account reporting.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ensureSignedIn } from "../helpers/auth";
import { ACCOUNTS } from "../helpers/demo-data";
import { openAccountsPage, openJournal } from "../helpers/navigation";
import { snap } from "../helpers/snap";

const CHAPTER = "08-reporting";

function visible(locator: Locator): Locator {
  return locator.filter({ visible: true });
}

function cardWithText(page: Page, text: string): Locator {
  return visible(page.locator('[data-slot="card"]').filter({ hasText: text }));
}

test("Chapter 8: Read your summaries", async ({ page }) => {
  await test.step("Read the journal's monthly summary", async () => {
    await ensureSignedIn(page);
    await openJournal(page);

    const summary = cardWithText(page, "Tóm tắt hàng tháng");
    await expect(summary).toBeVisible();
    await expect(summary).toContainText("Tổng chi tiêu");
    // The card adds every transaction of the month (income included) and
    // compares it with the previous month: 6,450,000 - 2,300,000.
    await expect(summary).toContainText(/6\.450\.000\s*₫/);
    await expect(summary).toContainText(/\+4\.150\.000\s*₫/);
    await expect(summary).toContainText("Hạng mục chi tiêu nhiều nhất");
    await expect(summary).toContainText("Income");
    await expect(summary).toContainText("Food drink");
    await expect(summary).toContainText(/5\.000\.000\s*₫/);
    await expect(summary).toContainText(/1\.450\.000\s*₫/);
    await expect(summary).toContainText("Phân bổ theo tài khoản");
    await expect(summary).toContainText(ACCOUNTS.credit.displayName);
    await expect(summary).toContainText(ACCOUNTS.cash.displayName);
    await expect(summary).toContainText(ACCOUNTS.debit.displayName);
    await snap(page, CHAPTER, 1, "monthly-summary", { targets: summary });
  });

  await test.step("See the usage breakdown", async () => {
    const usage = cardWithText(page, "Đã tiêu (");
    await expect(usage).toBeVisible();
    await expect(usage).toContainText(/Đã tiêu \(tháng \d+ năm \d+\)/);
    await expect(usage).toContainText(ACCOUNTS.debit.displayName);
    await expect(usage).toContainText(/5\.000\.000\s*₫/);
    await expect(usage).toContainText(ACCOUNTS.loan.displayName);
    await expect(usage).toContainText(/0\s*₫/);
    await expect(usage).toContainText(ACCOUNTS.cash.displayName);
    await expect(usage).toContainText(/250\.000\s*₫/);
    await expect(usage).toContainText(ACCOUNTS.credit.displayName);
    await expect(usage).toContainText(/1\.200\.000\s*₫/);
    await snap(page, CHAPTER, 2, "usage-breakdown", { targets: usage });
  });

  await test.step("Review account summaries on the accounts page", async () => {
    await openAccountsPage(page);
    const creditCard = visible(
      page
        .locator('[data-slot="card"]')
        .filter({ hasText: ACCOUNTS.credit.displayName })
    );
    await expect(creditCard).toContainText("Đã tiêu tháng này");
    await expect(creditCard).toContainText(/1\.200\.000\s*₫/);
    const debitCard = visible(
      page
        .locator('[data-slot="card"]')
        .filter({ hasText: ACCOUNTS.debit.displayName })
    );
    await expect(debitCard).toContainText(/5\.000\.000\s*₫/);
    const cashCard = visible(
      page
        .locator('[data-slot="card"]')
        .filter({ hasText: ACCOUNTS.cash.displayName })
    );
    await expect(cashCard).toContainText(/250\.000\s*₫/);
    await snap(page, CHAPTER, 3, "accounts-summaries");
  });

  await test.step("Revisit the credit card's detail page", async () => {
    await page
      .getByRole("link", { name: ACCOUNTS.credit.displayName })
      .click();
    await expect(page).toHaveURL(/\/accounts\/[^/]+$/);
    await expect(
      page.getByRole("heading", { name: ACCOUNTS.credit.displayName })
    ).toBeVisible();
    await expect(page.getByText("Tổng quan chi tiêu")).toBeVisible();
    // 1,200,000 of the 20,000,000 limit = 6% used this statement period.
    const usageItem = visible(
      page.locator("div.space-y-1").filter({ hasText: "Đã tiêu: 6%" })
    );
    await expect(usageItem).toBeVisible();
    await expect(usageItem).toContainText(/1\.200\.000\s*₫/);
    await expect(usageItem).toContainText(/20\.000\.000\s*₫/);
    // The paid-off statement is listed under upcoming dues (due date ahead).
    await expect(page.getByText("Các khoản sắp đến hạn").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Đã thanh toán" })
    ).toBeVisible();
    // The transaction history follows the picked month.
    await expect(page.getByText("Lịch sử giao dịch")).toBeVisible();
    await expect(
      page.getByText("Team dinner & karaoke").first()
    ).toBeVisible();
    await expect(page.getByText("November groceries")).toHaveCount(0);
    await page.getByRole("button", { name: "Tháng trước" }).click();
    await expect(page.getByText("November groceries").first()).toBeVisible();
    await page.getByRole("button", { name: "Tháng sau" }).click();
    await expect(
      page.getByText("Team dinner & karaoke").first()
    ).toBeVisible();
    await snap(page, CHAPTER, 4, "credit-detail-updated", {
      targets: usageItem,
    });
  });
});
