import { JournalBasicDto } from "@/modules/journals/application/dto/dtos.types";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { JournalList } from "./journal-list";

// Holds each navigation open until the test releases it, so the pending
// transition can be observed (a real router push is async).
let releasePush: (() => void) | undefined;
const push = jest.fn(
  () =>
    new Promise<void>((resolve) => {
      releasePush = resolve;
    })
);

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

const makeJournal = (id: string, title: string): JournalBasicDto =>
  ({
    id,
    title,
    ownerEmail: "owner@example.com",
    ownerId: "owner-id",
    createdAt: "2026-01-01",
  }) as JournalBasicDto;

const renderList = () =>
  render(
    <JournalList
      language="en"
      journals={[
        makeJournal("journal-1", "Groceries"),
        makeJournal("journal-2", "Travel"),
      ]}
      currentUserEmail="owner@example.com"
    />
  );

describe("JournalList", () => {
  beforeEach(() => {
    push.mockClear();
    releasePush = undefined;
  });

  it("shows a spinner on the clicked card while navigating and clears it after", async () => {
    renderList();
    expect(document.querySelectorAll(".animate-spin")).toHaveLength(0);

    fireEvent.click(screen.getByText("Groceries"));

    expect(push).toHaveBeenCalledWith("/journals/journal-1");
    const spinners = document.querySelectorAll(".animate-spin");
    expect(spinners).toHaveLength(1);
    expect(spinners[0].closest("[data-slot='card']")?.textContent).toContain(
      "Groceries"
    );

    // The navigation settles: React releases the loading state.
    await act(async () => releasePush?.());

    expect(document.querySelectorAll(".animate-spin")).toHaveLength(0);
  });

  it("ignores clicks while a navigation is pending", () => {
    renderList();

    fireEvent.click(screen.getByText("Groceries"));
    fireEvent.click(screen.getByText("Travel"));

    expect(push).toHaveBeenCalledTimes(1);
  });
});
