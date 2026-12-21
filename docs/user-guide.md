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
3. [Set up your accounts](#3-set-up-your-accounts)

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

## 3. Set up your accounts

Accounts are personal: they belong to you and can be linked into any
journal you can write to. SpendWise supports four types — **Tiền mặt**
(Cash), **Thẻ ghi nợ** (Debit), **Thẻ tín dụng** (Credit) and **Khoản vay**
(Loan). You can hold at most one cash account.

### 1. Open the accounts page

Click **Tài khoản tiêu dùng** ("Accounts") in the top navigation. The page
is headed **Tài khoản của tôi** ("My Accounts") and splits accounts into
**Tất cả** (All), **Đang hoạt động** (Active) and **Không hoạt động**
(Inactive) tabs.

![Accounts page, empty](screenshots/03-accounts-01-accounts-empty.png)

### 2. Create the cash wallet

Press **Tạo tài khoản mới** ("New Account"). The type already defaults to
**Tiền mặt** ("Cash") — give the account a name under **Tên tài khoản**
("Account Name") and press **Lưu tài khoản** ("Save Account").

![Cash account created](screenshots/03-accounts-02-cash-created.png)

### 3. Create the VCB debit card

In the same dialog pick **Thẻ ghi nợ** ("Debit"), then fill in **Tên tài
khoản**, **Ngân hàng** ("Bank Name") and **4 số cuối** ("Last 4 digits").
Debit and credit cards show their name together with the masked last four
digits — here `VCB Debit (**** 1234)`.

![Debit card created](screenshots/03-accounts-03-debit-created.png)

### 4. Create the Techcombank Visa credit card

Pick **Thẻ tín dụng** ("Credit") and fill in the card details:

- **Ngân hàng** ("Bank Name") and **4 số cuối** ("Last 4 digits")
- **Ngày sao kê** ("Statement Day", 1–28) — the day of the month the
  statement closes
- **Số ngày miễn lãi** ("Grace Period (days)") — how long after the
  statement date the payment is due
- **Hạn mức tín dụng** ("Credit Limit") — optional, used for the limit
  utilization bar
- **Expiration** — the card is shown as expired (and refused for new
  transactions) after this date

![Credit card form](screenshots/03-accounts-04-credit-form.png)

With all fields filled, press **Lưu tài khoản** ("Save Account").

![Credit card created](screenshots/03-accounts-04-credit-created.png)

### 5. Create the home loan

Pick **Khoản vay** ("Loan") and fill in **Ngân hàng**, **Ngày bắt đầu vay**
("Loan Start Date"), **Ngày kết thúc vay** ("Loan End Date") and **Số tiền
gốc** ("Original Amount").

> **Known issue.** The loan form currently refuses to save: the original
> amount is validated as text and the form reports `Invalid input: expected
> number, received string`. Until this is fixed, create loan accounts
> through the API:
>
> ```bash
> curl -X POST http://localhost:3000/api/accounts \
>   -H 'Content-Type: application/json' \
>   -d '{"type":"loan","name":"Home Loan","bankName":"BIDV","loanStartDate":"2026-01-01","loanEndDate":"2031-01-01","originalAmount":500000000}'
> ```
>
> The account then appears in the list like any other.

![Loan form validation error](screenshots/03-accounts-05-loan-form-error.png)

![Loan account created through the API](screenshots/03-accounts-05-loan-created.png)

### 6. See all four accounts

The **Đang hoạt động** ("Active") tab now lists the cash wallet, the debit
card, the credit card and the loan.

![All accounts](screenshots/03-accounts-06-accounts-all.png)

### 7. Open the credit card's detail page

Click the card name (or use the **⋮** menu → **Xem**, "View"). The account
detail page shows **Tổng quan chi tiêu** ("Spending Summary") with monthly
usage and upcoming dues, and **Lịch sử giao dịch** ("Transaction History") —
both empty until the card is used. The **Quay lại tài khoản** link returns
to the accounts list.

![Credit card detail page](screenshots/03-accounts-07-credit-detail-empty.png)

### 8. Edit the debit card

Open the card's **⋮** menu and choose **Chỉnh sửa** ("Edit"). Change a field
(here **Ngân hàng** to `Vietcombank North`) and press **Lưu tài khoản**
("Save Account"). Opening the card again with **Xem** ("View") shows the
read-only form with the saved value.

![Debit card edited](screenshots/03-accounts-08-debit-edited.png)

### 9. Deactivate and reactivate the loan

The switch in the bottom-right corner of an account card toggles it between
**Đang hoạt động** ("Active") and **Không hoạt động** ("Inactive"). A
deactivated account moves to the **Không hoạt động** tab, can no longer be
picked for new transactions, and keeps its history. Flip the switch again to
reactivate it.

![Loan deactivated](screenshots/03-accounts-09-loan-deactivated.png)

### 10. Link accounts into the journal

Transactions are recorded against an account *linked to the journal*. Open
the journal, go to the **Tài khoản** ("Accounts") tab and press **Liên kết
tài khoản** ("Link Account"). The dialog lists your unlinked accounts —
click one to link it. Repeat for all four accounts; each link is confirmed
by the toast "Successfully linked account to journal!".

![Accounts linked to the journal](screenshots/03-accounts-10-journal-accounts-linked.png)

### 11. Unlink and delete a spare account

As a demo of removal, create a spare debit card **Old Card**
(`Vietcombank`, last 4 digits `9999`) on the accounts page, link it into the
journal, then open its **⋮** menu in the journal and choose **Hủy liên kết**
("Unlink"):

![Unlink menu](screenshots/03-accounts-11-spare-unlink-menu.png)

The toast "Successfully unlinked account from journal!" confirms it. Back on
the accounts page, the same **⋮** menu offers **Xóa** ("Delete"):

![Delete account confirmation](screenshots/03-accounts-11-spare-delete-confirm.png)

Confirm with **Có** ("Yes") — the card disappears.

![Spare account deleted](screenshots/03-accounts-11-spare-deleted.png)

Unlinking and deleting are refused while anything still references the
account — you will see that in the next chapter once transactions exist.

> The Playwright script behind this chapter:
> [`e2e/user-guide/03-accounts.spec.ts`](../e2e/user-guide/03-accounts.spec.ts).
