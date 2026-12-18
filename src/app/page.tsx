import type { Metadata } from "next";
import { HomeContent } from "./content";

export const metadata: Metadata = {
  title: "How to Use SpendWise | SpendWise",
  description: "A quick guide to accounts, finance journals, transactions, and collaborators in SpendWise.",
};

export default function Home() {
  return <HomeContent />;
}
