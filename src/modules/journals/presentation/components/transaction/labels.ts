import { Language } from "@/components/common/i18n";

export interface TransactionLabels {
  searchPlaceholder: string;
  quickFilters: string;
  showOnlyCredit: string;
  filterByDate: string;
  currentMonth: string;
  lastMonth: string;
  mostRecent2Months: string;
  customDateRange: string;
  applyFilters: string;
  startDate: string;
  endDate: string;
  view: string;
  edit: string;
  delete: string;
  duplicate: string;
  archive: string;
  type: string;
  title: string;
  titlePlaceholder: string;
  amount: string;
  date: string;
  paidBy: string;
  paidByPlaceholder: string;
  tags: string;
  tagsPlaceholder: string;
  account: string;
  accountPlaceholder: string;
  linkAccountOnNoAccount: string;
  inactiveAccountSuffix: string;
  expiredAccountSuffix: string;
  expense: string;
  income: string;
  notes: string;
  notesPlaceholder: string;
  saveTransaction: string;
  category: string;
  categoryPlaceholder: string;
  clearCategory: string;
  cashbackCategory: string;
  cashbackCategoryPlaceholder: string;
  cashbackNoneOption: string;
  cashbackCategoryHint: string;
  cashbackEstimateWord: string;
  cashbackCardDefault: string;
  cashbackNoDefaultHint: string;
}

export const transactionLabels: Record<Language, TransactionLabels> = {
  en: {
    searchPlaceholder: "Search...",
    quickFilters: "Quick Filters",
    showOnlyCredit: "Show only credit transactions",
    filterByDate: "Filter by date",
    currentMonth: "Current Month",
    lastMonth: "Last Month",
    mostRecent2Months: "Most Recent 2 Months",
    customDateRange: "Custom",
    applyFilters: "Apply Filters",
    startDate: "Start Date",
    endDate: "End Date",
    view: "View",
    edit: "Edit",
    delete: "Delete",
    duplicate: "Duplicate",
    archive: "Archive",
    type: "Type",
    title: "Title",
    titlePlaceholder: "e.g. Pho lunch, Invoice #42",
    amount: "Amount",
    date: "Date",
    paidBy: "Paid By",
    paidByPlaceholder: "Select user...",
    tags: "Tags",
    tagsPlaceholder: "e.g. Food, Rent, etc.",
    account: "Account",
    accountPlaceholder: "e.g. Cash, Bank",
    linkAccountOnNoAccount: "Link an account to add a transaction",
    inactiveAccountSuffix: "(inactive)",
    expiredAccountSuffix: "(expired)",
    expense: "Expense",
    income: "Income",
    notes: "Notes",
    notesPlaceholder: "Optionally add notes for this transaction...",
    saveTransaction: "Save Transaction",
    category: "Category",
    categoryPlaceholder: "Select a category...",
    clearCategory: "Clear category",
    cashbackCategory: "Cashback category",
    cashbackCategoryPlaceholder: "Select a category...",
    cashbackNoneOption: "No cashback category",
    cashbackCategoryHint:
      "From this card's categories. Unset transactions use the card's default.",
    cashbackEstimateWord: "cashback",
    cashbackCardDefault: "(card default)",
    cashbackNoDefaultHint: "No cashback category set → earns nothing",
  },
  vi: {
    searchPlaceholder: "Tìm kiếm...",
    quickFilters: "Lọc nhanh",
    showOnlyCredit: "Chỉ hiển thị giao dịch tín dụng",
    filterByDate: "Lọc theo ngày",
    currentMonth: "Tháng này",
    lastMonth: "Tháng trước",
    mostRecent2Months: "2 tháng gần nhất",
    customDateRange: "Tùy chỉnh",
    applyFilters: "Áp dụng",
    startDate: "Ngày bắt đầu",
    endDate: "Ngày kết thúc",
    view: "Chi tiết",
    edit: "Chỉnh sửa",
    delete: "Xóa",
    duplicate: "Tạo bản sao",
    archive: "Lưu trữ",
    type: "Loại",
    title: "Tiêu đề",
    titlePlaceholder: "Ví dụ: Ăn trưa, Đóng tiền nhà, ...",
    amount: "Số tiền",
    date: "Ngày",
    paidBy: "Người thanh toán",
    paidByPlaceholder: "Chọn người chi trả...",
    tags: "Nhãn",
    tagsPlaceholder: "Ví dụ: Ăn uống, Tiền nhà, ...",
    account: "Tài khoản",
    accountPlaceholder: "Ví dụ: Tiền mặt, Thẻ, ...",
    linkAccountOnNoAccount: "Liên kết tài khoản để thêm giao dịch",
    inactiveAccountSuffix: "(không hoạt động)",
    expiredAccountSuffix: "(hết hạn)",
    expense: "Chi tiêu",
    income: "Thu nhập",
    notes: "Ghi chú",
    notesPlaceholder: "Thêm ghi chú cho giao dịch này (tùy chọn)...",
    saveTransaction: "Lưu giao dịch",
    category: "Quỹ",
    categoryPlaceholder: "Chọn quỹ để dùng ngân sách...",
    clearCategory: "Xóa quỹ",
    cashbackCategory: "Danh mục hoàn tiền",
    cashbackCategoryPlaceholder: "Chọn danh mục...",
    cashbackNoneOption: "Không chọn danh mục",
    cashbackCategoryHint:
      "Từ danh mục của thẻ này. Giao dịch để trống dùng danh mục mặc định của thẻ.",
    cashbackEstimateWord: "hoàn tiền",
    cashbackCardDefault: "(mặc định của thẻ)",
    cashbackNoDefaultHint: "Chưa có danh mục hoàn tiền → không được hoàn tiền",
  },
};
