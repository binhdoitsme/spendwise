import { roundHalfUpToCurrency } from "./money";

describe("roundHalfUpToCurrency", () => {
  it("rounds VND to whole units (0 decimals)", () => {
    expect(roundHalfUpToCurrency(0.5, "VND")).toBe(1);
    expect(roundHalfUpToCurrency(0.49, "VND")).toBe(0);
  });

  it("rounds USD and EUR to 2 decimals with exact half rounding up", () => {
    expect(roundHalfUpToCurrency(1.005, "USD")).toBe(1.01);
    expect(roundHalfUpToCurrency(1.004, "EUR")).toBe(1.0);
  });

  it("passes zero through", () => {
    expect(roundHalfUpToCurrency(0, "USD")).toBe(0);
    expect(roundHalfUpToCurrency(0, "VND")).toBe(0);
  });
});
