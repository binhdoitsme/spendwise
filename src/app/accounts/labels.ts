import { Language } from "@/components/common/i18n";

export interface AccountPageLabels {
  myAccounts: string;
  newAccount: string;
  viewAccount: string;
  editAccount: string;
  confirmDeleteAccount: string;
  deleteConfirmPrompt: string;
  yes: string;
  no: string;
  failedToDelete: string;
  accountInUse: string;
  failedToCreate: string;
  allAccounts: string;
  activeAccounts: string;
  inactiveAccounts: string;
  noAccountsInCategory: string;
  failedToToggleActive: string;
}

export const accountPageLabels: Record<Language, AccountPageLabels> = {
  en: {
    myAccounts: "My Accounts",
    newAccount: "New Account",
    viewAccount: "View Account",
    editAccount: "Edit Account",
    confirmDeleteAccount: "Confirm Delete Account",
    deleteConfirmPrompt: "Are you sure want to delete this account?",
    yes: "Yes",
    no: "No",
    failedToDelete: "Failed to delete account!",
    accountInUse:
      "This account is still used by a journal or has transactions. Unlink it first.",
    failedToCreate: "Failed to create account:",
    allAccounts: "All",
    activeAccounts: "Active",
    inactiveAccounts: "Inactive",
    noAccountsInCategory: "No accounts match this category",
    failedToToggleActive: "Failed to update account status!",
  },
  vi: {
    myAccounts: "Tài khoản của tôi",
    newAccount: "Tạo tài khoản mới",
    viewAccount: "Xem tài khoản",
    editAccount: "Chỉnh sửa tài khoản",
    confirmDeleteAccount: "Xác nhận xóa tài khoản",
    deleteConfirmPrompt: "Bạn có chắc chắn muốn xóa tài khoản này không?",
    yes: "Có",
    no: "Không",
    failedToDelete: "Xóa tài khoản thất bại!",
    accountInUse:
      "Tài khoản này vẫn đang được một sổ chi tiêu sử dụng hoặc có giao dịch. Hãy gỡ liên kết trước.",
    failedToCreate: "Tạo tài khoản thất bại:",
    allAccounts: "Tất cả",
    activeAccounts: "Đang hoạt động",
    inactiveAccounts: "Không hoạt động",
    noAccountsInCategory: "Không có tài khoản nào trong mục này",
    failedToToggleActive: "Cập nhật trạng thái tài khoản thất bại!",
  },
};
