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
  },
};
