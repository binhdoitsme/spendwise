"use client";

import { useI18n } from "@/components/common/i18n";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  AccountDetailedDto,
} from "@/modules/accounts/application/dto/dtos.types";
import { AccountTransactionDto } from "@/modules/journals/application/dto/dtos.types";
import {
  AccountSummaryDto,
  CashbackMonthSummaryDto,
} from "@/modules/reports/application/dto/dtos.types";
import { MonthlyUsage } from "@/modules/reports/presentation/components/monthly-usage";
import { PaymentDueRow } from "@/modules/reports/presentation/components/payment-due";
import { ArrowLeft } from "lucide-react";
import { DateTime } from "luxon";
import Link from "next/link";
import { useMemo } from "react";
import { CreditCashbackSection } from "./components/credit-cashback-section";
import { accountDetailLabels } from "./labels";

export interface AccountDetailContentProps {
  account: AccountDetailedDto;
  summary: AccountSummaryDto;
  transactions: AccountTransactionDto[];
  cashback?: CashbackMonthSummaryDto;
}

export function AccountDetailContent({
  account,
  summary,
  transactions,
  cashback,
}: AccountDetailContentProps) {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, AccountTransactionDto[]>();
    for (const transaction of transactions) {
      const group = groups.get(transaction.date) ?? [];
      group.push(transaction);
      groups.set(transaction.date, group);
    }
    return Array.from(groups.entries());
  }, [transactions]);

  // The summary carries every statement period the card ever had; only
  // periods whose due date has not passed are still "upcoming".
  const today = DateTime.now().startOf("day");
  const upcomingDues = summary.upcomingDues.filter(
    ({ dueDate }) => DateTime.fromISO(dueDate).startOf("day") >= today
  );

  return (
    <div className="w-full p-6 space-y-6 overflow-auto">
      <div className="space-y-3">
        <Link
          href="/accounts"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> {labels.backToAccounts}
        </Link>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold">{account.displayName}</h1>
          {account.status !== "active" && (
            <Badge
              variant={account.status === "expired" ? "destructive" : "secondary"}
            >
              {account.status === "expired" ? labels.expired : labels.inactive}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground capitalize">
          {account.type}
          {"bankName" in account && ` · ${account.bankName}`}
          {"last4" in account && ` · •••• ${account.last4}`}
          {account.type === "credit" &&
            ` · ${labels.expiration}: ${account.expiration}`}
        </p>
      </div>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>{labels.spendingSummary}</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="space-y-4">
          {summary.monthlySpends.length === 0 && upcomingDues.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">
              {labels.noSummary}
            </p>
          ) : (
            <>
              {summary.monthlySpends.map((spend, index) => (
                <MonthlyUsage
                  key={index}
                  item={spend}
                  language={language}
                  orientation="month"
                />
              ))}
              {upcomingDues.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">
                    {labels.upcomingDues}
                  </h3>
                  {upcomingDues.map((due, index) => (
                    <PaymentDueRow
                      key={index}
                      item={due}
                      language={language}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {account.type === "credit" && cashback && (
        <CreditCashbackSection
          accountId={account.id}
          initialSummary={cashback}
        />
      )}

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>{labels.transactionHistory}</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="space-y-4">
          {groupedByDate.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">
              {labels.noTransactions}
            </p>
          ) : (
            groupedByDate.map(([date, records]) => (
              <div key={date} className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground">
                  {DateTime.fromISO(date, { zone: "utc" })
                    .setLocale(language)
                    .toLocaleString(DateTime.DATE_MED)}
                </h3>
                {records.map((transaction) => (
                  <div key={transaction.id} className="space-y-2">
                    <div className="flex justify-between items-center gap-4 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">
                          {transaction.title}
                        </p>
                        <p className="text-muted-foreground">
                          {transaction.type} · {transaction.status}
                        </p>
                      </div>
                      <span className="font-semibold whitespace-nowrap">
                        {new Intl.NumberFormat("de-DE", {
                          style: "currency",
                          currency: transaction.currency,
                        }).format(transaction.amount)}
                      </span>
                    </div>
                    <Separator />
                  </div>
                ))}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
