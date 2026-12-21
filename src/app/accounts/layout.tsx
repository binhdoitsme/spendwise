import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Accounts | SpendWise",
};

export default function AccountsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
