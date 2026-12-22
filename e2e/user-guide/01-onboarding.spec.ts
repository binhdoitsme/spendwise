// Chapter 1 of docs/user-guide.md — onboarding: sign-in, profile, sign-out.
import { expect, test } from "@playwright/test";
import { registerUser } from "../helpers/auth";
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_PROFILE } from "../helpers/demo-data";
import { snap } from "../helpers/snap";

const CHAPTER = "01-onboarding";

test("Chapter 1: Getting started", async ({ page, request }) => {
  await test.step("Open the app", async () => {
    await page.goto("/");
    // The auth gate redirects anonymous visitors to sign-in.
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await expect(page.getByText("Đăng nhập vào SpendWise")).toBeVisible();
    await snap(page, CHAPTER, 1, "sign-in-page");
  });

  await test.step("Register an account via the API", async () => {
    await registerUser(request, DEMO_EMAIL, DEMO_PASSWORD);
  });

  await test.step("Try a wrong password", async () => {
    await page.getByLabel("Email", { exact: true }).fill(DEMO_EMAIL);
    await page.getByLabel("Mật khẩu", { exact: true }).fill("WrongPassword-123");
    await page
      .locator("form")
      .getByRole("button", { name: "Đăng nhập" })
      .click();
    const errorToast = page.getByText(
      "Cannot sign in: Email or password incorrect"
    );
    await expect(errorToast).toBeVisible();
    await snap(page, CHAPTER, 3, "sign-in-error", {
      targets: [
        page.locator("form").getByRole("button", { name: "Đăng nhập" }),
        errorToast,
      ],
    });
  });

  await test.step("Sign in with the demo account", async () => {
    await page.getByLabel("Email", { exact: true }).fill(DEMO_EMAIL);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(DEMO_PASSWORD);
    await page
      .locator("form")
      .getByRole("button", { name: "Đăng nhập" })
      .click();
    await expect(page).toHaveURL(/\/users\/complete-profile$/);
    await expect(page.getByText("Edit Profile")).toBeVisible();
    await snap(page, CHAPTER, 4, "complete-profile-form");
  });

  await test.step("Complete the profile", async () => {
    await page.getByLabel("First Name", { exact: true }).fill(DEMO_PROFILE.firstName);
    await page.getByLabel("Last Name", { exact: true }).fill(DEMO_PROFILE.lastName);
    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: "Male", exact: true }).click();
    await page.getByPlaceholder("yyyy/MM/dd").fill(DEMO_PROFILE.dob);
    await page.getByLabel("Nationality", { exact: true }).fill(DEMO_PROFILE.nationality);
    await page.getByRole("button", { name: "Save Profile" }).click();
    await expect(page).toHaveURL(/\/journals$/);
    await expect(
      page.getByRole("heading", { name: "Sổ chi tiêu của tôi" })
    ).toBeVisible();
    await snap(page, CHAPTER, 5, "first-sign-in-lands-on-journals");
  });

  await test.step("Explore the landing guide", async () => {
    // Let the profile-complete toast clear so the landing shot stays clean.
    await expect(
      page.getByText("Successfully completed profile!")
    ).toBeHidden({ timeout: 15_000 });
    await page.getByRole("link", { name: "SpendWise" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", { name: "Cách sử dụng SpendWise" })
    ).toBeVisible();
    await snap(page, CHAPTER, 6, "landing-page", { fullPage: true });
  });

  await test.step("Open the in-app user guide", async () => {
    await page.getByRole("link", { name: "Hỗ trợ", exact: true }).click();
    await expect(page).toHaveURL(/\/help$/);
    // The app language is Vietnamese, so /help renders docs/user-guide.vi.md.
    await expect(
      page.getByRole("heading", { level: 1, name: "Hướng dẫn sử dụng SpendWise" })
    ).toBeVisible();
    // The table of contents is a sidebar next to the article.
    const toc = page.locator(".guide-toc");
    await expect(toc).toBeVisible();
    await expect(toc.getByRole("link")).toHaveCount(8);
    // The guide's first screenshot is served through /help/screenshots and
    // actually loads (naturalWidth > 0).
    const firstImage = page.locator(".user-guide img").first();
    await expect(firstImage).toBeVisible();
    await expect
      .poll(
        () =>
          firstImage.evaluate((element) => {
            const img = element as HTMLImageElement;
            return img.complete && img.naturalWidth > 0;
          }),
        { timeout: 15_000 }
      )
      .toBe(true);
    await snap(page, CHAPTER, 7, "help-tab");
    // A sidebar entry jumps to its chapter.
    await toc
      .getByRole("link", { name: "Ghi giao dịch", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { level: 2, name: "4. Ghi giao dịch", exact: true })
    ).toBeInViewport();
  });

  await test.step("Sign out", async () => {
    const signOutButton = page.getByRole("button", { name: "Đăng xuất" });
    await snap(page, CHAPTER, 8, "sign-out-button", {
      targets: signOutButton,
    });
    await signOutButton.click();
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    // The hidden /help route stays mounted and its guide text also mentions
    // "Đăng nhập vào SpendWise", so match the visible sign-in card title.
    await expect(
      page.getByText("Đăng nhập vào SpendWise").filter({ visible: true })
    ).toBeVisible();
    await snap(page, CHAPTER, 8, "signed-out");
  });
});
