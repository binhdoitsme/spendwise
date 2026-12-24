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
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  CashbackCategoryDto,
  CashbackCategorySaveItemInput,
} from "@/modules/accounts/application/dto/dtos.types";
import { AccountApi } from "@/modules/accounts/presentation/api/account.api";
import { cn } from "@/lib/utils";
import { Plus, X } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { accountDetailLabels, AccountDetailLabels } from "../labels";

export interface CashbackCategoriesCardProps {
  accountId: string;
  categories: CashbackCategoryDto[];
  onChanged: () => void | Promise<void>;
}

interface DraftCategory {
  key: string;
  id?: string;
  name: string;
  rate: string;
  cap: string;
  capEnabled: boolean;
  isDefault: boolean;
}

function toDraft(categories: CashbackCategoryDto[]): DraftCategory[] {
  return categories.map((category) => ({
    key: category.id,
    id: category.id,
    name: category.name,
    rate: String(category.rateBps / 100),
    cap:
      category.capPerMonth !== undefined
        ? String(category.capPerMonth)
        : "",
    capEnabled: category.capPerMonth !== undefined,
    isDefault: category.isDefault,
  }));
}

function draftSignature(categories: DraftCategory[]): string {
  return JSON.stringify(
    categories.map((category) => ({
      id: category.id ?? null,
      name: category.name,
      rate: category.rate,
      cap: category.capEnabled ? category.cap : "",
      capEnabled: category.capEnabled,
      isDefault: category.isDefault,
    }))
  );
}

export function CashbackCategoriesCard({
  accountId,
  categories,
  onChanged,
}: CashbackCategoriesCardProps) {
  const { language } = useI18n();
  const labels = accountDetailLabels[language];
  const api = useMemo(() => new AccountApi(), []);
  const nextKey = useRef(0);
  // While the card stays mounted, background category/month refreshes must not
  // overwrite an in-progress draft. Leaving the Settings tab unmounts it, so
  // returning starts again from the latest categories prop.
  const [baselineOverride, setBaselineOverride] =
    useState<DraftCategory[] | null>(null);
  const [draftOverride, setDraftOverride] = useState<DraftCategory[] | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const baseline = useMemo(
    () => baselineOverride ?? toDraft(categories),
    [baselineOverride, categories]
  );
  const draft = draftOverride ?? baseline;
  const isDirty = draftSignature(draft) !== draftSignature(baseline);

  const updateDraft = (
    updater: (rows: DraftCategory[]) => DraftCategory[]
  ) => {
    setDraftOverride((rows) => updater(rows ?? baseline));
  };

  const updateRow = (key: string, patch: Partial<DraftCategory>) => {
    updateDraft((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  };

  const addCategory = () => {
    nextKey.current += 1;
    updateDraft((rows) => [
      ...rows,
      {
        key: `new-${nextKey.current}`,
        name: labels.newCategoryName,
        rate: "0",
        cap: "",
        capEnabled: false,
        isDefault: false,
      },
    ]);
  };

  const removeCategory = (key: string) => {
    updateDraft((rows) => rows.filter((row) => row.key !== key));
  };

  const rollbackChanges = () => {
    setDraftOverride(null);
  };

  const selectDefault = (key: string | null) => {
    updateDraft((rows) =>
      rows.map((row) => ({ ...row, isDefault: row.key === key }))
    );
  };

  const saveChanges = async () => {
    if (!isDirty || saving) return;
    const payload: CashbackCategorySaveItemInput[] = [];
    for (const row of draft) {
      const rate = Number(row.rate);
      if (row.rate.trim() === "" || !Number.isFinite(rate)) {
        toast.error(labels.categorySaveFailed);
        return;
      }
      let capPerMonth: number | null = null;
      if (row.capEnabled) {
        const cap = Number(row.cap);
        if (row.cap.trim() === "" || !Number.isFinite(cap)) {
          toast.error(labels.categorySaveFailed);
          return;
        }
        capPerMonth = cap;
      }
      payload.push({
        ...(row.id !== undefined ? { id: row.id } : {}),
        name: row.name,
        rateBps: Math.round(rate * 100),
        capPerMonth,
        isDefault: row.isDefault,
      });
    }
    setSaving(true);
    try {
      const saved = await api.saveCashbackCategories(accountId, payload);
      const savedDraft = toDraft(saved);
      setBaselineOverride(savedDraft);
      setDraftOverride(null);
      toast.success(labels.categorySaved);
      await onChanged();
    } catch {
      toast.error(labels.categorySaveFailed);
    } finally {
      setSaving(false);
    }
  };

  const defaultCategory = draft.find((row) => row.isDefault);

  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>{labels.cashbackCategories}</CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={addCategory}
          disabled={saving}
        >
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
          {draft.map((category) => (
            <CategoryRow
              key={category.key}
              category={category}
              labels={labels}
              onChange={(patch) => updateRow(category.key, patch)}
              onSelectDefault={() => {
                if (!category.isDefault) selectDefault(category.key);
              }}
              onRemove={() => removeCategory(category.key)}
              disabled={saving}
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
              disabled={saving}
              onChange={() => {
                if (defaultCategory) selectDefault(null);
              }}
            />
            {labels.noDefault}
          </label>
          <span className="text-xs text-muted-foreground">
            {labels.noDefaultHint}
          </span>
        </div>

        <Separator />
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={rollbackChanges}
            disabled={!isDirty || saving}
          >
            {labels.rollbackChanges}
          </Button>
          <Button
            onClick={() => void saveChanges()}
            disabled={!isDirty || saving}
          >
            {labels.saveChanges}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface CategoryRowProps {
  category: DraftCategory;
  labels: AccountDetailLabels;
  onChange: (patch: Partial<DraftCategory>) => void;
  onSelectDefault: () => void;
  onRemove: () => void;
  disabled: boolean;
}

function CategoryRow({
  category,
  labels,
  onChange,
  onSelectDefault,
  onRemove,
  disabled,
}: CategoryRowProps) {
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
          disabled={disabled}
          onChange={onSelectDefault}
        />
        <span className="md:sr-only">{labels.defaultColumn}</span>
      </label>

      <Input
        value={category.name}
        disabled={disabled}
        onChange={(event) => onChange({ name: event.target.value })}
        onKeyDown={onEnterBlur}
        aria-label={labels.nameColumn}
      />

      <div className="flex items-center gap-1">
        <Input
          type="number"
          min={0}
          step={0.1}
          value={category.rate}
          disabled={disabled}
          onChange={(event) => onChange({ rate: event.target.value })}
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
          value={category.cap}
          disabled={disabled || !category.capEnabled}
          onChange={(event) => onChange({ cap: event.target.value })}
          onKeyDown={onEnterBlur}
          className="w-32 tabular-nums"
          aria-label={labels.capColumn}
          placeholder={labels.noCap}
        />
        <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Checkbox
            id={`no-cap-${category.key}`}
            checked={!category.capEnabled}
            disabled={disabled}
            onCheckedChange={(checked) => {
              if (checked === true) {
                onChange({ capEnabled: false });
              } else {
                onChange({
                  capEnabled: true,
                  cap: category.cap || "0",
                });
              }
            }}
          />
          <label
            htmlFor={`no-cap-${category.key}`}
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
        disabled={disabled}
        onClick={onRemove}
      >
        <X />
      </Button>
    </div>
  );
}
