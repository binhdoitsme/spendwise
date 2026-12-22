import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { snap } from "./helpers/snap";

test("infrastructure smoke: throwaway app answers", async ({ page }) => {
  // The auth proxy gates every page: an anonymous visit to / is redirected
  // to the sign-in page.
  await page.goto("/");
  await expect(page).toHaveURL(/\/auth\/sign-in$/);
  await expect(page.getByText("Đăng nhập vào SpendWise")).toBeVisible();

  // Exercise the annotation pipeline once, into the gitignored output dir.
  await snap(page, "smoke", 1, "annotation-check", {
    targets: page.getByText("Đăng nhập vào SpendWise"),
    path: "test-results/smoke-annotation.png",
  });
  expect(fs.existsSync("test-results/smoke-annotation.png")).toBeTruthy();
});
