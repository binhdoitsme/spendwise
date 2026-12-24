import { Language } from "@/components/common/i18n";

export interface AccountDetailLabels {
  backToAccounts: string;
  spendingSummary: string;
  upcomingDues: string;
  transactionHistory: string;
  noSummary: string;
  noTransactions: string;
  inactive: string;
  expired: string;
  expiration: string;
  cashback: string;
  cashbackCategories: string;
  spentOnCard: string;
  cashbackEarned: string;
  effectiveCost: string;
  earnedByCategory: string;
  defaultBadge: string;
  capReached: string;
  ofCap: string;
  noCashbackTransactions: string;
  previousMonth: string;
  nextMonth: string;
  cappedPill: string;
  noCashbackPill: string;
  defaultPillSuffix: string;
  defaultColumn: string;
  nameColumn: string;
  rateColumn: string;
  capColumn: string;
  addCategory: string;
  newCategoryName: string;
  noDefault: string;
  noDefaultHint: string;
  categoriesDescription: string;
  noCap: string;
  removeCategory: string;
  removeConfirmTitle: string;
  removeConfirmDescription: string;
  confirmRemove: string;
  cancel: string;
  categorySaved: string;
  categoryRemoved: string;
  categorySaveFailed: string;
  saveChanges: string;
  summaryLoadFailed: string;
  tabOverview: string;
  tabSettings: string;
}

export const accountDetailLabels: Record<Language, AccountDetailLabels> = {
  en: {
    backToAccounts: "Back to accounts",
    spendingSummary: "Spending Summary",
    upcomingDues: "Upcoming Dues",
    transactionHistory: "Transaction History",
    noSummary: "No spending recorded yet.",
    noTransactions: "No transactions recorded for this account yet.",
    inactive: "Inactive",
    expired: "Expired",
    expiration: "Expiration",
    cashback: "Cashback",
    cashbackCategories: "Cashback categories",
    spentOnCard: "Spent on card",
    cashbackEarned: "Cashback earned",
    effectiveCost: "Effective cost",
    earnedByCategory: "Earned by category this month",
    defaultBadge: "default",
    capReached: "cap reached",
    ofCap: "of {cap} cap",
    noCashbackTransactions: "No transactions in this month.",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    cappedPill: "capped",
    noCashbackPill: "no cashback",
    defaultPillSuffix: "(default)",
    defaultColumn: "Default",
    nameColumn: "Name",
    rateColumn: "Rate",
    capColumn: "Monthly cap",
    addCategory: "Add category",
    newCategoryName: "New category",
    noDefault: "No default",
    noDefaultHint: "Transactions without a category earn nothing",
    categoriesDescription:
      "This card's own categories, offered when recording a transaction on it. Rate applies per calendar month; caps optional. One category can be the card's default.",
    noCap: "No cap",
    removeCategory: "Remove category",
    removeConfirmTitle: "Remove cashback category?",
    removeConfirmDescription:
      "Transactions tagged with this category will no longer earn cashback from it; they fall back to the card's current default.",
    confirmRemove: "Yes, remove category",
    cancel: "Cancel",
    categorySaved: "Category saved",
    categoryRemoved: "Category removed",
    categorySaveFailed: "Could not save category",
    saveChanges: "Save changes",
    summaryLoadFailed: "Could not load cashback summary",
    tabOverview: "Overview",
    tabSettings: "Settings",
  },
  vi: {
    backToAccounts: "Quay lại tài khoản",
    spendingSummary: "Tổng quan chi tiêu",
    upcomingDues: "Các khoản sắp đến hạn",
    transactionHistory: "Lịch sử giao dịch",
    noSummary: "Chưa có chi tiêu nào được ghi nhận.",
    noTransactions: "Chưa có giao dịch nào cho tài khoản này.",
    inactive: "Không hoạt động",
    expired: "Hết hạn",
    expiration: "Ngày hết hạn",
    cashback: "Hoàn tiền",
    cashbackCategories: "Danh mục hoàn tiền",
    spentOnCard: "Chi tiêu trên thẻ",
    cashbackEarned: "Hoàn tiền nhận được",
    effectiveCost: "Chi phí thực tế",
    earnedByCategory: "Hoàn tiền theo danh mục tháng này",
    defaultBadge: "mặc định",
    capReached: "đã đạt hạn mức",
    ofCap: "trên hạn mức {cap}",
    noCashbackTransactions: "Chưa có giao dịch trong tháng này.",
    previousMonth: "Tháng trước",
    nextMonth: "Tháng sau",
    cappedPill: "hết hạn mức",
    noCashbackPill: "không hoàn tiền",
    defaultPillSuffix: "(mặc định)",
    defaultColumn: "Mặc định",
    nameColumn: "Tên",
    rateColumn: "Tỷ lệ",
    capColumn: "Hạn mức tháng",
    addCategory: "Thêm danh mục",
    newCategoryName: "Danh mục mới",
    noDefault: "Không có mặc định",
    noDefaultHint: "Giao dịch không có danh mục sẽ không được hoàn tiền",
    categoriesDescription:
      "Các danh mục riêng của thẻ này, dùng khi ghi giao dịch trên thẻ. Tỷ lệ áp dụng theo tháng; hạn mức là tùy chọn. Một danh mục có thể là mặc định của thẻ.",
    noCap: "Không giới hạn",
    removeCategory: "Xóa danh mục",
    removeConfirmTitle: "Xóa danh mục hoàn tiền?",
    removeConfirmDescription:
      "Giao dịch gắn danh mục này sẽ không còn hoàn tiền từ nó; chúng quay về danh mục mặc định hiện tại của thẻ.",
    confirmRemove: "Có, xóa danh mục",
    cancel: "Hủy",
    categorySaved: "Đã lưu danh mục",
    categoryRemoved: "Đã xóa danh mục",
    categorySaveFailed: "Không thể lưu danh mục",
    saveChanges: "Lưu thay đổi",
    summaryLoadFailed: "Không thể tải hoàn tiền",
    tabOverview: "Tổng quan",
    tabSettings: "Cài đặt",
  },
};
