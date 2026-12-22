import { roundHalfUpToCurrency } from "@/modules/shared/domain/money";
import { ISOCurrency } from "@/modules/shared/presentation/currencies";

export interface CashbackCategoryRule {
  id: string;
  name: string;
  rateBps: number;
  capPerMonth?: number;
}

export interface CashbackTransactionInput {
  id: string;
  title: string;
  date: string;
  amount: number;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  cashbackCategoryId?: string;
}

export interface CashbackMatchedRow {
  txId: string;
  categoryId: string;
  rateBps: number;
  cashbackAmount: number;
  fromDefault: boolean;
  capped: boolean;
}

export interface CashbackCategoryTotal {
  categoryId: string;
  earned: number;
  capped: boolean;
}

export interface CashbackMonthResult {
  spent: number;
  cashback: number;
  effective: number;
  rows: CashbackMatchedRow[];
  perCategory: CashbackCategoryTotal[];
}

const BASIS_POINTS = 10000;

const byDateThenId = (
  a: CashbackTransactionInput,
  b: CashbackTransactionInput
): number => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);

export function computeCashbackMonth(input: {
  transactions: CashbackTransactionInput[];
  categories: CashbackCategoryRule[];
  defaultCategoryId?: string;
  currency: ISOCurrency;
}): CashbackMonthResult {
  const { transactions, categories, defaultCategoryId, currency } = input;

  const byId = new Map(categories.map((category) => [category.id, category]));
  const capLeft = new Map(
    categories.map((category) => [
      category.id,
      category.capPerMonth ?? Infinity,
    ])
  );
  const perCategory: CashbackCategoryTotal[] = categories.map((category) => ({
    categoryId: category.id,
    earned: 0,
    capped: false,
  }));

  const rows: CashbackMatchedRow[] = [];
  let spent = 0;
  let cashback = 0;

  for (const transaction of transactions.slice().sort(byDateThenId)) {
    if (transaction.type !== "EXPENSE") continue;

    spent += transaction.amount;

    const assigned = transaction.cashbackCategoryId
      ? byId.get(transaction.cashbackCategoryId)
      : undefined;
    const fallback = defaultCategoryId
      ? byId.get(defaultCategoryId)
      : undefined;
    const category = assigned ?? fallback;
    if (!category) continue;

    const raw = roundHalfUpToCurrency(
      (transaction.amount * category.rateBps) / BASIS_POINTS,
      currency
    );
    const capRemaining = capLeft.get(category.id) ?? Infinity;
    const pay = roundHalfUpToCurrency(
      Math.max(0, Math.min(raw, capRemaining)),
      currency
    );
    const truncated = pay < raw;

    capLeft.set(category.id, Math.max(0, capRemaining - pay));

    const total = perCategory.find(
      (entry) => entry.categoryId === category.id
    )!;
    if (truncated) total.capped = true;
    total.earned += pay;
    cashback += pay;

    rows.push({
      txId: transaction.id,
      categoryId: category.id,
      rateBps: category.rateBps,
      cashbackAmount: pay,
      fromDefault: !assigned,
      capped: truncated,
    });
  }

  const roundedCashback = roundHalfUpToCurrency(cashback, currency);

  return {
    spent,
    cashback: roundedCashback,
    effective: roundHalfUpToCurrency(spent - roundedCashback, currency),
    rows,
    perCategory: perCategory.map((entry) => ({
      ...entry,
      earned: roundHalfUpToCurrency(entry.earned, currency),
    })),
  };
}
