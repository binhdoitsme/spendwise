# SpendWise User Guide

SpendWise is a shared finance journal: you record income and expenses in a
*finance journal*, against personal *accounts*, tagged with *labels* and
optionally budgeted with *spending categories*. You can invite other people
to a journal as *collaborators*, pay off credit and loan statements, and
follow monthly summaries.

This guide is generated from the running application. Every screenshot is
captured by Playwright while the step it illustrates is executed against a
throwaway copy of SpendWise, and the script behind each chapter lives in
[`e2e/user-guide/`](../e2e/user-guide/) — each guide step matches a
`test.step` title in the matching spec file.

Two notes before you start:

- **The interface is in Vietnamese.** Each step quotes the Vietnamese labels
  you will see and gives the English meaning next to them.
- **Amber highlights.** Boxes drawn on screenshots mark the control the step
  interacts with; numbered badges (1, 2, …) mark the order when a step has
  several targets.

For the full feature status (what is built, API-only, or planned), see
[`Business.md`](../Business.md).

## Contents

1. [Getting started](#1-getting-started)
2. [Create a finance journal](#2-create-a-finance-journal)

## 1. Getting started

This chapter walks through first contact with SpendWise: opening the app,
creating an account, signing in, completing your profile, and signing out.

### 1. Open the app

Open SpendWise in your browser (for local development,
`http://localhost:3000`). Every page sits behind a sign-in gate, so an
anonymous visit goes straight to the sign-in page at `/auth/sign-in`.

![Sign-in page](screenshots/01-onboarding-01-sign-in-page.png)

Vietnamese labels: **Đăng nhập vào SpendWise** ("Sign in to SpendWise"),
**Email**, **Mật khẩu** ("Password"), **Đăng nhập** ("Sign in").

### 2. Register an account via the API

The sign-up page is not enabled in the app, so accounts are created through
the registration endpoint. Register the demo account:

```bash
curl -X POST http://localhost:3000/api/registration \
  -H 'Content-Type: application/json' \
  -d '{"email":"user-guide@spendwise.dev","password":"SpendWise-Guide-2026"}'
```

A successful registration answers `201 Created`. The payload is just
`email` and `password` (at least 8 characters).

### 3. Try a wrong password

Type the email and a wrong password, then press **Đăng nhập** ("Sign in").
SpendWise refuses the sign-in and shows the toast
"Cannot sign in: Email or password incorrect".

![Wrong password error](screenshots/01-onboarding-03-sign-in-error.png)

### 4. Sign in with the demo account

With the correct password you are signed in — and because a fresh account
has no profile yet, SpendWise takes you to the **Edit Profile** page first.

![Complete-profile form](screenshots/01-onboarding-04-complete-profile-form.png)

### 5. Complete the profile

Fill in **First Name**, **Last Name**, **Gender**, **Date of Birth**
(`yyyy/MM/dd` format), and **Nationality**, then press **Save Profile**.
SpendWise confirms with the toast "Successfully completed profile!" and
lands you on your journals page (**Sổ chi tiêu của tôi**, "My Finance
Journals").

![First sign-in lands on journals](screenshots/01-onboarding-05-first-sign-in-lands-on-journals.png)

### 6. Explore the landing guide

Click the **SpendWise** logo in the top-left corner to open the landing
guide at `/` — a four-card overview of the main concepts (**Cách sử dụng
SpendWise**, "How to use SpendWise").

![Landing guide](screenshots/01-onboarding-06-landing-page.png)

### 7. Sign out

The **Đăng xuất** ("Sign out") button in the top navigation ends the
session and returns you to the sign-in page.

![Sign-out button](screenshots/01-onboarding-07-sign-out-button.png)

![Signed out](screenshots/01-onboarding-07-signed-out.png)

> The Playwright script behind this chapter:
> [`e2e/user-guide/01-onboarding.spec.ts`](../e2e/user-guide/01-onboarding.spec.ts).

## 2. Create a finance journal

A finance journal is a shared ledger of transactions — you need at least one
before you can record anything. Journals belong to the account that created
them and can later be shared with collaborators.

### 1. Open the journals page

After signing in you land on **Sổ chi tiêu của tôi** ("My Finance
Journals"), and the **Sổ chi tiêu** link in the top navigation brings you
back here at any time. A new account has no journals yet.

![Empty journals page](screenshots/02-journals-01-journals-empty.png)

### 2. Start creating a journal

Press **Tạo sổ chi tiêu mới** ("New Finance Journal") to open the creation
dialog.

![New journal dialog](screenshots/02-journals-02-new-journal-dialog.png)

### 3. Create the Weekend Getaways journal

Enter a title under **Tên sổ chi tiêu** ("Journal Title"), pick the journal
currency under **Tiền tệ** ("Currency" — VND, EUR or USD), then press **Tạo
sổ chi tiêu** ("Create"). The journal appears in the list and the toast
confirms "Successfully created journal!".

The currency is fixed at the journal level: everything recorded in the
journal is displayed in it.

![Journal created](screenshots/02-journals-03-journal-created.png)

### 4. Open the journal

Click the journal card. The journal page opens on the **Giao dịch**
("Transactions") tab, alongside **Tài khoản** ("Accounts") and **Quyền truy
cập** ("Access"). A brand-new journal shows its empty states.

![Journal detail](screenshots/02-journals-04-journal-detail-empty.png)

> The Playwright script behind this chapter:
> [`e2e/user-guide/02-journals.spec.ts`](../e2e/user-guide/02-journals.spec.ts).
