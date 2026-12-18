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
  inactiveAccounts: string;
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
    inactiveAccounts: "Inactive accounts",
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
    inactiveAccounts: "Tài khoản không hoạt động",
  },
};
