import { ISOCurrency } from "@/modules/shared/presentation/currencies";

const MINOR_UNIT_DECIMALS: Record<ISOCurrency, number> = {
  VND: 0,
  USD: 2,
  EUR: 2,
};

/**
 * Rounds a monetary value to the currency's minor unit, half-up.
 *
 * The epsilon nudge compensates for binary floating point representations
 * that land just below an exact half (e.g. 1.005 * 100 === 100.49999...).
 */
export function roundHalfUpToCurrency(
  value: number,
  currency: ISOCurrency
): number {
  const decimals = MINOR_UNIT_DECIMALS[currency];
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
