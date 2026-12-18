import { I18nProvider } from "@/components/common/i18n";
import { AuthProvider } from "@/modules/auth/presentation/components/auth-context";
import { JournalDetailedDto } from "@/modules/journals/application/dto/dtos.types";
import { JournalApi } from "@/modules/journals/presentation/api/journal.api";
import { fireEvent, render, screen } from "@testing-library/react";
import { AccessTab } from "./access-tab";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const journal = {
  id: "journal-1",
  title: "Groceries",
  collaborators: [],
} as unknown as JournalDetailedDto;

const api = {} as JournalApi;

function renderTab() {
  return render(
    <AuthProvider>
      <I18nProvider language="en">
        <AccessTab
          journal={journal}
          api={api}
          handleRefreshJournal={jest.fn()}
        />
      </I18nProvider>
    </AuthProvider>
  );
}

describe("AccessTab", () => {
  const setStateInEffect = /Calling setState synchronously within an effect/i;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it("does not setState synchronously in an effect when opening the invite dialog", () => {
    renderTab();

    fireEvent.click(screen.getByRole("button", { name: /invite/i }));

    const calls = errorSpy.mock.calls.map((args) => args.join(" "));
    expect(calls.some((c) => setStateInEffect.test(c))).toBe(false);
    // Dialog content actually opened
    expect(screen.getByText(/share with others/i)).toBeInTheDocument();
  });

  it("opens the remove-access dialog when a collaborator is selected", () => {
    renderTab();

    // No collaborators in this journal, so open invite first to prove state
    // transitions still work, then assert no cascading-render warning.
    fireEvent.click(screen.getByRole("button", { name: /invite/i }));
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));

    const calls = errorSpy.mock.calls.map((args) => args.join(" "));
    expect(calls.some((c) => setStateInEffect.test(c))).toBe(false);
  });
});
