import { fireEvent, render, screen } from "@testing-library/react";
import { DateTime } from "luxon";
import { DateInput } from "./date-input";

const textInput = () => document.querySelector("#date-input") as HTMLInputElement;

// Calendar day cells render as buttons whose only content is the day number.
const dayButton = (day: number) =>
  screen
    .getAllByRole("button")
    .find((button) => button.textContent === String(day))!;
const queryDayButton = (day: number) =>
  screen
    .queryAllByRole("button")
    .find((button) => button.textContent === String(day));

describe("DateInput", () => {
  it("renders the initial value in the configured format", () => {
    render(<DateInput value={new Date("2025-01-05T00:00:00Z")} />);
    expect(textInput().value).toBe("2025/01/05");
  });

  it("renders an empty string when there is no value", () => {
    render(<DateInput />);
    expect(textInput().value).toBe("");
  });

  describe("manual text entry", () => {
    it("calls onChange with the parsed date for a valid input", () => {
      const onChange = jest.fn();
      render(<DateInput onChange={onChange} />);

      fireEvent.change(textInput(), { target: { value: "2024/03/15" } });

      expect(onChange).toHaveBeenCalledTimes(1);
      const picked = onChange.mock.calls[0][0] as Date;
      expect(DateTime.fromJSDate(picked).toISODate()).toBe("2024-03-15");
      // Text the user typed stays visible
      expect(textInput().value).toBe("2024/03/15");
    });

    it("shows an error and does not call onChange for an invalid input", () => {
      const onChange = jest.fn();
      render(<DateInput onChange={onChange} />);

      fireEvent.change(textInput(), { target: { value: "not-a-date" } });

      expect(onChange).not.toHaveBeenCalled();
      expect(
        screen.getByText(/please enter a valid date in yyyy\/MM\/dd format/i)
      ).toBeInTheDocument();
      // The invalid draft is preserved so the user can keep editing
      expect(textInput().value).toBe("not-a-date");
    });

    it("clears the error once a valid date is entered", () => {
      const onChange = jest.fn();
      render(<DateInput onChange={onChange} />);

      fireEvent.change(textInput(), { target: { value: "2024/13/40" } });
      expect(screen.getByText(/please enter a valid date/i)).toBeInTheDocument();

      fireEvent.change(textInput(), { target: { value: "2024/12/01" } });
      expect(
        screen.queryByText(/please enter a valid date/i)
      ).not.toBeInTheDocument();
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });

  describe("calendar selection", () => {
    it("picks a day from the calendar, updates the text and closes the popover", () => {
      const onChange = jest.fn();
      render(
        <DateInput value={new Date("2025-01-05T00:00:00Z")} onChange={onChange} />
      );

      // Open the calendar popover
      fireEvent.click(screen.getAllByRole("button")[0]);

      // Calendar renders day buttons; pick the 10th (present in every month)
      fireEvent.click(dayButton(10));

      expect(onChange).toHaveBeenCalledTimes(1);
      const picked = onChange.mock.calls[0][0] as Date;
      expect(DateTime.fromJSDate(picked).day).toBe(10);
      expect(textInput().value).toBe("2025/01/10");
      // Popover closed: calendar grid no longer rendered
      expect(queryDayButton(10)).toBeUndefined();
    });

    it("syncs the year/month/day picker after a calendar selection", async () => {
      render(<DateInput value={new Date("2025-01-05T00:00:00Z")} />);

      fireEvent.click(screen.getAllByRole("button")[0]);
      fireEvent.click(dayButton(10));

      // Reopen and switch to the picker tab: year input reflects the new date
      fireEvent.click(screen.getAllByRole("button")[0]);
      fireEvent.mouseDown(screen.getByRole("tab", { name: /year\/month\/day/i }));

      const yearInput = (await screen.findByRole("spinbutton", {
        name: /year/i,
      })) as HTMLInputElement;
      expect(yearInput.value).toBe("2025");
    });
  });

  describe("year/month/day picker", () => {
    it("rebuilds the date when year and month are chosen for an existing day", async () => {
      const onChange = jest.fn();
      render(
        <DateInput value={new Date("2025-01-05T00:00:00Z")} onChange={onChange} />
      );

      fireEvent.click(screen.getAllByRole("button")[0]);
      fireEvent.mouseDown(screen.getByRole("tab", { name: /year\/month\/day/i }));

      const yearInput = (await screen.findByRole("spinbutton", {
        name: /year/i,
      })) as HTMLInputElement;
      fireEvent.change(yearInput, { target: { value: "2024" } });

      expect(onChange).toHaveBeenCalled();
      const picked = onChange.mock.calls.at(-1)![0] as Date;
      expect(DateTime.fromJSDate(picked).toISODate()).toBe("2024-01-05");
    });

  });

  describe("disabled", () => {
    it("disables the text input", () => {
      render(<DateInput disabled />);
      expect(textInput()).toBeDisabled();
    });
  });
});
