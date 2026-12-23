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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { useMemo, useState } from "react";
import { CashbackCategoriesCard } from "./components/cashback-categories-card";
import { CashbackMonthCard } from "./components/cashback-month-card";
import { MonthPicker } from "./components/month-picker";
import { useCashback } from "./hooks";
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

  // One picked month drives every card on the page. The cashback summary is
  // already the current month when the page loads, so it seeds the choice.
  const [month, setMonth] = useState(
    cashback?.month ?? DateTime.utc().toFormat("yyyy-MM")
  );
  const monthStart = DateTime.fromFormat(month, "yyyy-MM", {
    zone: "utc",
  }).startOf("month");
  const monthEnd = monthStart.endOf("month");
  // A statement is a window (e.g. Nov 15 - Dec 14): show every window that
  // overlaps the picked month, not only the ones that start in it.
  const overlapsMonth = (period: { start: string; end: string }) =>
    DateTime.fromISO(period.start, { zone: "utc" }) <= monthEnd &&
    DateTime.fromISO(period.end, { zone: "utc" }) >= monthStart;

  const cashbackState = useCashback(account.id, month, cashback);

  const monthlySpends = summary.monthlySpends.filter((spend) =>
    overlapsMonth(spend.period)
  );

  // Only periods whose due date has not passed are still "upcoming".
  const today = DateTime.now().startOf("day");
  const upcomingDues = summary.upcomingDues.filter(
    ({ dueDate, statementPeriod }) =>
      DateTime.fromISO(dueDate).startOf("day") >= today &&
      overlapsMonth(statementPeriod)
  );

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, AccountTransactionDto[]>();
    for (const transaction of transactions) {
      if (transaction.date.slice(0, 7) !== month) continue;
      const group = groups.get(transaction.date) ?? [];
      group.push(transaction);
      groups.set(transaction.date, group);
    }
    return Array.from(groups.entries());
  }, [transactions, month]);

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

      <Tabs defaultValue="report" className="space-y-6">
        {account.type === "credit" && (
          <TabsList>
            <TabsTrigger value="report">{labels.tabOverview}</TabsTrigger>
            <TabsTrigger value="settings">{labels.tabSettings}</TabsTrigger>
          </TabsList>
        )}

        <TabsContent value="report" className="space-y-6">
          <MonthPicker month={month} onMonthChange={setMonth} />

          <Card className="gap-3">
            <CardHeader>
              <CardTitle>{labels.spendingSummary}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="space-y-4">
              {monthlySpends.length === 0 && upcomingDues.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">
                  {labels.noSummary}
                </p>
              ) : (
                <>
                  {monthlySpends.map((spend, index) => (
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

          {account.type === "credit" && cashbackState.summary && (
            <CashbackMonthCard summary={cashbackState.summary} />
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
        </TabsContent>

        {account.type === "credit" && cashbackState.summary && (
          <TabsContent value="settings" className="space-y-6">
            <CashbackCategoriesCard
              accountId={account.id}
              categories={cashbackState.categories}
              categoriesVersion={cashbackState.categoriesVersion}
              onChanged={cashbackState.refreshCurrent}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
