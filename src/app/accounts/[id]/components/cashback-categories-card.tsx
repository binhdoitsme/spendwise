"use client";

import { useI18n } from "@/components/common/i18n";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  CashbackCategoryDto,
  CashbackCategoryEditInput,
} from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { cn } from "@/lib/utils";
import { Plus, X } from "lucide-react";
import { useMemo, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { accountDetailLabels, AccountDetailLabels } from "../labels";

export interface CashbackCategoriesCardProps {
  accountId: string;
  categories: CashbackCategoryDto[];
  // Changes on every refetch so the rows remount with the stored values.
  categoriesVersion?: number;
  onChanged: () => void | Promise<void>;
}

export function CashbackCategoriesCard({
  accountId,
  categories,
  categoriesVersion = 0,
  onChanged,
}: CashbackCategoriesCardProps) {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];
  const api = useMemo(() => new AccountApi(), []);
  const [pendingRemove, setPendingRemove] =
    useState<CashbackCategoryDto | null>(null);
  const [removing, setRemoving] = useState(false);

  const commit = async (
    categoryId: string,
    input: CashbackCategoryEditInput
  ) => {
    try {
      await api.editCashbackCategory(accountId, categoryId, input);
      toast.success(labels.categorySaved);
    } catch {
      toast.error(labels.categorySaveFailed);
    }
    await onChanged();
  };

  const addCategory = async () => {
    try {
      await api.createCashbackCategory(accountId, {
        name: labels.newCategoryName,
        rateBps: 0,
      });
      toast.success(labels.categorySaved);
    } catch {
      toast.error(labels.categorySaveFailed);
    }
    await onChanged();
  };

  const removeCategory = async () => {
    if (!pendingRemove) return;
    setRemoving(true);
    try {
      await api.deleteCashbackCategory(accountId, pendingRemove.id);
      toast.success(labels.categoryRemoved);
    } catch {
      toast.error(labels.categorySaveFailed);
    } finally {
      setRemoving(false);
      setPendingRemove(null);
      await onChanged();
    }
  };

  const defaultCategory = categories.find((category) => category.isDefault);

  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>{labels.cashbackCategories}</CardTitle>
        <Button variant="outline" size="sm" onClick={addCategory}>
          <Plus />
          {labels.addCategory}
        </Button>
      </CardHeader>
      <Separator />
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {labels.categoriesDescription}
        </p>

        <div>
          <div className="hidden grid-cols-[4.75rem_minmax(0,1fr)_5.25rem_minmax(11.5rem,1.1fr)_2.25rem] items-center gap-2.5 px-1.5 pb-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase md:grid">
            <span>{labels.defaultColumn}</span>
            <span>{labels.nameColumn}</span>
            <span>{labels.rateColumn}</span>
            <span>{labels.capColumn}</span>
            <span />
          </div>
          {categories.map((category) => (
            <CategoryRow
              key={`${category.id}-${categoriesVersion}`}
              category={category}
              labels={labels}
              onCommit={commit}
              onRemove={() => setPendingRemove(category)}
            />
          ))}
        </div>

        <Separator />
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <input
              type="radio"
              name="card-default"
              className="size-4 accent-emerald-600"
              checked={!defaultCategory}
              onChange={() => {
                if (defaultCategory) {
                  void commit(defaultCategory.id, { isDefault: false });
                }
              }}
            />
            {labels.noDefault}
          </label>
          <span className="text-xs text-muted-foreground">
            {labels.noDefaultHint}
          </span>
        </div>
      </CardContent>

      <Dialog
        open={pendingRemove !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRemove(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.removeConfirmTitle}</DialogTitle>
            <DialogDescription>
              {labels.removeConfirmDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPendingRemove(null)}
              disabled={removing}
            >
              {labels.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={removeCategory}
              disabled={removing}
            >
              {labels.confirmRemove}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

interface CategoryRowProps {
  category: CashbackCategoryDto;
  labels: AccountDetailLabels;
  onCommit: (
    categoryId: string,
    input: CashbackCategoryEditInput
  ) => Promise<void>;
  onRemove: () => void;
}

function CategoryRow({
  category,
  labels,
  onCommit,
  onRemove,
}: CategoryRowProps) {
  const [name, setName] = useState(category.name);
  const [rate, setRate] = useState(String(category.rateBps / 100));
  const [cap, setCap] = useState(
    category.capPerMonth !== undefined ? String(category.capPerMonth) : ""
  );

  const commitName = () => {
    const next = name.trim();
    if (next !== category.name) {
      void onCommit(category.id, { name: next });
    }
  };

  const commitRate = () => {
    const percent = Number(rate);
    if (Number.isNaN(percent)) {
      setRate(String(category.rateBps / 100));
      return;
    }
    const rateBps = Math.round(percent * 100);
    if (rateBps !== category.rateBps) {
      void onCommit(category.id, { rateBps });
    }
  };

  const commitCap = () => {
    if (category.capPerMonth === undefined) return;
    const next = Number(cap);
    if (Number.isNaN(next)) {
      setCap(String(category.capPerMonth));
      return;
    }
    if (next !== category.capPerMonth) {
      void onCommit(category.id, { capPerMonth: next });
    }
  };

  const onEnterBlur = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    }
  };

  return (
    <div
      className={cn(
        "grid items-center gap-2.5 rounded-lg px-1.5 py-2 md:grid-cols-[4.75rem_minmax(0,1fr)_5.25rem_minmax(11.5rem,1.1fr)_2.25rem]",
        category.isDefault && "bg-emerald-50/60"
      )}
    >
      <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <input
          type="radio"
          name="card-default"
          className="size-4 accent-emerald-600"
          checked={category.isDefault}
          onChange={() => {
            if (!category.isDefault) {
              void onCommit(category.id, { isDefault: true });
            }
          }}
        />
        <span className="md:sr-only">{labels.defaultColumn}</span>
      </label>

      <Input
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={commitName}
        onKeyDown={onEnterBlur}
        aria-label={labels.nameColumn}
      />

      <div className="flex items-center gap-1">
        <Input
          type="number"
          min={0}
          step={0.1}
          value={rate}
          onChange={(event) => setRate(event.target.value)}
          onBlur={commitRate}
          onKeyDown={onEnterBlur}
          className="w-20 tabular-nums"
          aria-label={labels.rateColumn}
        />
        <span className="text-sm text-muted-foreground">%</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="number"
          min={0}
          value={cap}
          disabled={category.capPerMonth === undefined}
          onChange={(event) => setCap(event.target.value)}
          onBlur={commitCap}
          onKeyDown={onEnterBlur}
          className="w-32 tabular-nums"
          aria-label={labels.capColumn}
          placeholder={labels.noCap}
        />
        <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Checkbox
            id={`no-cap-${category.id}`}
            checked={category.capPerMonth === undefined}
            onCheckedChange={(checked) => {
              void onCommit(category.id, {
                capPerMonth: checked === true ? null : 0,
              });
            }}
          />
          <label
            htmlFor={`no-cap-${category.id}`}
            className="cursor-pointer whitespace-nowrap"
          >
            {labels.noCap}
          </label>
        </div>
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="size-8 justify-self-end"
        aria-label={labels.removeCategory}
        onClick={onRemove}
      >
        <X />
      </Button>
    </div>
  );
}
