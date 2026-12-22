# Hướng dẫn sử dụng SpendWise

SpendWise là một sổ chi tiêu chung: bạn ghi thu nhập và chi tiêu vào một
*sổ chi tiêu*, theo các *tài khoản* cá nhân, gắn *nhãn* và có thể lập ngân
sách bằng *quỹ chi tiêu*. Bạn có thể mời người khác vào sổ với vai trò *cộng
tác viên*, thanh toán sao kê thẻ tín dụng và khoản vay, và theo dõi các tóm
tắt hàng tháng.

Ba lưu ý trước khi bắt đầu:

- **Giao diện bằng tiếng Việt.** Hướng dẫn này viết bằng tiếng Việt, khớp
  với ngôn ngữ hiện tại của ứng dụng; ảnh chụp là giao diện tiếng Việt.
- **Khung tô vàng.** Các khung vẽ trên ảnh chụp đánh dấu thành phần mà bước
  đó thao tác; huy hiệu số (1, 2, …) cho biết thứ tự khi một bước có nhiều
  đích.
- **Trong ứng dụng.** Sau khi đăng nhập, tab **Hỗ trợ** trên thanh điều
  hướng mở chính hướng dẫn này ngay trong SpendWise (xem
  [1.6](#6-mở-hướng-dẫn-trong-ứng-dụng)).

Các tính năng đang được dự kiến nhưng chưa có sẽ được liệt kê ở mục
[Sắp ra mắt](#sắp-ra-mắt) cuối hướng dẫn này.

## Mục lục

1. [Bắt đầu](#1-bắt-đầu)
2. [Tạo sổ chi tiêu](#2-tạo-sổ-chi-tiêu)
3. [Thiết lập tài khoản](#3-thiết-lập-tài-khoản)
4. [Ghi giao dịch](#4-ghi-giao-dịch)
5. [Lập ngân sách với quỹ chi tiêu](#5-lập-ngân-sách-với-quỹ-chi-tiêu)
6. [Thanh toán các khoản đến hạn](#6-thanh-toán-các-khoản-đến-hạn)
7. [Chia sẻ sổ chi tiêu](#7-chia-sẻ-sổ-chi-tiêu)
8. [Xem tổng quan của bạn](#8-xem-tổng-quan-của-bạn)
- [Sắp ra mắt](#sắp-ra-mắt)
- [Các vấn đề đã biết](#các-vấn-đề-đã-biết)

## 1. Bắt đầu

Chương này đi qua lần đầu làm quen với SpendWise: mở ứng dụng, đăng nhập,
hoàn tất hồ sơ và đăng xuất.

### 1. Mở ứng dụng

Mở SpendWise trong trình duyệt (khi chạy cục bộ:
`http://localhost:3000`). Mọi trang đều nằm sau cổng đăng nhập, nên khách
truy cập sẽ được đưa thẳng tới trang đăng nhập `/auth/sign-in`.

![Trang đăng nhập](user-guide/screenshots/01-onboarding-01-sign-in-page.png)

Các nhãn trên trang: **Đăng nhập vào SpendWise**, **Email**, **Mật khẩu**,
**Đăng nhập**.

### 2. Thử nhập sai mật khẩu

Nhập email và một mật khẩu sai, rồi bấm **Đăng nhập**. SpendWise từ chối
đăng nhập và hiện thông báo "Cannot sign in: Email or password incorrect".

![Lỗi sai mật khẩu](user-guide/screenshots/01-onboarding-03-sign-in-error.png)

### 3. Đăng nhập bằng tài khoản dùng thử

Với mật khẩu đúng, bạn đã đăng nhập — và vì tài khoản mới chưa có hồ sơ,
SpendWise đưa bạn tới trang **Edit Profile** trước.

![Biểu mẫu hoàn tất hồ sơ](user-guide/screenshots/01-onboarding-04-complete-profile-form.png)

### 4. Hoàn tất hồ sơ

Điền **First Name**, **Last Name**, **Gender**, **Date of Birth** (định dạng
`yyyy/MM/dd`) và **Nationality**, rồi bấm **Save Profile**. SpendWise xác
nhận bằng thông báo "Successfully completed profile!" và đưa bạn tới trang sổ
chi tiêu (**Sổ chi tiêu của tôi**).

![Lần đăng nhập đầu tiên tới trang sổ chi tiêu](user-guide/screenshots/01-onboarding-05-first-sign-in-lands-on-journals.png)

### 5. Xem trang hướng dẫn nhanh

Bấm logo **SpendWise** ở góc trên bên trái để mở trang hướng dẫn nhanh tại
`/` — bốn thẻ tóm tắt các khái niệm chính (**Cách sử dụng SpendWise**).

![Trang hướng dẫn nhanh](user-guide/screenshots/01-onboarding-06-landing-page.png)

### 6. Mở hướng dẫn trong ứng dụng

Tab **Hỗ trợ** trên thanh điều hướng (cạnh **Sổ chi tiêu** và **Tài khoản
tiêu dùng**) mở chính hướng dẫn này ngay trong SpendWise tại `/help`. Các
liên kết trong mục lục nhảy tới từng phần và ảnh minh họa được phục vụ từ
ứng dụng.

![Hướng dẫn trong ứng dụng](user-guide/screenshots/01-onboarding-07-help-tab.png)

### 7. Đăng xuất

Nút **Đăng xuất** trên thanh điều hướng kết thúc phiên và đưa bạn về trang
đăng nhập.

![Nút đăng xuất](user-guide/screenshots/01-onboarding-08-sign-out-button.png)

![Đã đăng xuất](user-guide/screenshots/01-onboarding-08-signed-out.png)

## 2. Tạo sổ chi tiêu

Sổ chi tiêu là cuốn sổ chung ghi lại các giao dịch — bạn cần ít nhất một sổ
trước khi có thể ghi chép. Sổ thuộc về tài khoản đã tạo ra nó và có thể được
chia sẻ sau với cộng tác viên.

### 1. Mở trang sổ chi tiêu

Sau khi đăng nhập, bạn tới **Sổ chi tiêu của tôi**; liên kết **Sổ chi tiêu**
trên thanh điều hướng đưa bạn quay lại đây bất cứ lúc nào. Tài khoản mới
chưa có sổ nào.

![Trang sổ chi tiêu trống](user-guide/screenshots/02-journals-01-journals-empty.png)

### 2. Bắt đầu tạo sổ

Bấm **Tạo sổ chi tiêu mới** để mở hộp thoại tạo sổ.

![Hộp thoại tạo sổ mới](user-guide/screenshots/02-journals-02-new-journal-dialog.png)

### 3. Tạo sổ Weekend Getaways

Nhập tên sổ ở **Tên sổ chi tiêu**, chọn đơn vị tiền tệ của sổ ở **Tiền tệ**
(VND, EUR hoặc USD), rồi bấm **Tạo sổ chi tiêu**. Sổ xuất hiện trong danh
sách và thông báo "Successfully created journal!" xác nhận đã tạo.

Đơn vị tiền tệ được cố định ở cấp sổ: mọi thứ ghi trong sổ đều hiển thị
theo đơn vị này.

![Đã tạo sổ chi tiêu](user-guide/screenshots/02-journals-03-journal-created.png)

### 4. Mở sổ

Bấm thẻ của sổ. Trang sổ mở ở tab **Giao dịch**, cùng với hai tab **Tài
khoản** và **Quyền truy cập**. Sổ mới hiển thị trạng thái rỗng.

![Chi tiết sổ chi tiêu](user-guide/screenshots/02-journals-04-journal-detail-empty.png)

## 3. Thiết lập tài khoản

Tài khoản là tài sản cá nhân: chúng thuộc về bạn và có thể được liên kết vào
bất kỳ sổ chi tiêu nào bạn có quyền ghi. SpendWise hỗ trợ bốn loại —
**Tiền mặt**, **Thẻ ghi nợ**, **Thẻ tín dụng** và **Khoản vay**. Mỗi người
chỉ có tối đa một tài khoản tiền mặt.

### 1. Mở trang tài khoản

Bấm **Tài khoản tiêu dùng** trên thanh điều hướng. Trang có tiêu đề **Tài
khoản của tôi** và chia tài khoản thành ba tab **Tất cả**, **Đang hoạt
động** và **Không hoạt động**.

![Trang tài khoản, chưa có tài khoản](user-guide/screenshots/03-accounts-01-accounts-empty.png)

### 2. Tạo ví tiền mặt

Bấm **Tạo tài khoản mới**. Loại tài khoản mặc định đã là **Tiền mặt** — đặt
tên ở **Tên tài khoản** rồi bấm **Lưu tài khoản**.

![Đã tạo tài khoản tiền mặt](user-guide/screenshots/03-accounts-02-cash-created.png)

### 3. Tạo thẻ ghi nợ VCB

Trong cùng hộp thoại, chọn **Thẻ ghi nợ**, rồi điền **Tên tài khoản**,
**Ngân hàng** và **4 số cuối**. Thẻ ghi nợ và thẻ tín dụng hiển thị tên kèm
bốn số cuối được che — ở đây là `VCB Debit (**** 1234)`.

![Đã tạo thẻ ghi nợ](user-guide/screenshots/03-accounts-03-debit-created.png)

### 4. Tạo thẻ tín dụng Techcombank Visa

Chọn **Thẻ tín dụng** và điền thông tin thẻ:

- **Ngân hàng** và **4 số cuối**
- **Ngày sao kê** (1–28) — ngày trong tháng chốt sao kê
- **Số ngày miễn lãi** — thời gian từ ngày chốt sao kê đến hạn thanh toán
- **Hạn mức tín dụng** — tùy chọn, dùng cho thanh thể hiện mức sử dụng hạn
  mức
- **Expiration** — sau ngày này thẻ được hiển thị là hết hạn (và bị từ chối
  cho giao dịch mới)

![Biểu mẫu thẻ tín dụng](user-guide/screenshots/03-accounts-04-credit-form.png)

Khi đã điền đủ, bấm **Lưu tài khoản**.

![Đã tạo thẻ tín dụng](user-guide/screenshots/03-accounts-04-credit-created.png)

### 5. Tạo khoản vay mua nhà

Chọn **Khoản vay** và điền **Ngân hàng**, **Ngày bắt đầu vay**, **Ngày kết
thúc vay** và **Số tiền gốc**.

> **Vấn đề đã biết.** Biểu mẫu khoản vay hiện không lưu được: số tiền gốc
> được kiểm tra như chuỗi văn bản nên biểu mẫu báo `Invalid input: expected
> number, received string`. Cho tới khi lỗi này được sửa, chưa thể tạo khoản
> vay trong ứng dụng.

![Lỗi kiểm tra biểu mẫu khoản vay](user-guide/screenshots/03-accounts-05-loan-form-error.png)

![Khoản vay đã được tạo](user-guide/screenshots/03-accounts-05-loan-created.png)

### 6. Xem tất cả bốn tài khoản

Tab **Đang hoạt động** giờ liệt kê ví tiền mặt, thẻ ghi nợ, thẻ tín dụng và
khoản vay.

![Tất cả tài khoản](user-guide/screenshots/03-accounts-06-accounts-all.png)

### 7. Mở trang chi tiết thẻ tín dụng

Bấm vào tên thẻ (hoặc dùng menu **⋮** → **Xem**). Trang chi tiết tài khoản
hiển thị **Tổng quan chi tiêu** với mức sử dụng theo tháng và các khoản sắp
đến hạn, cùng **Lịch sử giao dịch** — cả hai đều trống cho tới khi thẻ được
dùng. Liên kết **Quay lại tài khoản** đưa về danh sách tài khoản.

![Trang chi tiết thẻ tín dụng](user-guide/screenshots/03-accounts-07-credit-detail-empty.png)

### 8. Chỉnh sửa thẻ ghi nợ

Mở menu **⋮** của thẻ và chọn **Chỉnh sửa**. Đổi một trường (ở đây **Ngân
hàng** thành `Vietcombank North`) và bấm **Lưu tài khoản**. Mở lại thẻ bằng
**Xem** sẽ thấy biểu mẫu chỉ đọc với giá trị đã lưu.

![Đã chỉnh sửa thẻ ghi nợ](user-guide/screenshots/03-accounts-08-debit-edited.png)

### 9. Tắt và bật lại khoản vay

Công tắc ở góc dưới bên phải của thẻ tài khoản chuyển tài khoản giữa **Đang
hoạt động** và **Không hoạt động**. Tài khoản bị tắt chuyển sang tab **Không
hoạt động**, không còn được chọn cho giao dịch mới và vẫn giữ lịch sử. Gạt
lại công tắc để kích hoạt lại.

![Khoản vay đã tắt](user-guide/screenshots/03-accounts-09-loan-deactivated.png)

### 10. Liên kết tài khoản vào sổ

Giao dịch được ghi theo một tài khoản *đã liên kết với sổ*. Mở sổ, vào tab
**Tài khoản** và bấm **Liên kết tài khoản**. Hộp thoại liệt kê các tài khoản
chưa liên kết — bấm một tài khoản để liên kết. Lặp lại cho cả bốn tài khoản;
mỗi lần liên kết được xác nhận bằng thông báo "Successfully linked account to
journal!".

![Tài khoản đã liên kết vào sổ](user-guide/screenshots/03-accounts-10-journal-accounts-linked.png)

### 11. Gỡ liên kết và xóa một tài khoản dự phòng

Tab **Tài khoản** của sổ cũng có nút **Tạo tài khoản mới** riêng, tạo tài
khoản mới và liên kết vào sổ trong một bước (hộp thoại có tiêu đề **New
Account**). Dùng nút này để thêm thẻ ghi nợ dự phòng **Old Card**
(`Vietcombank`, 4 số cuối `9999`); thông báo "Successfully created new
account!" xác nhận và thẻ xuất hiện trong sổ. Sau đó mở menu **⋮** của thẻ và
chọn **Hủy liên kết**:

![Menu hủy liên kết](user-guide/screenshots/03-accounts-11-spare-unlink-menu.png)

Thông báo "Successfully unlinked account from journal!" xác nhận. Quay lại
trang tài khoản, menu **⋮** tương tự có **Xóa**:

![Xác nhận xóa tài khoản](user-guide/screenshots/03-accounts-11-spare-delete-confirm.png)

Xác nhận bằng **Có** — thẻ biến mất.

![Đã xóa tài khoản dự phòng](user-guide/screenshots/03-accounts-11-spare-deleted.png)

Việc gỡ liên kết và xóa bị từ chối khi vẫn còn thứ gì đó tham chiếu tới tài
khoản — bạn sẽ thấy điều này ở chương sau khi đã có giao dịch.

## 4. Ghi giao dịch

Giao dịch là các bút toán của sổ chi tiêu: **Chi tiêu** và **Thu nhập**, mỗi
giao dịch được ghi theo một tài khoản đã liên kết với sổ, do một cộng tác
viên chi trả và gắn ít nhất một nhãn. Ghi chú và quỹ chi tiêu là tùy chọn.

### 1. Mở tab giao dịch

Mở sổ **Weekend Getaways** từ danh sách sổ. Sổ mở ở tab **Giao dịch**, gồm
hai phần: **Tổng quan thanh toán** bên trái — tóm tắt hàng tháng, quỹ chi
tiêu, phân bổ theo tài khoản và các khoản đến hạn — và danh sách giao dịch
bên phải. Sổ mới hiển thị "Chưa có giao dịch nào. Nhấn + Tạo giao dịch mới để
bắt đầu ghi lại chi tiêu của bạn!".

![Tab giao dịch trống](user-guide/screenshots/04-transactions-01-transactions-empty.png)

### 2. Tạo khoản chi Team dinner

Bấm **Tạo giao dịch mới** để mở biểu mẫu giao dịch.

- **Loại** — **Chi tiêu** (mặc định) hoặc **Thu nhập**
- **Tiêu đề** và **Số tiền**
- **Ngày** theo định dạng `yyyy/MM/dd`; mặc định là hôm nay
- **Quỹ** — quỹ chi tiêu tùy chọn (xem chương 5)
- **Người thanh toán** — mặc định là bạn; có thể chọn cộng tác viên khi sổ
  được chia sẻ
- **Tài khoản** — một trong các tài khoản đã liên kết với sổ (chỉ tài khoản
  đang hoạt động)
- **Nhãn** — tối đa ba nhãn. Tìm nhãn có sẵn, hoặc khi văn bản không khớp gì
  hãy chọn **Add "…" to list**: nhãn được lưu vào sổ và chọn sẵn. Tên nhãn
  được tự động viết hoa chữ đầu (`food-drink` thành `Food-drink`).
- **Ghi chú** — văn bản tự do, tùy chọn

Điền khoản ăn tối: `Team dinner`, `1200000`, tài khoản `Techcombank Visa
(**** 5678)`, nhãn mới `food-drink` và ghi chú `Monthly team dinner`, rồi bấm
**Lưu giao dịch**. Thông báo "Tạo giao dịch thành công!" xác nhận bút toán.

![Hộp thoại tạo giao dịch mới](user-guide/screenshots/04-transactions-02-new-transaction-dialog.png)

![Đã tạo khoản chi Team dinner](user-guide/screenshots/04-transactions-02-team-dinner-created.png)

### 3. Tạo khoản chi Coffee beans

Ghi khoản chi thứ hai — `Coffee beans`, `250000`, thanh toán từ **Ví tiền
mặt** và dùng lại nhãn **Food-drink** đã có.

![Đã tạo khoản chi Coffee beans](user-guide/screenshots/04-transactions-03-coffee-created.png)

### 4. Ghi thu nhập freelance

Chọn **Thu nhập** làm loại, rồi ghi `Freelance payment`, `5000000`, trên
**VCB Debit (**** 1234)** với nhãn mới `income`. Khoản thu nhập hiển thị màu
xanh lá, khoản chi màu đỏ.

![Đã ghi thu nhập freelance](user-guide/screenshots/04-transactions-04-income-created.png)

### 5. Ghi thực phẩm tháng trước

Khoản chi có thể ghi lùi ngày: nhập vào **Ngày** một ngày của tháng trước (ở
đây là ngày 20 tháng trước), rồi ghi `November groceries`, `2300000`, trên
**Techcombank Visa (**** 5678)** với nhãn mới `groceries`. Vì sổ hiển thị
từng tháng một, khoản chi mới chưa hiện trong danh sách tháng hiện tại.

![Ngày giao dịch ghi lùi](user-guide/screenshots/04-transactions-05-backdated-date.png)

### 6. Chuyển sang tháng trước

Thẻ **Tóm tắt hàng tháng** có hai mũi tên ‹ và › cạnh tên tháng. Lùi về
tháng trước: danh sách chỉ còn **November groceries**, và các tổng của phần
tóm tắt chuyển theo tháng đó. Tiến lại để về tháng hiện tại.

![Xem tháng trước](user-guide/screenshots/04-transactions-06-previous-month.png)

### 7. Tìm giao dịch theo tiêu đề

Nhập vào ô **Tìm kiếm...** phía trên danh sách. Tìm kiếm khớp với tiêu đề
giao dịch khi bạn gõ (sau một nhịp ngắn) — `coffee` thu hẹp danh sách còn
**Coffee beans**. Xóa nội dung ô để xem lại mọi giao dịch của tháng.

![Đã lọc theo tìm kiếm](user-guide/screenshots/04-transactions-07-search-filtered.png)

### 8. Lọc theo tài khoản

Bấm **Lọc theo tài khoản** và chọn một tài khoản trong danh sách nút chọn —
chọn **Ví tiền mặt** chỉ hiện các giao dịch tiền mặt. Nút **Clear** đặt lại
bộ lọc.

![Đã lọc theo tài khoản](user-guide/screenshots/04-transactions-08-account-filtered.png)

### 9. Xem chi tiết giao dịch

Mỗi dòng giao dịch có menu **⋯** (**Open menu**) gồm **Chi tiết**, **Chỉnh
sửa**, **Tạo bản sao** và **Xóa**. **Chi tiết** mở hộp thoại chỉ đọc **Chi
tiết giao dịch**. Bạn cũng có thể bấm vào tiêu đề giao dịch.

![Chi tiết giao dịch](user-guide/screenshots/04-transactions-09-view-dialog.png)

### 10. Chỉnh sửa giao dịch Team dinner

Từ menu của dòng, chọn **Chỉnh sửa**, đổi **Tiêu đề** thành `Team dinner &
karaoke` và bấm **Lưu giao dịch**. Dòng được cập nhật ngay tại chỗ.

![Chỉnh sửa giao dịch](user-guide/screenshots/04-transactions-10-edit-dialog.png)

![Dòng đã chỉnh sửa](user-guide/screenshots/04-transactions-10-edited-row.png)

### 11. Nhân bản giao dịch

**Tạo bản sao** mở biểu mẫu giao dịch đã điền sẵn giá trị của dòng; lưu lại
sẽ tạo bút toán thứ hai.

![Đã tạo bản sao](user-guide/screenshots/04-transactions-11-duplicate-created.png)

### 12. Xóa bản sao

Mở menu của bản sao và chọn **Xóa**. Hộp thoại xác nhận **Xác nhận xóa giao
dịch** hỏi trước — bấm **Có, xóa giao dịch**. Thông báo "Successfully deleted
transaction" xác nhận.

![Xác nhận xóa](user-guide/screenshots/04-transactions-12-delete-confirm.png)

![Sau khi xóa](user-guide/screenshots/04-transactions-12-after-delete.png)

### 13. Xóa tài khoản đang được dùng bị từ chối

Khi tài khoản đã có giao dịch (hoặc đang liên kết với sổ), SpendWise bảo vệ
nó. Trên trang **Tài khoản tiêu dùng**, thử xóa **Techcombank Visa (****
5678)** bằng menu **⋮** → **Xóa** → **Có**: việc xóa bị từ chối với thông
báo "Tài khoản này vẫn đang được một sổ chi tiêu sử dụng hoặc có giao dịch.
Hãy gỡ liên kết trước.".

![Xóa tài khoản bị từ chối](user-guide/screenshots/04-transactions-13-delete-refused.png)

### 14. Gỡ liên kết tài khoản đang được dùng bị từ chối

Sự bảo vệ tương tự áp dụng trong sổ. Mở tab **Tài khoản** của sổ, mở menu
**⋮** của **Ví tiền mặt** và chọn **Hủy liên kết**: yêu cầu bị từ chối với
"Could not unlink selected account: Account is already in use in some
transactions or repayments". Chỉ có thể gỡ liên kết tài khoản khi sổ không
còn giao dịch hoặc khoản thanh toán nào trên tài khoản đó.

![Gỡ liên kết tài khoản bị từ chối](user-guide/screenshots/04-transactions-14-unlink-refused.png)

## 5. Lập ngân sách với quỹ chi tiêu

Quỹ chi tiêu là ngân sách hàng tháng theo từng sổ. Mỗi quỹ có tên và hạn mức
hàng tháng; SpendWise cộng các khoản chi trong tháng được gán vào quỹ và
hiển thị thanh tiến độ. Hạn mức dùng đơn vị tiền tệ của sổ.

### 1. Xem thẻ quỹ chi tiêu đang trống

Trên tab **Giao dịch**, cột bên trái có thẻ **Quỹ chi tiêu**. Sổ chưa có
ngân sách hiển thị "Chưa có quỹ chi tiêu nào." và nút **Thêm quỹ**.

![Quỹ chi tiêu đang trống](user-guide/screenshots/05-spending-categories-01-categories-empty.png)

### 2. Tạo quỹ Food & Drinks

Bấm **Thêm quỹ**, nhập **Tên quỹ** là `Food & Drinks` và **Hạn mức** là
`2000000`, rồi bấm **Lưu quỹ**. Thông báo "Category created successfully!"
xác nhận và quỹ xuất hiện trong thẻ.

![Hộp thoại thêm quỹ](user-guide/screenshots/05-spending-categories-02-add-category-dialog.png)

![Đã tạo quỹ](user-guide/screenshots/05-spending-categories-02-category-created.png)

### 3. Gán quỹ cho một giao dịch

Mở menu **Chi tiết** của **Team dinner & karaoke** → **Chỉnh sửa**, chọn
**Food & Drinks** ở ô **Quỹ**, và lưu bằng **Lưu giao dịch**.

![Đã gán quỹ](user-guide/screenshots/05-spending-categories-03-category-assigned.png)

### 4. Theo dõi chi tiêu qua thanh tiến độ

Quỹ giờ hiển thị khoản chi so với hạn mức: thanh ghi
`1.200.000 ₫ / 2.000.000 ₫` (60%) và **Còn lại** hiện `800.000 ₫`. Màu thanh
theo mức sử dụng: xanh lá dưới 60%, vàng từ 60% đến 79%, đỏ từ 80% (và đầy
màu đỏ khi chạm hạn mức). Chỉ giao dịch **Chi tiêu** được tính vào quỹ.

![Tiến độ quỹ](user-guide/screenshots/05-spending-categories-04-category-progress.png)

### 5. Xóa quỹ

Mở menu **⋮** (**Open menu**) của quỹ và chọn **Xoá**. Thông báo "Category
deleted successfully!" xác nhận và thẻ trở về trạng thái rỗng. Các giao dịch
từng dùng quỹ vẫn được giữ — chúng chỉ được gỡ khỏi quỹ.

![Đã xóa quỹ](user-guide/screenshots/05-spending-categories-05-category-deleted.png)

## 6. Thanh toán các khoản đến hạn

Thẻ tín dụng và khoản vay có kỳ sao kê dựa trên ngày sao kê (với thẻ tín
dụng, ngày sao kê `5` nghĩa là kỳ từ ngày 5 tháng này đến ngày 4 tháng sau).
Mọi kỳ sao kê **đã chốt** có chi tiêu sẽ xuất hiện trong thẻ **Các khoản đến
hạn** cho tới khi được thanh toán; kỳ hiện tại đang mở được loại trừ. Mỗi
dòng hiển thị tài khoản, kỳ sao kê (**Kỳ sao kê**), ngày đến hạn (**Đến
hạn**), số tiền và huy hiệu trạng thái — **Chưa đến hạn**, **Đến hạn sau N
ngày**, **Đến hạn hôm nay** hoặc **Quá hạn**.

### 1. Xem khoản đến hạn của thẻ tín dụng

Mở sổ. Với khoản thực phẩm tháng trước trên **Techcombank Visa (****
5678)**, thẻ liệt kê kỳ sao kê đã chốt *5 tháng 11 – 4 tháng 12*, đến hạn *29
tháng 12* (25 ngày sau khi sao kê chốt ngày 4 tháng 12), số tiền `2.300.000
₫`, cùng nút **Thanh toán**.

![Khoản sắp đến hạn](user-guide/screenshots/06-repayments-01-upcoming-due.png)

### 2. Bắt đầu thanh toán

Bấm **Thanh toán**. Hộp thoại **Thanh toán tín dụng** nhắc lại khoản đến hạn
và hỏi thông tin thanh toán dưới mục **Payment info**: **Date**, **Paid by**,
**Account** và **Submit**.

![Hộp thoại thanh toán](user-guide/screenshots/06-repayments-02-repayment-dialog.png)

### 3. Gửi thanh toán

Chọn ngày hôm nay, **Paid by** là `Minh Nguyễn (user-guide@spendwise.dev)`
và **Account** là `Ví tiền mặt`, rồi bấm **Submit**. SpendWise tự tính số tiền
từ các giao dịch trong kỳ sao kê — bạn chỉ chọn ngày và thông tin thanh toán.
Thông báo "Successfully paid off!" xác nhận thanh toán, và dòng chuyển từ
**Thanh toán** sang nút **Đã thanh toán** bị vô hiệu hóa.

Một khoản thanh toán là bản ghi riêng cho tài khoản và kỳ sao kê đó (mỗi kỳ
một bản ghi); nó không thêm giao dịch vào sổ.

![Đã điền thông tin thanh toán](user-guide/screenshots/06-repayments-03-repayment-filled.png)

![Khoản đến hạn đã thanh toán](user-guide/screenshots/06-repayments-03-due-paid-off.png)

## 7. Chia sẻ sổ chi tiêu

Sổ chi tiêu là cuốn sổ chung. Chủ sở hữu có thể thêm người dùng SpendWise
khác làm cộng tác viên và xóa họ sau đó. Người được mời phải đã có tài khoản
SpendWise — trong phần này tài khoản thứ hai là `collaborator@spendwise.dev`.

### 1. Mở tab Quyền truy cập

Trong sổ, mở **Quyền truy cập**. Danh sách **Được chia sẻ với** hiển thị
từng thành viên kèm quyền — `owner` cho bạn (nút xóa bị vô hiệu hóa) và
`write` cho người bạn mời. **Mời** thêm cộng tác viên.

![Tab Quyền truy cập, chỉ có chủ sở hữu](user-guide/screenshots/07-access-01-access-owner-only.png)

### 2. Mời cộng tác viên

Bấm **Mời**, nhập địa chỉ email của cộng tác viên vào **Email**, và bấm **Chia
sẻ** trong hộp thoại **Chia sẻ sổ chi tiêu**. Thông báo "Collaborator
invited successfully!" xác nhận và danh sách hiển thị
`Lan Phạm (collaborator@spendwise.dev)` với quyền `write`.

Lời mời có hiệu lực ngay — không có bước chấp nhận. Hộp thoại luôn cấp quyền
`write` (quyền ghi vào sổ).

![Hộp thoại mời](user-guide/screenshots/07-access-02-invite-dialog.png)

![Đã mời cộng tác viên](user-guide/screenshots/07-access-02-collaborator-invited.png)

### 3. Xóa cộng tác viên

Bấm nút thùng rác trên dòng của cộng tác viên. Hộp thoại xác nhận **Xác nhận
xóa quyền truy cập** nêu tên thành viên — xác nhận bằng **Có, xóa quyền truy
cập**.

> **Vấn đề đã biết.** Việc xóa cộng tác viên thành công ở máy chủ, nhưng
> danh sách vẫn hiển thị thành viên đã xóa cho tới khi dữ liệu sổ được tải
> lại (tải lại trang).

![Xác nhận xóa cộng tác viên](user-guide/screenshots/07-access-03-remove-confirm.png)

![Đã xóa cộng tác viên](user-guide/screenshots/07-access-03-collaborator-removed.png)

## 8. Xem tổng quan của bạn

SpendWise tóm tắt dữ liệu của bạn ở hai nơi: cột **Tổng quan thanh toán**
của sổ và trang chi tiết từng tài khoản. Trang tổng quan chung chưa có (xem
"Sắp ra mắt" bên dưới).

### 1. Đọc tóm tắt hàng tháng của sổ

Mở tab **Giao dịch** của sổ. Thẻ **Tóm tắt hàng tháng** hiển thị tháng đang
chọn với hai mũi tên ‹ và ›:

- **Tổng chi tiêu** — số tiền của tháng và mức thay đổi so với tháng trước
  (xanh khi thấp hơn, đỏ khi cao hơn)
- **Hạng mục chi tiêu nhiều nhất** — các nhãn có số tiền lớn nhất trong tháng
- **Phân bổ theo tài khoản** — biểu đồ tròn kèm chú giải liệt kê từng tài
  khoản

> **Vấn đề đã biết.** **Tổng chi tiêu** cộng *mọi* giao dịch của tháng, kể
> cả thu nhập: với dữ liệu trong hướng dẫn này, thẻ hiển thị `6.450.000 ₫`
> (1.200.000 ăn tối + 250.000 cà phê + 5.000.000 thu nhập) và mức thay đổi
> `+4.150.000 ₫` so với `2.300.000 ₫` của tháng trước. Các nhãn hàng đầu và
> biểu đồ theo tài khoản cũng gồm thu nhập (do đó có **Income** với
> `5.000.000 ₫`). Cho tới khi lỗi này được sửa, hãy xem thẻ này là tổng khối
> lượng giao dịch của tháng chứ không chỉ khoản chi.

![Tóm tắt hàng tháng](user-guide/screenshots/08-reporting-01-monthly-summary.png)

### 2. Xem phân bổ mức sử dụng

Dưới phần tóm tắt, thẻ **Đã tiêu (tháng 12 năm 2026)** liệt kê từng tài
khoản đang hoạt động đã liên kết với sổ cùng tổng giao dịch của tháng ghi
trên tài khoản đó — **VCB Debit (**** 1234)** `5.000.000 ₫`, **Home Loan**
`0 ₫`, **Ví tiền mặt** `250.000 ₫` và **Techcombank Visa (**** 5678)**
`1.200.000 ₫`.

![Phân bổ mức sử dụng](user-guide/screenshots/08-reporting-02-usage-breakdown.png)

### 3. Xem tổng quan tài khoản trên trang tài khoản

Mỗi thẻ trên trang **Tài khoản tiêu dùng** hiển thị **Đã tiêu tháng này** —
tổng của tháng hiện tại cho tài khoản đó (`1.200.000 ₫` trên Techcombank
Visa, `5.000.000 ₫` trên VCB Debit, `250.000 ₫` trên Ví tiền mặt; tài khoản
không có giao dịch sẽ không có dòng này).

![Trang tài khoản với chi tiêu tháng](user-guide/screenshots/08-reporting-03-accounts-summaries.png)

### 4. Xem lại trang chi tiết thẻ tín dụng

Mở **Techcombank Visa (**** 5678)** từ trang tài khoản. Mục **Tổng quan chi
tiêu** giờ hiển thị một dòng sử dụng cho mỗi kỳ sao kê:

- **Thg 12 2026** — **Đã chi:** `1.200.000 ₫` / **Hạn mức:** `20.000.000 ₫`,
  **Đã tiêu:** `6%` (thanh xanh lá)
- **Thg 11 2026** — `2.300.000 ₫`, **Đã tiêu:** `11.5%`

**Các khoản sắp đến hạn** liệt kê kỳ đang mở (**Kỳ hiện tại**, đến hạn 29
tháng 1) và kỳ sao kê bạn đã thanh toán ở chương 6, với nút **Đã thanh toán**
bị vô hiệu hóa. **Lịch sử giao dịch** liệt kê các giao dịch của thẻ — **Team
dinner & karaoke** và **November groceries** — kèm ngày, loại và số tiền.

![Chi tiết thẻ tín dụng sau khi có giao dịch](user-guide/screenshots/08-reporting-04-credit-detail-updated.png)

## Sắp ra mắt

Những khả năng sau đang được dự kiến — hiện **chưa** có:

- **Quy trình phê duyệt giao dịch** — trạng thái Pending / Approved /
  Rejected có trong mô hình dữ liệu, nhưng mọi giao dịch hiện được tự động
  duyệt và không có thao tác duyệt/từ chối.
- **Cài đặt sổ chi tiêu** — chưa có cách nào yêu cầu phê duyệt giao dịch hoặc
  định nghĩa mặc định cho nhãn, tài khoản hay cộng tác viên mới.
- **Chuyển khoản** — giao dịch chỉ có **Chi tiêu** hoặc **Thu nhập**; bút
  toán chuyển khoản và tài khoản đích đang được dự kiến.
- **Quản lý nhãn** — nhãn có thể tạo nhưng chưa đổi tên hay xóa được, và
  chưa có việc gán lại giao dịch khi xóa.
- **Lịch sử thay đổi giao dịch** — chưa có nhật ký thay đổi cho giao dịch.
- **Bộ lọc nâng cao** — lọc theo nhãn, khoảng số tiền, quỹ, trạng thái hoặc
  người thanh toán chưa được triển khai (đã có tìm kiếm, chuyển tháng và lọc
  theo tài khoản).
- **Sửa khoản thanh toán** — khoản thanh toán không thể sửa hay xóa.
- **Sửa quỹ chi tiêu** — hạn mức của quỹ cố định sau khi tạo, và kỳ hạn mức
  chỉ theo tháng.
- **Số dư tài khoản** và loại tài khoản **Ví điện tử (E-Wallet)**.
- **SaveVault** — két tiết kiệm và mục tiêu tiết kiệm chưa tồn tại.
- **Trang tổng quan** — trang tổng quan chung mới là chỗ giữ chỗ; các tóm tắt
  hiện nằm ở trang sổ và trang tài khoản (xem chương 8). Tóm tắt thu nhập và
  số dư ròng, phân bổ theo cộng tác viên, xuất CSV và biểu đồ tiến độ mục
  tiêu tiết kiệm cũng đang được dự kiến.
- **Thông báo** — cho yêu cầu phê duyệt, cột mốc mục tiêu tiết kiệm và các
  ngày đến hạn sắp tới.
- **SSO và quản lý mật khẩu** — đăng nhập chỉ bằng email + mật khẩu; chưa có
  luồng đổi hay đặt lại mật khẩu.

## Các vấn đề đã biết

Phát hiện trong quá trình kiểm thử hướng dẫn này:

- **Tạo khoản vay trên giao diện bị lỗi** — trường **Số tiền gốc** báo
  `Invalid input: expected number, received string` và biểu mẫu không lưu
  được, nên hiện chưa thể tạo khoản vay trong ứng dụng (xem
  [3.5](#5-tạo-khoản-vay-mua-nhà)).
- **Tóm tắt hàng tháng của sổ gồm cả thu nhập** — trên trang sổ, **Tổng chi
  tiêu** cộng mọi giao dịch của tháng, kể cả thu nhập, và các nhãn hàng đầu
  cùng biểu đồ theo tài khoản cũng vậy (xem
  [8.1](#1-đọc-tóm-tắt-hàng-tháng-của-sổ)).
- **Xóa cộng tác viên để lại danh sách cũ** — việc xóa thành công, nhưng
  thành viên vẫn hiển thị ở tab Quyền truy cập cho tới khi dữ liệu sổ được
  tải lại (xem [7.3](#3-xóa-cộng-tác-viên)).
- **Bị đăng xuất khi phiên làm mới dưới tải** — access token hết hạn sau 30
  giây và các yêu cầu tiếp theo sẽ làm mới nó. Nếu nhiều yêu cầu đến cùng
  lúc quanh thời điểm hết hạn, việc làm mới có thể thất bại và bạn bị đưa về
  trang đăng nhập; hãy đăng nhập lại.
- **Tiến độ quỹ chi tiêu trên máy chủ không phải UTC** — nhóm theo tháng của
  quỹ chi tiêu được tính theo múi giờ địa phương của máy chủ nhưng lại đọc
  như UTC, nên trên máy chủ có múi giờ không phải UTC, thanh tiến độ có thể
  không hiển thị số đã chi của tháng hiện tại. Hãy chạy máy chủ ở UTC.
