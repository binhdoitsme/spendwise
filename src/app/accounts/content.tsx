"use client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  AccountBasicDto,
  AccountDetailedDto,
} from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { AccountFormValues } from "@/modules/accounts/presentation/components/account-form";
import { AccountCard } from "@/modules/accounts/presentation/components/account-item";
import { AccountDialogContent, AccountDialogType } from "./dialogs";
import { accountPageLabels } from "./labels";

import { useI18n } from "@/components/common/i18n";
import {
  deleteAccount,
  editAccount,
  viewAccount,
} from "@/modules/accounts/presentation/components/account-commands";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { AxiosError } from "axios";
import { ChevronDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useLoader } from "../loader.context";

export function MyAccountPageContent({
  accounts,
}: {
  accounts: AccountBasicDto[];
}) {
  const [dialog, setDialog] = useState<AccountDialogType>({ type: null });
  const [open, setOpen] = useState(false);
  // Cards hidden optimistically after a successful delete, until the
  // server refresh delivers new props.
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const api = useMemo(() => new AccountApi(), []);
  const router = useRouter();
  const { loadingStart, loadingEnd } = useLoader();
  const { language } = useI18n();
  const labels = accountPageLabels[language];

  // New server props supersede the optimistic removals.
  const [lastAccounts, setLastAccounts] = useState(accounts);
  if (accounts !== lastAccounts) {
    setLastAccounts(accounts);
    setRemovedIds([]);
  }

  const visibleAccounts = accounts.filter(
    ({ id }) => !removedIds.includes(id)
  );
  const activeAccounts = visibleAccounts.filter(
    ({ status }) => status === "active"
  );
  const inactiveAccounts = visibleAccounts.filter(
    ({ status }) => status !== "active"
  );

  const renderAccountCard = (account: AccountBasicDto) => (
    <AccountCard
      language={language}
      key={account.id}
      className="flex flex-row justify-between"
      account={account}
      titleHref={`/accounts/${account.id}`}
      commands={[
        viewAccount(language)(showViewAccountDialog),
        editAccount(language)(showEditAccountDialog),
        deleteAccount(language)(showConfirmDeleteAccountDialog),
      ]}
      layout="row"
    />
  );

  const handleDelete = (account: AccountBasicDto) => async () => {
    try {
      await api.deleteAccount(account.id);
      setDialog({ type: null });
      setOpen(false);
      // Hide the card right away; router.refresh replaces the list shortly.
      setRemovedIds((ids) => [...ids, account.id]);
      router.refresh();
    } catch (err) {
      console.error(err);
      // 409 = the account is still linked to a journal or has transactions.
      if (err instanceof AxiosError && err.response?.status === 409) {
        toast.error(labels.accountInUse);
        return;
      }
      toast.error(labels.failedToDelete);
    }
  };

  const handleCreateAccount = async (values: AccountFormValues) => {
    loadingStart();
    try {
      await api.createAccount(values);
      setDialog({ type: null });
      setOpen(false);
      router.refresh();
    } catch (err) {
      console.error(err);
      const errMessage =
        err instanceof AxiosError
          ? err.response!.data.data.message
          : (err as Error).message;
      toast.error(`${labels.failedToCreate} ${errMessage}`);
    } finally {
      loadingEnd();
    }
  };

  const handleEditAccount = (account: AccountDetailedDto) => {
    return async (values: AccountFormValues) => {
      loadingStart();
      try {
        await api.editAccount(account.id, values);
        setDialog({ type: null });
        setOpen(false);
        router.refresh();
      } catch (err) {
        console.error(err);
        toast.error(`${labels.failedToCreate} ${(err as Error).message}`);
      } finally {
        loadingEnd();
      }
    };
  };

  // Dialog open helpers
  const showNewAccountDialog = () => {
    setDialog({ type: "new" });
    setOpen(true);
  };
  const showViewAccountDialog = async (account: AccountBasicDto) => {
    const detailedAccount = await api.getAccount(account.id);
    setDialog({ type: "view", account: detailedAccount });
    setOpen(true);
  };
  const showEditAccountDialog = async (account: AccountBasicDto) => {
    const detailedAccount = await api.getAccount(account.id);
    setDialog({ type: "edit", account: detailedAccount });
    setOpen(true);
  };
  const showConfirmDeleteAccountDialog = (account: AccountBasicDto) => {
    setDialog({ type: "delete", account });
    setOpen(true);
  };

  const handleDialogClose = () => {
    setOpen(false);
    // Delay clearing dialog content to avoid abrupt content change
    setTimeout(() => setDialog({ type: null }), 200);
  };

  return (
    <div className="w-full p-6 grid lg:grid-cols-3 grid-cols-2 gap-2">
      <div className="col-span-2 lg:col-span-3 mb-4 flex flex-col gap-4 items-start">
        <h1 className="text-2xl font-bold">{labels.myAccounts}</h1>
        <Button onClick={showNewAccountDialog}>
          <Plus /> {labels.newAccount}
        </Button>
      </div>
      {activeAccounts.map(renderAccountCard)}
      {inactiveAccounts.length > 0 && (
        <Collapsible className="col-span-2 lg:col-span-3 mt-4">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="gap-2">
              <ChevronDown /> {labels.inactiveAccounts} ({inactiveAccounts.length})
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="grid lg:grid-cols-3 grid-cols-2 gap-2 mt-2">
              {inactiveAccounts.map(renderAccountCard)}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
      <Dialog
        open={open}
        onOpenChange={(v) => (v ? setOpen(true) : handleDialogClose())}
      >
        <DialogContent>
          <AccountDialogContent
            dialogType={dialog.type}
            account={"account" in dialog ? dialog.account : undefined}
            onCreate={handleCreateAccount}
            onEdit={
              dialog.type === "edit" && "account" in dialog
                ? handleEditAccount(dialog.account)
                : undefined
            }
            onDelete={
              "account" in dialog ? handleDelete(dialog.account) : undefined
            }
            onClose={handleDialogClose}
            language={language}
            labels={labels}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
