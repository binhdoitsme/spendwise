import {
  AccountId,
  CashbackCategoryId,
} from "@/modules/shared/domain/identifiers";
import { ExcludeMethods } from "@/types";
import { DateTime } from "luxon";
import { accountErrors } from "./errors";

export interface CashbackCategoryCreate {
  accountId: AccountId;
  name: string;
  rateBps: number;
  capPerMonth?: number;
  isDefault?: boolean;
  position?: number;
}

export class CashbackCategory {
  readonly id: CashbackCategoryId;
  readonly accountId: AccountId;
  readonly createdAt: DateTime;
  name: string;
  rateBps: number;
  capPerMonth?: number;
  isDefault: boolean;
  position: number;
  private _updatedAt: DateTime;

  private constructor(
    id: CashbackCategoryId,
    accountId: AccountId,
    name: string,
    rateBps: number,
    capPerMonth: number | undefined,
    isDefault: boolean,
    position: number,
    createdAt: DateTime,
    updatedAt: DateTime
  ) {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw accountErrors.invalidCashbackCategoryName;
    }
    if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000) {
      throw accountErrors.invalidCashbackRate;
    }
    if (
      capPerMonth !== undefined &&
      (!Number.isFinite(capPerMonth) || capPerMonth < 0)
    ) {
      throw accountErrors.invalidCashbackCap;
    }
    if (!Number.isInteger(position) || position < 0) {
      throw new Error("Cashback category position must be a non-negative integer");
    }

    this.id = id;
    this.accountId = accountId;
    this.name = trimmedName;
    this.rateBps = rateBps;
    this.capPerMonth = capPerMonth;
    this.isDefault = isDefault;
    this.position = position;
    this.createdAt = createdAt;
    this._updatedAt = updatedAt;
  }

  get updatedAt(): DateTime {
    return this._updatedAt;
  }

  static create(props: CashbackCategoryCreate): CashbackCategory {
    const now = DateTime.utc();
    return new CashbackCategory(
      new CashbackCategoryId(),
      props.accountId,
      props.name,
      props.rateBps,
      props.capPerMonth,
      props.isDefault ?? false,
      props.position ?? 0,
      now,
      now
    );
  }

  static restore(props: ExcludeMethods<CashbackCategory>): CashbackCategory {
    return new CashbackCategory(
      props.id,
      props.accountId,
      props.name,
      props.rateBps,
      props.capPerMonth,
      props.isDefault,
      props.position,
      props.createdAt,
      props.updatedAt
    );
  }

  rename(name: string): void {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw accountErrors.invalidCashbackCategoryName;
    }
    this.name = trimmedName;
    this.touch();
  }

  setRate(rateBps: number): void {
    if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000) {
      throw accountErrors.invalidCashbackRate;
    }
    this.rateBps = rateBps;
    this.touch();
  }

  setCap(capPerMonth?: number): void {
    if (
      capPerMonth !== undefined &&
      (!Number.isFinite(capPerMonth) || capPerMonth < 0)
    ) {
      throw accountErrors.invalidCashbackCap;
    }
    this.capPerMonth = capPerMonth;
    this.touch();
  }

  markDefault(): void {
    this.isDefault = true;
    this.touch();
  }

  clearDefault(): void {
    this.isDefault = false;
    this.touch();
  }

  placeAt(position: number): void {
    if (!Number.isInteger(position) || position < 0) {
      throw new Error("Cashback category position must be a non-negative integer");
    }
    if (this.position === position) {
      return;
    }
    this.position = position;
    this.touch();
  }

  private touch(): void {
    this._updatedAt = DateTime.utc();
  }
}
