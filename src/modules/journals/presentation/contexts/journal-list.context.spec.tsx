import { JournalBasicDto } from "@/modules/journals/application/dto/dtos.types";
import { act, render, screen } from "@testing-library/react";
import { JournalListProvider, useJournalListContext } from "./journal-list.context";

const makeJournal = (id: string): JournalBasicDto =>
  ({ id, title: id }) as JournalBasicDto;

function Probe() {
  const { journals } = useJournalListContext();
  return <span data-testid="ids">{journals.map((j) => j.id).join(",")}</span>;
}

const renderWith = (initialState: JournalBasicDto[]) => (
  <JournalListProvider initialState={initialState}>
    <Probe />
  </JournalListProvider>
);

describe("JournalListProvider", () => {
  it("adopts a new list when the server sends one", () => {
    // Regression: the empty list from a signed-out render was kept forever.
    const { rerender } = render(renderWith([]));
    expect(screen.getByTestId("ids").textContent).toBe("");

    act(() => {
      rerender(renderWith([makeJournal("journal-1")]));
    });

    expect(screen.getByTestId("ids").textContent).toBe("journal-1");
  });

  it("keeps local changes while the server list is unchanged", () => {
    const initial = [makeJournal("journal-1")];
    function Mutating() {
      const { journals, setJournals } = useJournalListContext();
      return (
        <button
          onClick={() => setJournals([...journals, makeJournal("journal-2")])}
        >
          {journals.map((j) => j.id).join(",")}
        </button>
      );
    }
    render(
      <JournalListProvider initialState={initial}>
        <Mutating />
      </JournalListProvider>
    );

    act(() => {
      screen.getByRole("button").click();
    });

    expect(screen.getByRole("button").textContent).toBe("journal-1,journal-2");
  });
});
