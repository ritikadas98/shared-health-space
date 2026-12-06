import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { CoverageLine } from "../src/components/CoverageLine";
import { FeedbackButtons } from "../src/components/FeedbackButtons";
import { PaperView } from "../src/components/PaperView";
import { SourceChip } from "../src/components/SourceChip";
import { Avatar } from "../src/components/Avatar";
import { Tag } from "../src/components/Tag";
import { DECISIONS } from "../src/content/decisions";
import { EXPLAIN, explainFor } from "../src/content/explain";
import { TOUR_STEPS } from "../src/content/tour";
import { PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, getPerson } from "../src/data/people";
import { personColor } from "../src/lib/personColor";
import { StoryProvider } from "../src/state/story";
import { initialStory } from "../src/state/storyReducer";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoryProvider initial={initialStory()}>
        <App />
      </StoryProvider>
    </MemoryRouter>,
  );
}

describe("SourceChip", () => {
  const discharge = {
    source: { paperId: PAPER_IDS.dischargeSummary, passageId: "ds-apixaban" },
    paperTitle: "Hospital discharge summary",
    paperDate: "2026-11-24",
  };
  const heartNote = {
    source: { paperId: PAPER_IDS.heartDoctorNote, passageId: "hd-apixaban" },
    paperTitle: "Heart doctor's note",
    paperDate: "2026-12-01",
  };

  it("with one paper, names it and opens it straight away", () => {
    const onOpen = vi.fn();
    render(<SourceChip cites={[discharge]} about="apixaban 5 mg twice daily" onOpen={onOpen} />);
    const chip = screen.getByRole("button", { name: "Source for apixaban 5 mg twice daily: 1 paper · Hospital discharge" });
    fireEvent.click(chip);
    expect(onOpen).toHaveBeenCalledWith(discharge.source);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("with several papers, shows the count and opens a list to pick from", () => {
    const onOpen = vi.fn();
    render(<SourceChip cites={[discharge, heartNote]} about="apixaban 5 mg twice daily" onOpen={onOpen} />);
    const chip = screen.getByRole("button", { name: "Sources for apixaban 5 mg twice daily: 2 papers" });
    expect(chip.textContent).toContain("2 papers");
    fireEvent.click(chip);
    expect(onOpen).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", { name: /^2 papers say this/ });
    const options = within(dialog).getAllByRole("listitem");
    expect(options.map((option) => option.textContent)).toEqual(["Hospital discharge24 Nov 2026", "Heart doctor's note1 Dec 2026"]);
    // Focus moves into the list, and stays in.
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: /^Hospital discharge/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: /^Heart doctor's note/ }));
    expect(onOpen).toHaveBeenCalledWith(heartNote.source);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the list with Escape and returns focus to the chip", () => {
    const onOpen = vi.fn();
    render(<SourceChip cites={[discharge, heartNote]} about="apixaban" onOpen={onOpen} />);
    const chip = screen.getByRole("button", { name: "Sources for apixaban: 2 papers" });
    fireEvent.click(chip);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(chip);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("draws nothing when there is no source", () => {
    const { container } = render(<SourceChip cites={[]} about="sertraline" onOpen={() => {}} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("CoverageLine", () => {
  it("says what was read, what was not, and the private sentence", () => {
    const { container } = render(<CoverageLine coverage={{ papersRead: 6, unreadableParts: 1 }} />);
    expect(container.textContent).toContain("6 papers read.");
    expect(container.textContent).toContain("1 part could not be read.");
    expect(container.textContent).toContain("The patient may keep some papers private.");
  });

  it("keeps the private sentence when nothing was unreadable", () => {
    const { container } = render(<CoverageLine coverage={{ papersRead: 1, unreadableParts: 0 }} />);
    expect(container.textContent).toContain("1 paper read.");
    expect(container.textContent).not.toContain("could not be read");
    expect(container.textContent).toContain("The patient may keep some papers private.");
  });
});

describe("FeedbackButtons", () => {
  it("labels both buttons and calls onBad for thumbs down", () => {
    const onGood = vi.fn();
    const onBad = vi.fn();
    render(<FeedbackButtons onGood={onGood} onBad={onBad} />);
    fireEvent.click(screen.getByRole("button", { name: "Bad response" }));
    expect(onBad).toHaveBeenCalledTimes(1);
    expect(onGood).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Good response" }));
    expect(onGood).toHaveBeenCalledTimes(1);
  });
});

describe("PaperView", () => {
  it("shows the header and marks the cited passage", () => {
    render(<PaperView paper={getPaper(PAPER_IDS.dischargeSummary)} highlightPassageId="ds-metoprolol" />);
    const paper = screen.getByRole("article", { name: "Hospital discharge summary" });
    expect(within(paper).getByText("Tolliver Bay Hospital · 24 Nov 2026")).toBeTruthy();
    const marks = paper.querySelectorAll("mark");
    expect(marks).toHaveLength(1);
    expect(marks[0]?.textContent).toContain("Metoprolol succinate 25 mg, once daily.");
  });

  it("flags an unreadable line and guesses nothing", () => {
    render(<PaperView paper={getPaper(PAPER_IDS.handwrittenPrescription)} />);
    expect(screen.getAllByText("Could not be read")).toHaveLength(1);
    expect(document.querySelectorAll("mark")).toHaveLength(0);
  });
});

describe("explain copy", () => {
  it("names a decision number for each of the five tabs", () => {
    for (const tab of ["home", "chats", "records", "accounts", "people"]) {
      const entry = EXPLAIN[tab];
      expect(entry, tab).toBeDefined();
      expect(entry?.decisions.length).toBeGreaterThanOrEqual(1);
      expect(entry?.decisions.every((decision) => /^D\d+$/.test(decision))).toBe(true);
    }
  });

  it("keeps every entry to one short sentence", () => {
    for (const [key, entry] of Object.entries(EXPLAIN)) {
      // One full stop, at the end. No second sentence, no line break, no list.
      expect(entry.text, key).toMatch(/^[A-Z][^.!?\n]*\.$/);
      expect(entry.text.length, key).toBeLessThanOrEqual(130);
      expect(entry.decisions.length, key).toBeLessThanOrEqual(4);
    }
  });

  it("has one short line for every decision a screen names", () => {
    const named = new Set(Object.values(EXPLAIN).flatMap((entry) => entry.decisions));
    expect(named.size).toBeGreaterThan(10);
    for (const decision of named) {
      const reason = DECISIONS[decision];
      expect(reason, decision).toBeTruthy();
      expect(reason?.length, decision).toBeLessThanOrEqual(110);
    }
  });

  it("never shows a decision log number on screen", () => {
    for (const route of ["/intro", "/start", "/home", "/home/disagree", "/home/up-to-speed", "/people", "/people/invite"]) {
      const { unmount } = renderApp(route);
      expect(document.body.textContent ?? "", route).not.toMatch(/\bD\d{1,2}\b/);
      unmount();
    }
  });

  it("opens one line of reason when a decision tag is tapped, and closes it again", () => {
    renderApp("/home/disagree");
    const panel = within(screen.getByRole("complementary", { name: "For reviewers" }));
    expect(panel.getByRole("heading", { name: "Questions for the next visit" })).toBeTruthy();
    expect(panel.queryByText(DECISIONS.D18 ?? "")).toBeNull();
    const tag = panel.getByRole("button", { name: "Why: No severity, no advice" });
    expect(tag.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(tag);
    expect(tag.getAttribute("aria-expanded")).toBe("true");
    expect(panel.getByText(DECISIONS.D18 ?? "")).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: "Why: AI reads, rules compare" }));
    expect(panel.queryByText(DECISIONS.D18 ?? "")).toBeNull();
    expect(panel.getByText(DECISIONS.D11 ?? "")).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: "Why: AI reads, rules compare" }));
    expect(panel.queryByText(DECISIONS.D11 ?? "")).toBeNull();
  });

  it("with explain mode off, the panel is a slim strip: view as, the tour and restart", () => {
    renderApp("/home");
    const aside = screen.getByRole("complementary", { name: "For reviewers" });
    fireEvent.click(within(aside).getByRole("switch", { name: "Explain mode" }));
    const strip = within(screen.getByRole("complementary", { name: "For reviewers" }));
    expect(strip.queryByRole("heading")).toBeNull();
    expect(strip.queryByRole("button", { name: /^Why:/ })).toBeNull();
    expect(strip.getAllByRole("radio")).toHaveLength(2);
    expect(strip.getAllByRole("button").map((button) => button.textContent)).toEqual(["Start the tour", "Restart story"]);
    // The switch stays, so the notes can be turned back on.
    fireEvent.click(strip.getByRole("switch", { name: "Explain mode" }));
    expect(within(screen.getByRole("complementary", { name: "For reviewers" })).getByRole("heading", { name: "The summary" })).toBeTruthy();
  });
});

describe("app shell", () => {
  it("shows five tabs, the space switcher and the concept label on a tab route", () => {
    renderApp("/home");
    const tabs = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Home", "Chats", "Records", "Accounts", "NewPeople, new"]);
    expect(screen.getByRole("button", { name: /Stevie's health/ })).toBeTruthy();
    expect(screen.getByText("Concept prototype. Not an OpenAI product")).toBeTruthy();
  });

  it("sends an unknown route to the intro, which keeps the label", () => {
    renderApp("/");
    expect(screen.getByRole("heading", { name: "Shared health space" })).toBeTruthy();
    expect(screen.getByText("Concept prototype. Not an OpenAI product")).toBeTruthy();
  });

  it("reads papers through the view: the therapy note reaches Stevie, not Clara", () => {
    renderApp("/records");
    expect(screen.queryByText("Therapy note")).toBeNull();
    expect(screen.getByText("Hospital discharge summary")).toBeTruthy();
    const stevie = screen.getAllByRole("radio", { name: /Stevie/ })[0];
    if (!stevie) throw new Error("No viewer switch");
    fireEvent.click(stevie);
    expect(screen.getByText("Therapy note")).toBeTruthy();
  });

  it("walks the guided tour forward and back", () => {
    renderApp("/intro");
    fireEvent.click(screen.getByRole("button", { name: "Take the 3-minute tour" }));
    const tour = screen.getByRole("region", { name: "Guided tour" });
    expect(tour.textContent).toContain("Step 1 of 6");
    expect(tour.textContent).toContain(`Try this: ${TOUR_STEPS[0]?.hint}`);
    fireEvent.click(within(tour).getByRole("button", { name: "Next" }));
    expect(tour.textContent).toContain("Step 2 of 6");
    expect(screen.getByRole("heading", { level: 1, name: "Invite Stevie" })).toBeTruthy();
    fireEvent.click(within(tour).getByRole("button", { name: "Back" }));
    expect(tour.textContent).toContain("Step 1 of 6");
    expect(screen.getByRole("heading", { level: 1, name: "Who is this space for?" })).toBeTruthy();
  });
});

describe("person colours and tags", () => {
  it("gives each person their own colour, from one place", () => {
    const fills = PEOPLE.map((person) => personColor(person.id).fill);
    expect(new Set(fills).size).toBe(PEOPLE.length);
    render(<Avatar person={getPerson("clara")} />);
    expect(document.querySelector(`.${personColor("clara").fill}`)?.textContent).toBe("Cl");
  });

  it("names the person on a family tag and takes their colour", () => {
    const { container } = render(<Tag kind="family" by="clara" />);
    expect(container.textContent).toBe("Said by Clara");
    expect(container.querySelector(`.${personColor("clara").fill}`)).toBeTruthy();
    cleanup();
    render(<Tag kind="family" by="clara" label="Stopped, says Clara" />);
    expect(screen.getByText("Stopped, says Clara")).toBeTruthy();
    cleanup();
    render(<Tag kind="no-paper" />);
    expect(screen.getByText("No paper")).toBeTruthy();
    expect(document.querySelector('[class*="bg-person-"]')).toBeNull();
  });
});

describe("explain copy for screens 2 and 3", () => {
  it("names D27 on start, and D27 and D31 on invite", () => {
    const decisions = (path: string) => explainFor(path).decisions;
    expect(decisions("/start")).toContain("D27");
    expect(explainFor("/people/invite").title).toBe("Invite and accept");
    expect(decisions("/people/invite")).toEqual(expect.arrayContaining(["D27", "D31"]));
    expect(explainFor("/people").title).toBe("People");
  });
});

describe("start, invite and accept", () => {
  it("goes from the two choices to an accepted space owned by Stevie", () => {
    renderApp("/start");
    const next = screen.getByRole("button", { name: "Continue" }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    expect(screen.getByRole("radio", { name: /For myself/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /For someone I help/ }));
    expect((screen.getByLabelText("Who do you help?") as HTMLInputElement).value).toBe("Stevie Marsh, my mother");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByText("Clara invited you to Stevie's health space in ChatGPT. Tap to accept.")).toBeTruthy();
    expect(screen.getByText("Until Stevie accepts, these are your own notes. Nothing is shared in her name.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Send the link to Stevie" }));
    const status = () =>
      within(screen.getByRole("list", { name: "Invite status" }))
        .getAllByRole("listitem")
        .map((item) => item.getAttribute("data-state"));
    expect(status()).toEqual(["done", "waiting", "waiting"]);
    expect(screen.getByRole("button", { name: "Resend" })).toBeTruthy();
    expect(screen.getByText("Links expire after 7 days.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Switch to Stevie's phone" }));
    expect(screen.getByRole("heading", { level: 1, name: "Accept Clara's space for you" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(screen.getByRole("heading", { level: 1, name: "This space is yours now" })).toBeTruthy();
    expect(screen.getByText("Owner")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Switch back to Clara's phone" }));
    expect(status()).toEqual(["done", "done", "done"]);
    expect(screen.queryByText(/these are your own notes/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Resend" })).toBeNull();
  });

  it("shows Stevie nothing to accept before a link is sent", () => {
    renderApp("/people/invite");
    const stevie = screen.getAllByRole("radio", { name: /Stevie/ })[0];
    if (!stevie) throw new Error("No viewer switch");
    fireEvent.click(stevie);
    expect(screen.getByRole("heading", { level: 1, name: "Nothing to accept yet" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
  });
});
