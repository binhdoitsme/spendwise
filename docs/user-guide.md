# SpendWise User Guide

SpendWise is a shared finance journal: you record income and expenses in a
*finance journal*, against personal *accounts*, tagged with *labels* and
optionally budgeted with *spending categories*. You can invite other people
to a journal as *collaborators*, pay off credit and loan statements, and
follow monthly summaries.

Three notes before you start:

- **The interface is in Vietnamese.** Each step quotes the Vietnamese labels
  you will see and gives the English meaning next to them.
- **Amber highlights.** Boxes drawn on screenshots mark the control the step
  interacts with; numbered badges (1, 2, …) mark the order when a step has
  several targets.
- **Also in the app.** Signed in, the **Hỗ trợ** ("Help") tab in the top
  navigation opens this guide inside SpendWise (see [1.6](#6-open-the-in-app-user-guide)).

## Contents

1. [Getting started](#1-getting-started)
2. [Create a finance journal](#2-create-a-finance-journal)
3. [Set up your accounts](#3-set-up-your-accounts)
4. [Record transactions](#4-record-transactions)
5. [Budget with spending categories](#5-budget-with-spending-categories)
6. [Pay off card dues](#6-pay-off-card-dues)
7. [Share the journal](#7-share-the-journal)
8. [Read your summaries](#8-read-your-summaries)
9. [Track card cashback](#9-track-card-cashback)

## 1. Getting started

This chapter walks through first contact with SpendWise: opening the app,
signing in, completing your profile, and signing out.

### 1. Open the app

Open SpendWise in your browser (for local development,
`http://localhost:3000`). Every page sits behind a sign-in gate, so an
anonymous visit goes straight to the sign-in page at `/auth/sign-in`.

![Sign-in page](user-guide/screenshots/01-onboarding-01-sign-in-page.png)

Vietnamese labels: **Đăng nhập vào SpendWise** ("Sign in to SpendWise"),
**Email**, **Mật khẩu** ("Password"), **Đăng nhập** ("Sign in").

### 2. Try a wrong password

Type the email and a wrong password, then press **Đăng nhập** ("Sign in").
SpendWise refuses the sign-in and shows the toast
"Cannot sign in: Email or password incorrect".

![Wrong password error](user-guide/screenshots/01-onboarding-03-sign-in-error.png)

### 3. Sign in with the demo account

With the correct password you are signed in — and because a fresh account
has no profile yet, SpendWise takes you to the **Edit Profile** page first.

![Complete-profile form](user-guide/screenshots/01-onboarding-04-complete-profile-form.png)

### 4. Complete the profile

Fill in **First Name**, **Last Name**, **Gender**, **Date of Birth**
(`yyyy/MM/dd` format), and **Nationality**, then press **Save Profile**.
SpendWise confirms with the toast "Successfully completed profile!" and
lands you on your journals page (**Sổ chi tiêu của tôi**, "My Finance
Journals").

![First sign-in lands on journals](user-guide/screenshots/01-onboarding-05-first-sign-in-lands-on-journals.png)

### 5. Explore the landing guide

Click the **SpendWise** logo in the top-left corner to open the landing
guide at `/` — a four-card overview of the main concepts (**Cách sử dụng
SpendWise**, "How to use SpendWise").

![Landing guide](user-guide/screenshots/01-onboarding-06-landing-page.png)

### 6. Open the in-app user guide

The **Hỗ trợ** ("Help") tab in the top navigation (next to **Sổ chi tiêu** and
**Tài khoản tiêu dùng**) opens this guide inside SpendWise at `/help`. The
table of contents links jump to each section and the screenshots are served
from the app. The app currently runs in Vietnamese, so `/help` shows the
Vietnamese edition of this guide (`docs/user-guide.vi.md`); both editions
share the same screenshots.

![In-app user guide](user-guide/screenshots/01-onboarding-07-help-tab.png)

### 7. Sign out

The **Đăng xuất** ("Sign out") button in the top navigation ends the
session and returns you to the sign-in page.

![Sign-out button](user-guide/screenshots/01-onboarding-08-sign-out-button.png)

![Signed out](user-guide/screenshots/01-onboarding-08-signed-out.png)

## 2. Create a finance journal

A finance journal is a shared ledger of transactions — you need at least one
before you can record anything. Journals belong to the account that created
them and can later be shared with collaborators.

### 1. Open the journals page

After signing in you land on **Sổ chi tiêu của tôi** ("My Finance
Journals"), and the **Sổ chi tiêu** link in the top navigation brings you
back here at any time. A new account has no journals yet.

![Empty journals page](user-guide/screenshots/02-journals-01-journals-empty.png)

### 2. Start creating a journal

Press **Tạo sổ chi tiêu mới** ("New Finance Journal") to open the creation
dialog.

![New journal dialog](user-guide/screenshots/02-journals-02-new-journal-dialog.png)

### 3. Create the Weekend Getaways journal

Enter a title under **Tên sổ chi tiêu** ("Journal Title"), pick the journal
currency under **Tiền tệ** ("Currency" — VND, EUR or USD), then press **Tạo
sổ chi tiêu** ("Create"). The journal appears in the list and the toast
confirms "Successfully created journal!".

The currency is fixed at the journal level: everything recorded in the
journal is displayed in it.

![Journal created](user-guide/screenshots/02-journals-03-journal-created.png)

### 4. Open the journal

Click the journal card. The journal page opens on the **Giao dịch**
("Transactions") tab, alongside **Tài khoản** ("Accounts") and **Quyền truy
cập** ("Access"). A brand-new journal shows its empty states.

![Journal detail](user-guide/screenshots/02-journals-04-journal-detail-empty.png)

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

![Accounts page, empty](user-guide/screenshots/03-accounts-01-accounts-empty.png)

### 2. Create the cash wallet

Press **Tạo tài khoản mới** ("New Account"). The type already defaults to
**Tiền mặt** ("Cash") — give the account a name under **Tên tài khoản**
("Account Name") and press **Lưu tài khoản** ("Save Account").

![Cash account created](user-guide/screenshots/03-accounts-02-cash-created.png)

### 3. Create the VCB debit card

In the same dialog pick **Thẻ ghi nợ** ("Debit"), then fill in **Tên tài
khoản**, **Ngân hàng** ("Bank Name") and **4 số cuối** ("Last 4 digits").
Debit and credit cards show their name together with the masked last four
digits — here `VCB Debit (**** 1234)`.

![Debit card created](user-guide/screenshots/03-accounts-03-debit-created.png)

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

![Credit card form](user-guide/screenshots/03-accounts-04-credit-form.png)

With all fields filled, press **Lưu tài khoản** ("Save Account").

![Credit card created](user-guide/screenshots/03-accounts-04-credit-created.png)

### 5. Create the home loan

Pick **Khoản vay** ("Loan") and fill in **Ngân hàng**, **Ngày bắt đầu vay**
("Loan Start Date"), **Ngày kết thúc vay** ("Loan End Date") and **Số tiền
gốc** ("Original Amount").

> **Known issue.** The loan form currently refuses to save: the original
> amount is validated as text and the form reports `Invalid input: expected
> number, received string`. Until this is fixed, loan accounts cannot be
> created in the app.

![Loan form validation error](user-guide/screenshots/03-accounts-05-loan-form-error.png)

![Loan account created](user-guide/screenshots/03-accounts-05-loan-created.png)

### 6. See all four accounts

The **Đang hoạt động** ("Active") tab now lists the cash wallet, the debit
card, the credit card and the loan.

![All accounts](user-guide/screenshots/03-accounts-06-accounts-all.png)

### 7. Open the credit card's detail page

Click the card name (or use the **⋮** menu → **Xem**, "View"). The account
detail page shows **Tổng quan chi tiêu** ("Spending Summary") with monthly
usage and upcoming dues, and **Lịch sử giao dịch** ("Transaction History") —
both empty until the card is used. The **Quay lại tài khoản** link returns
to the accounts list.

![Credit card detail page](user-guide/screenshots/03-accounts-07-credit-detail-empty.png)

### 8. Edit the debit card

Open the card's **⋮** menu and choose **Chỉnh sửa** ("Edit"). Change a field
(here **Ngân hàng** to `Vietcombank North`) and press **Lưu tài khoản**
("Save Account"). Opening the card again with **Xem** ("View") shows the
read-only form with the saved value.

![Debit card edited](user-guide/screenshots/03-accounts-08-debit-edited.png)

### 9. Deactivate and reactivate the loan

The switch in the bottom-right corner of an account card toggles it between
**Đang hoạt động** ("Active") and **Không hoạt động** ("Inactive"). A
deactivated account moves to the **Không hoạt động** tab, can no longer be
picked for new transactions, and keeps its history. Flip the switch again to
reactivate it.

![Loan deactivated](user-guide/screenshots/03-accounts-09-loan-deactivated.png)

### 10. Link accounts into the journal

Transactions are recorded against an account *linked to the journal*. Open
the journal, go to the **Tài khoản** ("Accounts") tab and press **Liên kết
tài khoản** ("Link Account"). The dialog lists your unlinked accounts —
click one to link it. Repeat for all four accounts; each link is confirmed
by the toast "Successfully linked account to journal!".

![Accounts linked to the journal](user-guide/screenshots/03-accounts-10-journal-accounts-linked.png)

### 11. Unlink and delete a spare account

The journal's **Tài khoản** ("Accounts") tab also has its own **Tạo tài
khoản mới** ("New Account") button, which creates a new account and links it
to the journal in one step (the dialog is titled **New Account**). Use it to
add a spare debit card **Old Card** (`Vietcombank`, last 4 digits `9999`);
the toast "Successfully created new account!" confirms it and the card
appears in the journal. Then open its **⋮** menu and choose **Hủy liên
kết** ("Unlink"):

![Unlink menu](user-guide/screenshots/03-accounts-11-spare-unlink-menu.png)

The toast "Successfully unlinked account from journal!" confirms it. Back on
the accounts page, the same **⋮** menu offers **Xóa** ("Delete"):

![Delete account confirmation](user-guide/screenshots/03-accounts-11-spare-delete-confirm.png)

Confirm with **Có** ("Yes") — the card disappears.

![Spare account deleted](user-guide/screenshots/03-accounts-11-spare-deleted.png)

Unlinking and deleting are refused while anything still references the
account — you will see that in the next chapter once transactions exist.

## 4. Record transactions

Transactions are the entries of a finance journal: **Chi tiêu** (expenses)
and **Thu nhập** (income), each recorded against one of the journal's linked
accounts, paid by a collaborator, and labelled with at least one tag. Notes
and a spending category are optional.

### 1. Open the transactions tab

Open **Weekend Getaways** from your journals. The journal opens on the
**Giao dịch** ("Transactions") tab, which has two sides: **Tổng quan thanh
toán** ("Payment Summary") on the left — monthly summary, spending
categories, usage breakdown and upcoming dues — and the transaction list on
the right. A new journal shows
"Chưa có giao dịch nào. Nhấn + Tạo giao dịch mới để bắt đầu ghi lại chi tiêu
của bạn!" ("No transactions yet. Press + New Transaction to start recording
your expenses!").

![Empty transactions tab](user-guide/screenshots/04-transactions-01-transactions-empty.png)

### 2. Create the Team dinner expense

Press **Tạo giao dịch mới** ("New Transaction") to open the transaction
form.

- **Loại** ("Type") — **Chi tiêu** ("Expense", the default) or **Thu nhập**
  ("Income")
- **Tiêu đề** ("Title") and **Số tiền** ("Amount")
- **Ngày** ("Date") in `yyyy/MM/dd` format; defaults to today
- **Quỹ** ("Category") — optional spending category (see chapter 5)
- **Người thanh toán** ("Paid By") — defaults to you; collaborators can be
  picked once the journal is shared
- **Tài khoản** ("Account") — one of the accounts linked to the journal
  (active accounts only)
- **Nhãn** ("Tags") — up to three. Search an existing tag, or when the text
  does not match anything choose **Add "…" to list**: the tag is saved on the
  journal and selected. Tag names are title-cased automatically
  (`food-drink` becomes `Food-drink`).
- **Ghi chú** ("Notes") — optional free text

Fill in the dinner: `Team dinner`, `1200000`, account `Techcombank Visa
(**** 5678)`, a new `food-drink` tag and the note `Monthly team dinner`, then
press **Lưu giao dịch** ("Save Transaction"). The toast "Tạo giao dịch thành
công!" confirms the entry.

![New transaction dialog](user-guide/screenshots/04-transactions-02-new-transaction-dialog.png)

![Team dinner created](user-guide/screenshots/04-transactions-02-team-dinner-created.png)

### 3. Create the Coffee beans expense

Record a second expense — `Coffee beans`, `250000`, paid from **Ví tiền mặt**
(the cash wallet) and reusing the existing **Food-drink** tag.

![Coffee beans created](user-guide/screenshots/04-transactions-03-coffee-created.png)

### 4. Record freelance income

Pick **Thu nhập** ("Income") as the type, then record `Freelance payment`,
`5000000`, on **VCB Debit (**** 1234)** with a new `income` tag. Income
amounts are displayed in green, expenses in red.

![Freelance income recorded](user-guide/screenshots/04-transactions-04-income-created.png)

### 5. Record last month's groceries

Expenses can be backdated: type a date from the previous month into
**Ngày** (here the 20th of last month), then record `November groceries`,
`2300000`, on **Techcombank Visa (**** 5678)** with a new `groceries` tag.
Because the journal shows one month at a time, the new expense is not
visible in the current month list yet.

![Backdated transaction date](user-guide/screenshots/04-transactions-05-backdated-date.png)

### 6. Browse to the previous month

The **Tóm tắt hàng tháng** ("Monthly Summary") card has ‹ and › chevrons next
to the month name. Step back to the previous month: only **November
groceries** remains in the list, and the summary totals switch to that month.
Step forward again to return to the current month.

![Previous month view](user-guide/screenshots/04-transactions-06-previous-month.png)

### 7. Search transactions by title

Type into **Tìm kiếm...** ("Search...") above the list. Search matches
transaction titles as you type (after a short pause) — `coffee` narrows the
list to **Coffee beans**. Clear the box to see every transaction of the
month again.

![Search filtered](user-guide/screenshots/04-transactions-07-search-filtered.png)

### 8. Filter by account

Press **Lọc theo tài khoản** ("Filter by Account") and pick an account in
the radio list — choosing **Ví tiền mặt** shows only the cash transactions.
**Clear** resets the filter.

![Account filtered](user-guide/screenshots/04-transactions-08-account-filtered.png)

### 9. View a transaction's details

Every transaction row has a **⋯** menu (**Open menu**) with **Chi tiết**
("View"), **Chỉnh sửa** ("Edit"), **Tạo bản sao** ("Duplicate") and **Xóa**
("Delete"). **Chi tiết** opens the read-only **Chi tiết giao dịch**
("Transaction Details") dialog. You can also click a transaction's title.

![Transaction details](user-guide/screenshots/04-transactions-09-view-dialog.png)

### 10. Edit the Team dinner transaction

From the row's menu choose **Chỉnh sửa** ("Edit"), change **Tiêu đề** to
`Team dinner & karaoke` and press **Lưu giao dịch** ("Save Transaction").
The row is updated in place.

![Edit transaction](user-guide/screenshots/04-transactions-10-edit-dialog.png)

![Edited row](user-guide/screenshots/04-transactions-10-edited-row.png)

### 11. Duplicate a transaction

**Tạo bản sao** ("Duplicate") opens the transaction form pre-filled with the
row's values; saving creates a second entry.

![Duplicate created](user-guide/screenshots/04-transactions-11-duplicate-created.png)

### 12. Delete the duplicate

Open the duplicate's menu and choose **Xóa** ("Delete"). The confirmation
dialog **Xác nhận xóa giao dịch** ("Confirm delete transaction") asks first —
press **Có, xóa giao dịch** ("Yes, delete transaction"). The toast
"Successfully deleted transaction" confirms it.

![Delete confirmation](user-guide/screenshots/04-transactions-12-delete-confirm.png)

![After delete](user-guide/screenshots/04-transactions-12-after-delete.png)

### 13. Deleting an in-use account is refused

Once an account has transactions (or is linked to a journal), SpendWise
protects it. On the **Tài khoản tiêu dùng** ("Accounts") page, try deleting
**Techcombank Visa (**** 5678)** with its **⋮** menu → **Xóa** → **Có**:
the delete is refused with the toast "Tài khoản này vẫn đang được một sổ chi
tiêu sử dụng hoặc có giao dịch. Hãy gỡ liên kết trước." ("This account is
still used by a journal or has transactions. Unlink it first.").

![Delete account refused](user-guide/screenshots/04-transactions-13-delete-refused.png)

### 14. Unlinking an in-use account is refused

The same protection applies inside a journal. Open the journal's **Tài
khoản** ("Accounts") tab, open the **⋮** menu of **Ví tiền mặt** and choose
**Hủy liên kết** ("Unlink"): the request is refused with "Could not unlink
selected account: Account is already in use in some transactions or
repayments". An account can only be unlinked while the journal has no
transactions or repayments on it.

![Unlink account refused](user-guide/screenshots/04-transactions-14-unlink-refused.png)

## 5. Budget with spending categories

Spending categories (**Quỹ chi tiêu**, spending envelopes) are per-journal
monthly budgets. Each category has a name and a monthly limit; SpendWise
totals the month's expense transactions assigned to it and shows a progress
bar. Limits use the journal's currency.

### 1. See the empty spending categories card

On the **Giao dịch** ("Transactions") tab, the left column holds the **Quỹ
chi tiêu** ("Spending Categories") card. A journal without budgets shows
"Chưa có quỹ chi tiêu nào." ("No spending categories yet.") and the **Thêm
quỹ** ("Add Category") button.

![Empty spending categories](user-guide/screenshots/05-spending-categories-01-categories-empty.png)

### 2. Create the Food & Drinks category

Press **Thêm quỹ** ("Add Category"), enter **Tên quỹ** ("Name") `Food &
Drinks` and **Hạn mức** ("Limit") `2000000`, then press **Lưu quỹ** ("Create
Category"). The toast "Category created successfully!" confirms it and the
category appears in the card.

![Add category dialog](user-guide/screenshots/05-spending-categories-02-add-category-dialog.png)

![Category created](user-guide/screenshots/05-spending-categories-02-category-created.png)

### 3. Assign the category to a transaction

Open the **Chi tiết** menu of **Team dinner & karaoke** → **Chỉnh sửa**
("Edit"), pick **Food & Drinks** in the **Quỹ** ("Category") select, and save
with **Lưu giao dịch**.

![Category assigned](user-guide/screenshots/05-spending-categories-03-category-assigned.png)

### 4. Watch the progress bar track spending

The category now shows the expense as spent against the limit: the bar reads
`1.200.000 ₫ / 2.000.000 ₫` (60%) and **Còn lại** ("Remaining") shows
`800.000 ₫`. The bar colour tracks utilization: green below 60%, yellow from
60% to 79%, red from 80% (and a full red bar once the limit is reached). Only
**Chi tiêu** (expense) transactions count towards a category.

![Category progress](user-guide/screenshots/05-spending-categories-04-category-progress.png)

### 5. Delete the category

Open the category's **⋮** menu (**Open menu**) and choose **Xoá**
("Delete"). The toast "Category deleted successfully!" confirms it and the
card returns to its empty state. Transactions that used the category are
kept — they are simply unlinked from it.

![Category deleted](user-guide/screenshots/05-spending-categories-05-category-deleted.png)

## 6. Pay off card dues

Credit cards and loans get statement periods from their statement day (for a
credit card, statement day `5` means periods run from the 5th of a month to
the 4th of the next). Every **closed** statement period with spending appears
in the **Các khoản đến hạn** ("Upcoming Dues") card until it is paid off;
the open period you are currently in is excluded. Each row shows the account,
the statement period (**Kỳ sao kê**), the due date (**Đến hạn**), the amount
and a status badge — **Chưa đến hạn** ("Not yet due"), **Đến hạn sau N ngày**
("Due in N days"), **Đến hạn hôm nay** ("Due today") or **Quá hạn**
("Overdue").

### 1. See the upcoming credit card due

Open the journal. With last month's groceries on **Techcombank Visa
(**** 5678)**, the card lists the closed statement period *5 November – 4
December*, due *29 December* (four days after the statement closes on 4
December, plus the card's 25-day grace period), for `2.300.000 ₫`, with the
**Thanh toán** ("Mark as Paid") button.

![Upcoming due](user-guide/screenshots/06-repayments-01-upcoming-due.png)

### 2. Start the payoff

Press **Thanh toán** ("Mark as Paid"). The **Thanh toán tín dụng** ("Credit
Repayment") dialog repeats the due and asks for the payment details under
**Payment info**: **Date**, **Paid by**, **Account** and **Submit**.

![Repayment dialog](user-guide/screenshots/06-repayments-02-repayment-dialog.png)

### 3. Submit the payment

Pick today's date, **Paid by** `Minh Nguyễn (user-guide@spendwise.dev)` and
**Account** `Ví tiền mặt`, then press **Submit**. SpendWise computes the
amount from the statement period's transactions — you only pick the payment
date and details. The toast "Successfully paid off!" confirms the payment,
and the row switches from **Thanh toán** to a disabled **Đã thanh toán**
("Paid off") button.

A repayment is its own record for that account and statement period (one per
period); it does not add a transaction to the ledger.

![Repayment filled](user-guide/screenshots/06-repayments-03-repayment-filled.png)

![Due paid off](user-guide/screenshots/06-repayments-03-due-paid-off.png)

## 7. Share the journal

A finance journal is a shared ledger. Its owner can add other SpendWise users
as collaborators and remove them again. The invitee must already have a
SpendWise account — in this walkthrough the second account is
`collaborator@spendwise.dev`.

### 1. Open the Access tab

In the journal, open **Quyền truy cập** ("Access"). The **Được chia sẻ với**
("Users with access") list shows each member with their permission —
`owner` for you (its remove button is disabled) and `write` for anyone you
invite. **Mời** ("Invite") adds a collaborator.

![Access tab, owner only](user-guide/screenshots/07-access-01-access-owner-only.png)

### 2. Invite a collaborator

Press **Mời** ("Invite"), enter the collaborator's email address in
**Email**, and press **Chia sẻ** ("Share") in the **Chia sẻ sổ chi tiêu**
("Share with others") dialog. The toast "Collaborator invited successfully!"
confirms it and the list shows `Lan Phạm
(collaborator@spendwise.dev)` with the `write` permission.

The invite takes effect immediately — there is no acceptance step. The
dialog always grants `write` (write access to the journal).

![Invite dialog](user-guide/screenshots/07-access-02-invite-dialog.png)

![Collaborator invited](user-guide/screenshots/07-access-02-collaborator-invited.png)

### 3. Remove the collaborator

Press the trash button on the collaborator's row. The confirmation dialog
**Xác nhận xóa quyền truy cập** ("Confirm remove access") names the member —
confirm with **Có, xóa quyền truy cập** ("Yes, remove access").

> **Known issue.** Removing a collaborator succeeds on the server, but the
> list keeps showing the removed member until the journal data is loaded
> again (reload the page).

![Remove collaborator confirmation](user-guide/screenshots/07-access-03-remove-confirm.png)

![Collaborator removed](user-guide/screenshots/07-access-03-collaborator-removed.png)

## 8. Read your summaries

SpendWise summarises your data in two places: the journal's **Tổng quan
thanh toán** ("Payment Summary") column and each account's detail page. A
global dashboard page does not exist yet.

### 1. Read the journal's monthly summary

Open the journal's **Giao dịch** ("Transactions") tab. The **Tóm tắt hàng
tháng** ("Monthly Summary") card shows the month selected with its ‹ and ›
chevrons:

- **Tổng chi tiêu** ("Total Expenses") — the month's amount and its change
  against the previous month (green when lower, red when higher)
- **Hạng mục chi tiêu nhiều nhất** ("Top Spending Tags") — the tags with the
  largest amounts of the month
- **Phân bổ theo tài khoản** ("Spending by Account") — a pie chart with a
  legend listing each account

> **Known issue.** **Tổng chi tiêu** adds *every* transaction of the month,
> income included: with the data from this guide it shows `6.450.000 ₫`
> (1,200,000 dinner + 250,000 coffee + 5,000,000 income) and a change of
> `+4.150.000 ₫` against last month's `2.300.000 ₫`. The top tags and the
> account pie include income as well (hence **Income** at `5.000.000 ₫`).
> Until this is corrected, read the card as the month's total transaction
> volume rather than expenses only.

![Monthly summary](user-guide/screenshots/08-reporting-01-monthly-summary.png)

### 2. See the usage breakdown

Under the summary, the **Đã tiêu (tháng 12 năm 2026)** ("Usage Breakdown")
card lists each active account linked to the journal with the month's
transactions recorded on it — **VCB Debit (**** 1234)** `5.000.000 ₫`,
**Home Loan** `0 ₫`, **Ví tiền mặt** `250.000 ₫` and **Techcombank Visa
(**** 5678)** `1.200.000 ₫`.

![Usage breakdown](user-guide/screenshots/08-reporting-02-usage-breakdown.png)

### 3. Review account summaries on the accounts page

Each card on the **Tài khoản tiêu dùng** ("Accounts") page shows **Đã tiêu
tháng này** ("Spent this month") — the current month's total for that
account (`1.200.000 ₫` on Techcombank Visa, `5.000.000 ₫` on VCB Debit,
`250.000 ₫` on Ví tiền mặt; accounts without transactions omit the line).

![Accounts page with monthly spending](user-guide/screenshots/08-reporting-03-accounts-summaries.png)

### 4. Revisit the credit card's detail page

Open **Techcombank Visa (**** 5678)** from the accounts page. Its **Tổng
quan chi tiêu** ("Spending Summary") now shows one usage row per statement
period:

- **Thg 12 2026** — **Đã chi:** `1.200.000 ₫` / **Hạn mức:** `20.000.000 ₫`,
  **Đã tiêu:** `6%` (green bar)
- **Thg 11 2026** — `2.300.000 ₫`, **Đã tiêu:** `11.5%`

**Các khoản sắp đến hạn** ("Upcoming Dues") lists the open period (**Kỳ hiện
tại**, due 29 January) and the statement you paid off in chapter 6, with a
disabled **Đã thanh toán** button. **Lịch sử giao dịch** ("Transaction
History") lists the selected month's transactions with date, type and
amount: **Team dinner & karaoke** in December. The picker at the top of the
page drives it too: step back a month to see **November groceries**.

![Credit card detail after activity](user-guide/screenshots/08-reporting-04-credit-detail-updated.png)

## 9. Track card cashback

Credit cards can earn cashback on their expenses. Each card owns its own
*cashback categories*: a named rate and an optional monthly cap, with at most
one category marked as the card's default. An expense recorded on the card
earns from the category it names, or from the card's current default when it
names none; a card without a default earns nothing for unset expenses, and
income never earns cashback. The card's detail page sums this up for one
calendar month: spent on the card, cashback earned and the effective cost
(spent minus cashback), plus a per-category breakdown. On the **Tổng quan**
tab, a month picker at the top of the page chooses the month for every card:
the statement summary, the cashback numbers and the transaction history.

### 1. Open the credit card's cashback section

Open **Tài khoản tiêu dùng** ("Accounts") and click **Techcombank Visa
(**** 5678)**. The page has two tabs: **Tổng quan** ("Overview"), the month's
report, and **Cài đặt** ("Settings"), the card's cashback categories. On
**Tổng quan**, under **Tổng quan chi tiêu** ("Spending Summary"), the
**Hoàn tiền** ("Cashback") card summarises the selected month. With no
categories yet, the month only has the existing team dinner: **Chi tiêu trên thẻ** ("Spent on card") `1.200.000 ₫`, **Hoàn tiền
nhận được** ("Cashback earned") `−0 ₫`, **Chi phí thực tế** ("Effective
cost") `1.200.000 ₫`, and the dinner carries the **không hoàn tiền** ("no
cashback") pill.

![Cashback section](user-guide/screenshots/09-card-cashback-01-cashback-section.png)

### 2. Add cashback categories

Open the **Cài đặt** tab and press **Thêm danh mục** ("Add category"). A row
named **Danh mục mới** ("New category") appears at 0%. Every field stays a
local draft until **Lưu thay đổi** ("Save changes") is pressed:

- **Dining**: set **Tên** ("Name") to `Dining`, **Tỷ lệ** ("Rate") to `10`,
  untick **Không giới hạn** ("No cap") and set **Hạn mức tháng** ("Monthly
  cap") to `20000`.
- **Everyday**: add another category, name it `Everyday`, set its rate to
  `0.3` and leave **Không giới hạn** ticked (no cap).

Then select the radio in **Mặc định** ("Default") on the Everyday row: the
card's default is the category used by expenses that name none (the month
breakdown marks it with the **mặc định** badge; the **Không có mặc định**
("No default") radio clears it). A row's **×** removes it from the draft
immediately, with no confirmation dialog, and **Hoàn tác thay đổi**
("Rollback changes") restores the saved list. Added, edited and removed rows
all stay drafts until **Lưu thay đổi** ("Save changes") commits the whole
list in one go; the toast "Đã lưu danh mục" ("Category saved") confirms it.
Unsaved edits are discarded if you leave the **Cài đặt** tab without saving.

![Cashback categories](user-guide/screenshots/09-card-cashback-02-categories.png)

### 3. Record an expense with a cashback category

Open **Weekend Getaways** from **Sổ chi tiêu** ("Finance Journals") and press
**Tạo giao dịch mới** ("New Transaction"). Record `Lunch with clients`,
`200000`, on **Techcombank Visa (**** 5678)** and reuse the **Food-drink**
tag. Once a credit account is selected the form shows **Danh mục hoàn tiền**
("Cashback category"), preselected with the card's default. Choose
**Dining · 10%** and the estimate line reads `≈ +20.000 ₫ hoàn tiền · Dining
10%` ("≈ +20,000 ₫ cashback"). Press **Lưu giao dịch** ("Save Transaction");
the toast "Tạo giao dịch thành công!" confirms it.

![Cashback category in the transaction form](user-guide/screenshots/09-card-cashback-03-transaction-dialog.png)

### 4. Read the month's cashback and effective cost

Open the card again from **Tài khoản tiêu dùng**. The **Hoàn tiền** card now
reads **Chi tiêu trên thẻ** `1.400.000 ₫`, **Hoàn tiền nhận được**
`−23.600 ₫` and **Chi phí thực tế** `1.376.400 ₫`: 3,600 ₫ from the team
dinner (1,200,000 ₫ at Everyday 0.3%) plus 20,000 ₫ from the lunch (200,000 ₫
at Dining 10%). Under **Hoàn tiền theo danh mục tháng này** ("Earned by
category this month"), Dining shows `20.000 ₫` with the meter label
`trên hạn mức 20.000 ₫` ("of 20,000 ₫ cap") and Everyday shows `3.600 ₫` with
the **mặc định** ("default") badge. Each transaction row carries its cashback
pill: `+20.000 ₫ · Dining` for the lunch and `+3.600 ₫ · Everyday (mặc định)`
for the dinner.

![Month cashback and effective cost](user-guide/screenshots/09-card-cashback-04-month-summary.png)

### 5. Watch a category hit its monthly cap

In the journal record one more credit-card expense: `Coffee beans bulk`,
`100000`, on **Techcombank Visa (**** 5678)**, cashback category
**Dining · 10%**, **Food-drink** tag. Dining already earned its full
`20.000 ₫` cap with the lunch, so this expense earns nothing. Back on the card
page, **Chi tiêu trên thẻ** is `1.500.000 ₫`, **Hoàn tiền nhận được** stays
`−23.600 ₫` and **Chi phí thực tế** is `1.476.400 ₫`. Dining's meter turns
amber and reads **đã đạt hạn mức** ("cap reached"), and the new row shows the
amber **hết hạn mức** ("capped") pill instead of an amount.

![Cap reached](user-guide/screenshots/09-card-cashback-05-cap-reached.png)

### 6. Switch to another month

The ‹ and › buttons in the month picker at the top of the page step one
month at a time (**Tháng trước** / **Tháng sau**, "Previous month" / "Next
month") and update every card. Go back to
November: **Chi tiêu trên thẻ** `2.300.000 ₫`, **Hoàn tiền nhận được**
`−6.900 ₫`, **Chi phí thực tế** `2.293.100 ₫` — the groceries earn from the
default Everyday category (2,300,000 × 0.3%). The per-category breakdown stays
visible: Dining `0 ₫` and Everyday `6.900 ₫` with its **mặc định** badge.

![Previous month](user-guide/screenshots/09-card-cashback-06-previous-month.png)
