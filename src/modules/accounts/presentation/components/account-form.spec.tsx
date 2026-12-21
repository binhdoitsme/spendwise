import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { AccountForm, AccountFormValues } from "./account-form";

// Reproduce the real dialog flow: the account `type` is chosen on a first
// render, and the type-specific fields mount afterwards with no initial
// values in the form.
function Harness() {
  const [values, setValues] = useState<AccountFormValues>({
    type: "credit",
    name: "My card",
    bankName: "",
    last4: "",
    statementDay: undefined as unknown as number,
    gracePeriodInDays: undefined as unknown as number,
  });
  return (
    <AccountForm language="en" initialValues={values} onSubmit={setValues} />
  );
}

describe("AccountForm inputs", () => {
  const uncontrolledWarning =
    /changing an uncontrolled input to be controlled/i;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it("does not warn when typing into credit fields with no initial value", () => {
    render(<Harness />);

    // bankName / last4 / statementDay / limit start undefined
    const bankName = screen.getByPlaceholderText(/bank/i) as HTMLInputElement;
    fireEvent.change(bankName, { target: { value: "ACB" } });

    const calls = errorSpy.mock.calls.map((args) => args.join(" "));
    expect(calls.some((c) => uncontrolledWarning.test(c))).toBe(false);
  });

  it("has no active control in the form", () => {
    render(<Harness />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("does not warn when typing into loan fields with no initial value", () => {
    render(<Harness />);

    // switch type to loan on the harness form (trigger shows "Credit")
    fireEvent.click(screen.getAllByRole("combobox")[0]);
    fireEvent.click(screen.getByRole("option", { name: "Loan" }));

    const amount = screen.getByPlaceholderText(/120000/) as HTMLInputElement;
    fireEvent.change(amount, { target: { value: "1000" } });

    const calls = errorSpy.mock.calls.map((args) => args.join(" "));
    expect(calls.some((c) => uncontrolledWarning.test(c))).toBe(false);
  });
});
