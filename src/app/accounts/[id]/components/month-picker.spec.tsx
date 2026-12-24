import { I18nProvider } from "@/components/common/i18n";
import { fireEvent, render, screen } from "@testing-library/react";
import { MonthPicker } from "./month-picker";

const renderPicker = (month: string, onMonthChange = jest.fn()) =>
  render(
    <I18nProvider language="en">
      <MonthPicker month={month} onMonthChange={onMonthChange} />
    </I18nProvider>
  );

describe("MonthPicker", () => {
  it("shows the localized month", () => {
    renderPicker("2026-12");
    expect(screen.getByText("December 2026")).toBeInTheDocument();
  });

  it("steps one month back and forward", () => {
    const onMonthChange = jest.fn();
    renderPicker("2026-01", onMonthChange);
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(onMonthChange).toHaveBeenLastCalledWith("2025-12");
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(onMonthChange).toHaveBeenLastCalledWith("2026-02");
  });
});
