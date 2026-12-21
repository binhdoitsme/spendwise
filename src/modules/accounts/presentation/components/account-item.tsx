import { Localizable } from "@/components/common/i18n";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { convertToCurrentUser } from "@/modules/users/presentation/components/display-user";
import Link from "next/link";
import { AccountBasicDto } from "../../application/dto/dtos.types";
import { accountLabels } from "../labels";
import { AccountCommand, AccountCommands } from "./account-commands";

type AccountCardProps = {
  account: AccountBasicDto;
  currentUserEmail?: string;
  commands?: AccountCommand[];
  titleHref?: string;
  onActiveChange?: (isActive: boolean) => void | Promise<void>;
  showOwner?: boolean;
  monthlySpending?: { amount: number; currency: string };
} & React.ComponentProps<"div"> &
  Localizable;

export function AccountCard({
  account,
  currentUserEmail,
  commands = [],
  titleHref,
  onActiveChange,
  showOwner = true,
  monthlySpending,
  language = "en",
  ...props
}: AccountCardProps) {
  const labels = accountLabels[language];

  const convertedUser = convertToCurrentUser(
    account.owner,
    currentUserEmail,
    labels.you
  );

  return (
    <Card {...props}>
      <CardHeader>
        <div className="flex flex-row justify-between items-start">
          <div className="space-y-2">
            <CardTitle>
              {titleHref ? (
                <Link href={titleHref} className="hover:underline">
                  {account.displayName}
                </Link>
              ) : (
                account.displayName
              )}
            </CardTitle>
            <p className="text-sm text-muted-foreground capitalize flex items-center gap-2">
              {account.type}
              <Badge
                variant={
                  account.status === "expired"
                    ? "destructive"
                    : account.status === "inactive"
                      ? "secondary"
                      : "default"
                }
              >
                {account.status === "expired"
                  ? labels.expired
                  : account.status === "inactive"
                    ? labels.inactive
                    : labels.active}
              </Badge>
            </p>
          </div>
          {commands.length > 0 && (
            <AccountCommands
              language={language}
              commands={commands}
              account={account}
            />
          )}
        </div>
      </CardHeader>
      {(showOwner || monthlySpending) && (
        <CardContent className="text-sm text-muted-foreground space-y-1">
          {showOwner && (
            <p>
              {labels.owner}: {convertedUser.firstName} {convertedUser.lastName}
            </p>
          )}
          {monthlySpending && (
            <p>
              {labels.spentThisMonth}:{" "}
              <span className="font-medium text-foreground">
                {new Intl.NumberFormat(language === "vi" ? "vi-VN" : "en-US", {
                  style: "currency",
                  currency: monthlySpending.currency,
                }).format(monthlySpending.amount)}
              </span>
            </p>
          )}
        </CardContent>
      )}
      {onActiveChange && (
        <CardFooter className="flex justify-end">
          <Switch
            aria-label={labels.active}
            checked={account.isActive}
            onCheckedChange={onActiveChange}
          />
        </CardFooter>
      )}
    </Card>
  );
}
