import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAuthContext } from "@/modules/auth/presentation/components/auth-context";
import {
  JournalDetailedDto,
  JournalUserBasicDto,
} from "@/modules/journals/application/dto/dtos.types";
import { JournalApi } from "@/modules/journals/presentation/api/journal.api";
import { Trash, UserPlus2 } from "lucide-react";
import { useState } from "react";
import { AccessDialogContent, AccessDialogType } from "./access-dialogs";
import { useI18n } from "@/components/common/i18n";
import { journalDetailsPageLabels } from "./labels";

export interface AccessTabProps {
  journal: JournalDetailedDto;
  api: JournalApi;
  handleRefreshJournal: () => void | Promise<void>;
}

export function AccessTab({
  journal,
  handleRefreshJournal,
  api,
}: AccessTabProps) {
  const authContext = useAuthContext();
  const { language } = useI18n();
  const labels = journalDetailsPageLabels[language];
  const [dialogType, setDialogType] = useState<AccessDialogType | null>(null);
  const [open, setOpen] = useState(false);
  const [selectedSharedUser, setSelectedSharedUser] =
    useState<JournalUserBasicDto>();

  // Dialog state is driven from event handlers, not effects: opening sets
  // the type, closing schedules a reset after the close animation.
  const openDialog = (type: AccessDialogType) => {
    setDialogType(type);
    setOpen(true);
  };

  const selectSharedUser = (user: JournalUserBasicDto) => {
    setSelectedSharedUser(user);
    openDialog("removeAccess");
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setTimeout(() => {
        setDialogType(null);
        setSelectedSharedUser(undefined);
      }, 100);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">{labels.usersWithAccess}</h2>
        <Button variant="secondary" onClick={() => openDialog("invite")}>
          <UserPlus2 />
          {labels.invite}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <AccessDialogContent
            api={api}
            handleRefreshJournal={handleRefreshJournal}
            journal={journal}
            setOpen={setOpen}
            user={selectedSharedUser}
            dialogType={dialogType}
          />
        </DialogContent>
      </Dialog>
      <div className="mb-4 overflow-scroll h-48">
        <ul className="mt-2 space-yl-2">
          {journal.collaborators.map((user, index) => (
            <li key={index} className="flex justify-between text-sm py-1">
              <span>
                {user.user.firstName} {user.user.lastName} ({user.user.email})
              </span>
              <div className="flex gap-3 items-center">
                <span className="text-gray-500">{user.permission}</span>
                <Button
                  variant="ghost"
                  disabled={
                    user.permission === "owner" ||
                    user.user.email === authContext.user?.email
                  }
                  onClick={() => selectSharedUser(user.user)}
                >
                  <Trash className="w-5 text-destructive cursor-pointer" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
