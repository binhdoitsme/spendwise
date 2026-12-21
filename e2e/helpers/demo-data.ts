/**
 * Single source of demo facts for the e2e user-guide suite. Every chapter
 * spec imports from here so the guide text and specs agree.
 */
export const DEMO_EMAIL = "user-guide@spendwise.dev";
export const DEMO_PASSWORD = "SpendWise-Guide-2026";

/** Date of birth uses the UI's DateInput format (yyyy/MM/dd). */
export const DEMO_PROFILE = {
  firstName: "Minh",
  lastName: "Nguyễn",
  gender: "MALE",
  dob: "1995/06/15",
  nationality: "Vietnamese",
} as const;

export const COLLABORATOR_EMAIL = "collaborator@spendwise.dev";
export const COLLABORATOR_PASSWORD = "SpendWise-Collab-2026";
export const COLLABORATOR_PROFILE = {
  firstName: "Lan",
  lastName: "Phạm",
  gender: "FEMALE",
  dob: "1998/03/10",
  nationality: "Vietnamese",
} as const;

export const JOURNAL_TITLE = "Weekend Getaways";
export const JOURNAL_CURRENCY = "VND";

export type DemoProfile = {
  firstName: string;
  lastName: string;
  gender: string;
  dob: string;
  nationality: string;
};
