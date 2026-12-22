/** Navigation helpers shared by the chapter specs. */
import { expect, type Page } from "@playwright/test";
import { JOURNAL_TITLE } from "./demo-data";

/** Opens the accounts page from the top navigation. */
export async function openAccountsPage(page: Page): Promise<void> {
  await page
    .getByRole("link", { name: "Tài khoản tiêu dùng", exact: true })
    .click();
  await expect(page).toHaveURL(/\/accounts$/);
  await expect(
    page.getByRole("heading", { name: "Tài khoản của tôi" })
  ).toBeVisible();
}

/** Opens the demo finance journal from wherever the user is. */
export async function openJournal(page: Page): Promise<void> {
  if (new URL(page.url()).pathname !== "/journals") {
    await page.getByRole("link", { name: "Sổ chi tiêu", exact: true }).click();
    await expect(page).toHaveURL(/\/journals$/);
  }
  // Next.js keeps previously visited routes mounted but hidden; pick the
  // visible journal card in the list.
  await page
    .locator('[data-slot="card"]')
    .filter({ hasText: JOURNAL_TITLE })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(/\/journals\/[^/]+$/);
  await expect(page.getByRole("tab", { name: "Giao dịch" })).toBeVisible();
}
