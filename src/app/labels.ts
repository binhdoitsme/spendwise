import { Language } from "@/components/common/i18n";

export interface HomePageLabels {
  eyebrow: string;
  title: string;
  subtitle: string;
  steps: { title: string; description: string }[];
  start: string;
}

export const homePageLabels: Record<Language, HomePageLabels> = {
  en: {
    eyebrow: "Getting started",
    title: "How to use SpendWise",
    subtitle:
      "SpendWise keeps shared finances in one place. Four steps to get going.",
    steps: [
      {
        title: "Add your accounts",
        description:
          "Create cash, bank, or card accounts under Accounts. They are the sources and destinations of your transactions.",
      },
      {
        title: "Create a finance journal",
        description:
          "Start a journal from Journals. It is a shared ledger for money coming in and going out.",
      },
      {
        title: "Record transactions",
        description:
          "Open a journal, add income, expenses, or transfers, pick accounts, and tag entries. Approve or reject when required.",
      },
      {
        title: "Invite collaborators",
        description:
          "Use the Access tab to invite people to the journal, so everyone records in the same ledger.",
      },
    ],
    start: "Go to my journals",
  },
  vi: {
    eyebrow: "Bắt đầu sử dụng",
    title: "Cách sử dụng SpendWise",
    subtitle:
      "SpendWise giúp bạn và mọi người cùng quản lý tài chính chung. Bốn bước để bắt đầu.",
    steps: [
      {
        title: "Thêm tài khoản",
        description:
          "Tạo tài khoản tiền mặt, ngân hàng hoặc thẻ trong trang Tài khoản. Đây là nguồn và đích của giao dịch.",
      },
      {
        title: "Tạo sổ chi tiêu",
        description:
          "Chọn Tạo sổ chi tiêu mới trong trang Sổ chi tiêu. Đây là cuốn sổ chung ghi lại tiền vào và tiền ra.",
      },
      {
        title: "Ghi giao dịch",
        description:
          "Mở sổ chi tiêu, thêm thu, chi hoặc chuyển khoản, chọn tài khoản và gắn nhãn. Phê duyệt hoặc từ chối khi được yêu cầu.",
      },
      {
        title: "Mời cộng tác viên",
        description:
          "Dùng tab Quyền truy cập để mời người khác vào sổ, cùng ghi chép trên một cuốn sổ.",
      },
    ],
    start: "Đi đến sổ chi tiêu",
  },
};
