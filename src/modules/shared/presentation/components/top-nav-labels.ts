export interface TopNavigationLabels {
  dashboard: string;
  journals: string;
  accounts: string;
  help: string;
  signOut: string;
  signIn: string;
}

export const topNavigationLabels: Record<string, TopNavigationLabels> = {
  en: {
    dashboard: "Dashboard",
    journals: "Finance Journals",
    accounts: "Accounts",
    help: "Help",
    signOut: "Sign Out",
    signIn: "Sign In",
  },
  vi: {
    dashboard: "Tổng quan",
    journals: "Sổ chi tiêu",
    accounts: "Tài khoản tiêu dùng",
    help: "Hỗ trợ",
    signOut: "Đăng xuất",
    signIn: "Đăng nhập",
  },
};
