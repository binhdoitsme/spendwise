/**
 * Auth helpers for the e2e user-guide suite. Registration is API-only in
 * this app (the sign-up page is disabled), so the demo accounts are created
 * through POST /api/registration — the same path the guide documents.
 */
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { DEMO_EMAIL, DEMO_PASSWORD, type DemoProfile } from "./demo-data";

export async function registerUser(
  request: APIRequestContext,
  email: string,
  password: string
): Promise<void> {
  const response = await request.post("/api/registration", {
    data: { email, password },
  });
  expect(response.status(), `register ${email}: ${await response.text()}`).toBe(
    201
  );
}

/** Signs in via the API, then fills the profile through PATCH /api/me. */
export async function completeProfileViaApi(
  request: APIRequestContext,
  email: string,
  password: string,
  profile: DemoProfile
): Promise<void> {
  const session = await request.post("/api/sessions", {
    data: { email, password },
  });
  expect(session.status(), `sign in ${email}: ${await session.text()}`).toBe(
    201
  );

  const response = await request.patch("/api/me", {
    data: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      gender: profile.gender,
      dob: profile.dob.replaceAll("/", "-"),
      nationality: profile.nationality,
    },
  });
  expect(
    response.ok(),
    `complete profile ${email}: ${await response.text()}`
  ).toBeTruthy();
}

/** Signs the page's browser context in via the API (cookies persist). */
export async function signInViaApi(
  page: Page,
  email: string,
  password: string
): Promise<void> {
  const response = await page.request.post("/api/sessions", {
    data: { email, password },
  });
  expect(response.status(), `sign in ${email}: ${await response.text()}`).toBe(
    201
  );
}

/** Ensures the demo account is signed in and the journals page is open. */
export async function ensureSignedIn(page: Page): Promise<void> {
  await signInViaApi(page, DEMO_EMAIL, DEMO_PASSWORD);
  await page.goto("/journals");
  await expect(
    page.getByRole("heading", { name: "Sổ chi tiêu của tôi" })
  ).toBeVisible();
}
