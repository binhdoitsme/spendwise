import { Localizable } from "@/components/common/i18n";
import { Badge } from "@/components/ui/badge";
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
  layout?: "card" | "row";
  titleHref?: string;
} & React.ComponentProps<"div"> &
  Localizable;

export function AccountCard({
  account,
  currentUserEmail,
  commands = [],
  layout = "card",
  titleHref,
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
              {account.status !== "active" && (
                <Badge
                  variant={
                    account.status === "expired" ? "destructive" : "secondary"
                  }
                >
                  {account.status === "expired"
                    ? labels.expired
                    : labels.inactive}
                </Badge>
              )}
            </p>
          </div>
          {layout === "card" && commands.length > 0 && (
            <AccountCommands
              language={language}
              commands={commands}
              account={account}
            />
          )}
        </div>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {labels.owner}: {""}
        {convertedUser.firstName} {convertedUser.lastName}
      </CardContent>
      {layout === "row" && commands.length > 0 && (
        <CardFooter className="flex items-start">
          <AccountCommands
            language={language}
            commands={commands}
            account={account}
          />
        </CardFooter>
      )}
    </Card>
  );
}
