import { Localizable } from "@/components/common/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/ui/spinner";
import { JournalBasicDto } from "@/modules/journals/application/dto/dtos.types";
import { cn } from "@/lib/utils";
import { journalLabels } from "./labels";

type JournalItemProps = {
  journal: JournalBasicDto;
  currentUserEmail?: string;
  isNavigating?: boolean;
  onClick?: () => void | Promise<void>;
} & Localizable;

export function JournalItem({
  journal,
  currentUserEmail,
  language,
  isNavigating = false,
  onClick,
}: JournalItemProps) {
  const isCurrentUserOwner = journal.ownerEmail === currentUserEmail;
  const labels = journalLabels[language];

  return (
    <Card
      aria-busy={isNavigating || undefined}
      className={cn(
        "transition-all duration-300 hover:bg-secondary cursor-pointer",
        isNavigating && "pointer-events-none opacity-75"
      )}
      onClick={isNavigating ? undefined : onClick}
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span>{journal.title}</span>
          {isNavigating && <LoadingSpinner className="size-4" />}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p>
          {labels.owner}: {isCurrentUserOwner ? labels.you : journal.ownerEmail}
        </p>
        <p>
          {labels.createdAt}: {journal.createdAt}
        </p>
      </CardContent>
    </Card>
  );
}
