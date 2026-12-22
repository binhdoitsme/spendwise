import { withLoading } from "@/app/loader.context";
import { Localizable } from "@/components/common/i18n";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/ui/multi-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LoadingSpinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  JournalCashbackCategoryDto,
  JournalUserBasicDto,
  TagDto,
  TransactionDetailedDto,
} from "@/modules/journals/application/dto/dtos.types";
import { SpendingCategoryDto } from "@/modules/shared/application/dto/dtos.types";
import { roundHalfUpToCurrency } from "@/modules/shared/domain/money";
import { ISOCurrency } from "@/modules/shared/presentation/currencies";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { transactionFormSchema, TransactionFormSchema } from "../forms";
import { Colorized } from "../tag/tag-colors";
import { Tags } from "../tag/tag-item";
import { transactionLabels } from "./labels";

export interface AccountSelectProps {
  accountId: string;
  name: string;
  status: "active" | "inactive" | "expired";
  type?: string;
  cashbackCategories?: JournalCashbackCategoryDto[];
}

export interface TransactionFormProps extends Localizable {
  transaction?: Omit<TransactionDetailedDto, "id"> &
    Partial<Pick<TransactionDetailedDto, "id">>;
  isReadonly?: boolean;
  accounts: Record<string, AccountSelectProps[]>;
  collaborators: JournalUserBasicDto[];
  tags: (TagDto & Colorized)[];
  categories?: SpendingCategoryDto[];
  currency?: string;
  onSubmit: (data: TransactionFormSchema) => void | Promise<void>;
  onUnknownTag?: (tag: string) => Promise<void>;
  onNoAccount?: () => void | Promise<void>;
  currentUserId?: string;
}

export function TransactionForm({
  transaction,
  accounts,
  collaborators,
  tags,
  categories = [],
  currency = "VND",
  language,
  isReadonly = false,
  onSubmit,
  onNoAccount,
  onUnknownTag,
  currentUserId,
}: TransactionFormProps) {
  const isDevMode = process.env.NODE_ENV !== "production";
  const labels = transactionLabels[language];
  const [isLoading, setLoading] = useState(false);
  const loadingStart = useCallback(() => setLoading(true), [setLoading]);
  const loadingEnd = useCallback(() => setLoading(false), [setLoading]);

  const form = useForm<TransactionFormSchema>({
    resolver: zodResolver(transactionFormSchema),
    disabled: isLoading || isReadonly,
    defaultValues: transaction
      ? {
          id: transaction.id,
          title: transaction.title,
          amount: transaction.amount,
          date: new Date(transaction.date),
          paidBy: transaction.paidBy,
          account: transaction.accountId,
          tags: transaction.tags,
          type: transaction.type as "INCOME" | "EXPENSE",
          notes: transaction.notes,
          categoryId: transaction.categoryId,
          cashbackCategoryId: transaction.cashbackCategoryId,
        }
      : {
          title: "",
          amount: undefined,
          date: new Date(),
          account: "",
          tags: [],
          type: "EXPENSE",
          // Prefill the payer with the signed-in user; the picker still
          // lets them choose a collaborator.
          paidBy: currentUserId ?? "",
          notes: "",
          cashbackCategoryId: undefined,
        },
  });
  const paidByUser = useWatch({ control: form.control, name: "paidBy" });
  const account = useWatch({ control: form.control, name: "account" });
  const watchedCategoryId = useWatch({
    control: form.control,
    name: "categoryId",
  });
  const watchedType = useWatch({ control: form.control, name: "type" });
  const watchedAmount = useWatch({ control: form.control, name: "amount" });
  const watchedCashbackCategoryId = useWatch({
    control: form.control,
    name: "cashbackCategoryId",
  });

  const selectedAccount = (accounts[paidByUser] ?? []).find(
    ({ accountId }) => accountId === account
  );
  const isCredit = selectedAccount?.type === "credit";
  const cashbackCategories = useMemo(
    () => selectedAccount?.cashbackCategories ?? [],
    [selectedAccount]
  );
  const defaultCashbackCategory = cashbackCategories.find(
    ({ isDefault }) => isDefault
  );
  const [fromDefault, setFromDefault] = useState(
    !transaction?.cashbackCategoryId
  );
  const previousAccountId = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (
      !(accounts[paidByUser] ?? [])
        .map(({ accountId }) => accountId)
        .includes(account)
    ) {
      form.resetField("account", { defaultValue: "" });
    }
  }, [form, paidByUser, accounts, account]);

  useEffect(() => {
    const accountId = selectedAccount?.accountId;
    const accountChanged =
      previousAccountId.current !== undefined &&
      previousAccountId.current !== accountId;
    previousAccountId.current = accountId;

    if (!isCredit || watchedType !== "EXPENSE") return;

    const current = form.getValues("cashbackCategoryId");
    const isValid =
      !!current && cashbackCategories.some(({ id }) => id === current);

    if (accountChanged || !isValid) {
      const next = defaultCashbackCategory?.id;
      if (current !== next) {
        form.setValue("cashbackCategoryId", next);
      }
      setFromDefault(true);
    }
  }, [
    form,
    isCredit,
    watchedType,
    selectedAccount,
    cashbackCategories,
    defaultCashbackCategory,
  ]);

  const showCashbackField = isCredit && watchedType === "EXPENSE";
  const selectedCashbackCategory = cashbackCategories.find(
    ({ id }) => id === watchedCashbackCategoryId
  );
  const estimateCashbackCategory =
    selectedCashbackCategory ?? defaultCashbackCategory;
  const usingDefaultCashback = !selectedCashbackCategory;
  const cashbackEstimate =
    estimateCashbackCategory && (watchedAmount ?? 0) > 0
      ? roundHalfUpToCurrency(
          ((watchedAmount ?? 0) * estimateCashbackCategory.rateBps) / 10000,
          currency as ISOCurrency
        )
      : undefined;
  const cashbackFormatter = new Intl.NumberFormat(
    language === "vi" ? "vi-VN" : "en-US",
    { style: "currency", currency }
  );

  const tagOptions = tags.map(({ id, name }) => ({ label: name, value: id }));

  const doAutofill = useCallback(() => {
    form.setValue("title", "Sample Transaction");
    form.setValue("amount", 100000);
    form.setValue("date", new Date());
    form.setValue("paidBy", collaborators[0].id);
    form.setValue("account", accounts[collaborators[0].id][0].accountId);
    form.setValue("tags", ["food", "transport"]);
    form.setValue("notes", "This is a sample note for testing.");
  }, [form, collaborators, accounts]);

  return (
    <Form {...form}>
      {isDevMode && !isReadonly && (
        <div>
          <Button variant="outline" size="sm" onClick={() => doAutofill()}>
            Auto-fill
          </Button>
        </div>
      )}
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit(
          withLoading<[TransactionFormSchema], void>({
            loadingStart,
            loadingEnd,
          })((data) =>
            onSubmit({
              ...data,
              cashbackCategoryId:
                isCredit && data.type === "EXPENSE"
                  ? data.cashbackCategoryId
                  : undefined,
            })
          )
        )}
      >
        <div className="max-h-[calc(100vh-300px)] overflow-y-scroll flex flex-col gap-2 p-1">
          <FormField
            name="type"
            control={form.control}
            render={({ field }) => (
              <FormItem className="space-y-1">
                <FormLabel>{labels.type}</FormLabel>
                <FormControl className="mb-2">
                  <RadioGroup
                    {...field}
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    className="flex flex-row items-center"
                    orientation="horizontal"
                  >
                    {[
                      { label: labels.expense, value: "EXPENSE" },
                      { label: labels.income, value: "INCOME" },
                    ].map(({ label, value }) => (
                      <FormItem
                        key={value}
                        className="flex flex-row items-center space-x-1 space-y-0"
                      >
                        <FormControl>
                          <RadioGroupItem value={value} />
                        </FormControl>
                        <FormLabel className="font-normal">{label}</FormLabel>
                      </FormItem>
                    ))}
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="title"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{labels.title}</FormLabel>
                <FormControl>
                  <Input {...field} placeholder={labels.titlePlaceholder} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="amount"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{labels.amount}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="number"
                    value={field.value}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                    disabled={field.disabled}
                    placeholder="e.g. 120000"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="date"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{labels.date}</FormLabel>
                <FormControl>
                  <DateInput {...field} placeholder="Date" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="categoryId"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{labels.category}</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2">
                    <Select
                      {...field}
                      value={field.value ?? ""}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={labels.categoryPlaceholder}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {/** TODO: get list of spending categories */}
                        {categories?.map(({ id, name }) => (
                          <SelectItem key={id} value={id}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {watchedCategoryId && !isReadonly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={labels.clearCategory}
                        disabled={field.disabled}
                        onClick={() => field.onChange(undefined)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="paidBy"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{labels.paidBy}</FormLabel>
                <FormControl>
                  <Select
                    {...field}
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={labels.paidByPlaceholder} />
                    </SelectTrigger>
                    <SelectContent>
                      {collaborators.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.firstName} {user.lastName} ({user.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="account"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{labels.account}</FormLabel>
                <FormControl>
                  <Select
                    disabled={field.disabled || !paidByUser}
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={labels.accountPlaceholder} />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(accounts).length === 0 && (
                        <Button
                          className="w-full flex justify-start"
                          variant="ghost"
                          onClick={onNoAccount}
                        >
                          <Plus />
                          {labels.linkAccountOnNoAccount}
                        </Button>
                      )}
                      {paidByUser &&
                        accounts[paidByUser ?? transaction?.paidBy]
                          ?.filter(
                            ({ accountId, status }) =>
                              status === "active" ||
                              transaction?.accountId === accountId
                          )
                          .map(({ accountId, name, status }) => (
                            <SelectItem key={accountId} value={accountId}>
                              {name}{" "}
                              {status !== "active" &&
                                (status === "expired"
                                  ? labels.expiredAccountSuffix
                                  : labels.inactiveAccountSuffix)}
                            </SelectItem>
                          ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {showCashbackField && (
            <FormField
              name="cashbackCategoryId"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{labels.cashbackCategory}</FormLabel>
                  <FormControl>
                    <Select
                      disabled={field.disabled}
                      value={
                        field.value &&
                        cashbackCategories.some(({ id }) => id === field.value)
                          ? field.value
                          : "none"
                      }
                      onValueChange={(value) => {
                        field.onChange(
                          value === "none" ? undefined : value
                        );
                        setFromDefault(false);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={labels.cashbackCategoryPlaceholder}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          {labels.cashbackNoneOption}
                        </SelectItem>
                        {cashbackCategories.map(({ id, name, rateBps }) => (
                          <SelectItem key={id} value={id}>
                            {name} · {rateBps / 100}%
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    {labels.cashbackCategoryHint}
                  </p>
                  {estimateCashbackCategory ? (
                    cashbackEstimate !== undefined && (
                      <p className="text-sm font-medium">
                        ≈ +{cashbackFormatter.format(cashbackEstimate)}{" "}
                        {labels.cashbackEstimateWord} ·{" "}
                        {estimateCashbackCategory.name}{" "}
                        {estimateCashbackCategory.rateBps / 100}%
                        {(usingDefaultCashback || fromDefault) &&
                          ` ${labels.cashbackCardDefault}`}
                      </p>
                    )
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {labels.cashbackNoDefaultHint}
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          {isReadonly ? (
            <FormItem>
              <FormLabel>{labels.tags}</FormLabel>
              <div className="pt-1 pb-4">
                <Tags
                  tags={transaction!.tags.map(
                    (tagId) => tags.find(({ id }) => id === tagId)!
                  )}
                />
              </div>
            </FormItem>
          ) : (
            <FormField
              name="tags"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{labels.tags}</FormLabel>
                  <FormControl>
                    <MultiSelect
                      {...field}
                      defaultValue={field.value}
                      placeholder={labels.tagsPlaceholder}
                      onValueChange={field.onChange}
                      options={tagOptions}
                      error={!!form.formState.errors.tags}
                      errorMessage={form.formState.errors.tags?.message?.toString()}
                      maxCount={3}
                      onAddOption={(option) => onUnknownTag?.(option.label)}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          )}
          <FormField
            name="notes"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{labels.notes}</FormLabel>
                <FormControl>
                  <Textarea {...field} placeholder={labels.notesPlaceholder} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {!isReadonly && (
          <div className="flex justify-end">
            <Button type="submit" disabled={isLoading}>
              {isLoading && <LoadingSpinner />}
              {labels.saveTransaction}
            </Button>
          </div>
        )}
      </form>
    </Form>
  );
}
