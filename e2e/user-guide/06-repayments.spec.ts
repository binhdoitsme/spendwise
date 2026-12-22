// Chapter 6 of docs/user-guide.md — paying off a credit card statement.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { DateTime } from "luxon";
import { ensureSignedIn } from "../helpers/auth";
import { ACCOUNTS } from "../helpers/demo-data";
import { openJournal } from "../helpers/navigation";
import { snap } from "../helpers/snap";

const CHAPTER = "06-repayments";

const TODAY_INPUT = DateTime.now().toFormat("yyyy/MM/dd");

function visible(locator: Locator): Locator {
  return locator.filter({ visible: true });
}

function dueCard(page: Page): Locator {
  return visible(
    page.locator('[data-slot="card"]').filter({ hasText: "Các khoản đến hạn" })
  );
}

test("Chapter 6: Pay off card dues", async ({ page }) => {
  await test.step("See the upcoming credit card due", async () => {
    await ensureSignedIn(page);
    await openJournal(page);
    const card = dueCard(page);
    await expect(card).toBeVisible();
    // The closed statement period (Nov 5 - Dec 4) holds the 2,300,000 groceries.
    await expect(card).toContainText(ACCOUNTS.credit.displayName);
    await expect(card).toContainText(/2\.300\.000\s*₫/);
    await expect(card).toContainText("Kỳ sao kê:");
    await expect(card.getByRole("button", { name: "Thanh toán", exact: true })).toBeVisible();
    await snap(page, CHAPTER, 1, "upcoming-due", { targets: card });
  });

  await test.step("Start the payoff", async () => {
    await page
      .getByRole("button", { name: "Thanh toán", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Thanh toán tín dụng")).toBeVisible();
    await expect(dialog.getByText("Payment info")).toBeVisible();
    await snap(page, CHAPTER, 2, "repayment-dialog", { targets: dialog });
  });

  await test.step("Submit the payment", async () => {
    const dialog = page.getByRole("dialog");
    // DateInput renders as a yyyy/MM/dd text field.
    await dialog.getByPlaceholder("yyyy/MM/dd").fill(TODAY_INPUT);
    // Combobox 0 = Paid by, combobox 1 = Account.
    const comboboxes = dialog.getByRole("combobox");
    await comboboxes.nth(0).click();
    await page
      .getByRole("option", {
        name: "Minh Nguyễn (user-guide@spendwise.dev)",
        exact: true,
      })
      .click();
    await comboboxes.nth(1).click();
    await page
      .getByRole("option", { name: ACCOUNTS.cash.displayName, exact: true })
      .click();
    const submit = dialog.getByRole("button", { name: "Submit", exact: true });
    await snap(page, CHAPTER, 3, "repayment-filled", { targets: submit });
    await submit.click();
    await expect(dialog).toBeHidden();
    const toast = page.getByText("Successfully paid off!");
    await expect(toast).toBeVisible();
    const paidOff = dueCard(page).getByRole("button", {
      name: "Đã thanh toán",
    });
    await expect(paidOff).toBeVisible();
    await expect(paidOff).toBeDisabled();
    await expect(
      dueCard(page).getByRole("button", { name: "Thanh toán", exact: true })
    ).toHaveCount(0);
    await snap(page, CHAPTER, 3, "due-paid-off", {
      targets: [paidOff, toast],
    });
  });
});
