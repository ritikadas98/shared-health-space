import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import { App } from "../src/App";
import { Feedback } from "../src/components/FeedbackSheet";
import { DECISIONS } from "../src/content/decisions";
import { EXPLAIN, explainFor } from "../src/content/explain";
import { FEEDBACK_REASONS, THANKS } from "../src/content/words";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import { DOSE_QUESTION, buildAsk } from "../src/lib/ask";
import { buildChanges, labChangeText } from "../src/lib/changes";
import type { SharingChoices } from "../src/lib/types";
import { defaultSharing, getView } from "../src/lib/visibility";
import { StoryProvider, useStory } from "../src/state/story";
import { initialStory, loadStory, storyReducer } from "../src/state/storyReducer";
import type { StoryState } from "../src/state/storyReducer";

// What changed, ask a follow-up, and "What was wrong?" (screens 12 and 13).

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function Saved() {
  return <p data-testid="saved">{JSON.stringify(useStory().state.feedbackDetail)}</p>;
}

function renderApp(path: string, story: Partial<StoryState> = {}) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoryProvider initial={{ ...initialStory(), accepted: true, ...story }}>
        <App />
        <Where />
        <Saved />
      </StoryProvider>
    </MemoryRouter>,
  );
}

function viewFor(viewerId: "clara" | "stevie", sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID)) {
  return getView({ papers: PAPERS, sharing, viewerId, ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
}

const main = () => within(screen.getByRole("main"));
const lab = getPaper(PAPER_IDS.labReport);
const discharge = getPaper(PAPER_IDS.dischargeSummary);
const hidden = (paperId: string): SharingChoices => ({ ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [paperId] });

/** A reading of a number, or a word that picks one. None may appear. */
const JUDGEMENT = /\b(worse|better|low|high|drop\w*|fell|fall\w*|declin\w*|normal|abnormal|improv\w*|concern\w*|good|bad)\b/i;

describe("buildChanges", () => {
  it("gives the kidney lab and the hospital discharge, newest first, from the data", () => {
    const groups = buildChanges(viewFor("clara"));
    expect(groups.map((group) => group.paper.id)).toEqual([lab.id, discharge.id]);
    const texts = groups.flatMap((group) => group.rows.map((row) => row.text));
    expect(texts).toEqual(["Creatinine 1.3, was 1.1 in June", "eGFR 44, was 53 in June", "Back from hospital on 24 Nov"]);
    // The numbers are the record's own.
    for (const result of lab.labs) {
      expect(texts).toContain(`${result.name} ${result.value}, was ${result.previous?.value} in June`);
    }
  });

  it("cites the exact line of the record behind each change", () => {
    const sources = buildChanges(viewFor("clara")).flatMap((group) => group.rows.flatMap((row) => row.cites.map((cite) => cite.source)));
    expect(sources).toEqual([
      { paperId: lab.id, passageId: "lab-creatinine" },
      { paperId: lab.id, passageId: "lab-egfr" },
      { paperId: discharge.id, passageId: "ds-admission" },
    ]);
  });

  it("never reads a number as good or bad, and keeps each change to one line", () => {
    for (const row of buildChanges(viewFor("stevie")).flatMap((group) => group.rows)) {
      expect(row.text).not.toMatch(JUDGEMENT);
      expect(row.text).not.toMatch(/[.!?\n]\s/);
    }
  });

  it("leaves out a record the viewer cannot see", () => {
    expect(buildChanges(viewFor("clara", hidden(lab.id))).map((group) => group.paper.id)).toEqual([discharge.id]);
    expect(buildChanges(viewFor("stevie", hidden(lab.id))).map((group) => group.paper.id)).toEqual([lab.id, discharge.id]);
  });

  it("names the year of an earlier result from another year, and skips a result with nothing earlier", () => {
    const base = lab.labs[0];
    if (!base) throw new Error("the lab report has no result");
    expect(labChangeText({ ...base, previous: { value: 1, takenOn: "2025-11-03" } })).toBe("Creatinine 1.3, was 1 in November 2025");
    expect(labChangeText({ ...base, previous: undefined })).toBeNull();
  });
});

describe("What changed, the screen", () => {
  it("shows each change under its record, and a row opens the record at the cited line", () => {
    renderApp("/home/changes");
    expect(main().getByRole("heading", { level: 1, name: "What changed" })).toBeTruthy();
    expect(main().getByRole("heading", { level: 2, name: "Lab report: kidney function, 2 Dec 2026" })).toBeTruthy();
    expect(main().getByRole("heading", { level: 2, name: "Hospital discharge summary, 24 Nov 2026" })).toBeTruthy();
    expect(screen.getByRole("main").textContent).not.toMatch(JUDGEMENT);
    fireEvent.click(main().getByRole("button", { name: /eGFR 44, was 53 in June/ }));
    expect(screen.getByTestId("where").textContent).toBe(`/home/source/${lab.id}/lab-egfr`);
  });

  it("opens the discharge at the line about the stay", () => {
    renderApp("/home/changes");
    fireEvent.click(main().getByRole("button", { name: /Back from hospital on 24 Nov/ }));
    expect(screen.getByTestId("where").textContent).toBe(`/home/source/${discharge.id}/ds-admission`);
  });

  it("is reached from the summary, and leads back", () => {
    renderApp("/home");
    fireEvent.click(screen.getByRole("link", { name: "What changed" }));
    expect(screen.getByTestId("where").textContent).toBe("/home/changes");
    fireEvent.click(main().getByRole("link", { name: "Back to the summary" }));
    expect(screen.getByTestId("where").textContent).toBe("/home");
  });

  it("says so plainly when there is nothing to show", () => {
    const sharing: SharingChoices = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [lab.id, discharge.id] };
    renderApp("/home/changes", { sharing });
    expect(main().getByText(/^No changes to show\./)).toBeTruthy();
    expect(main().queryByRole("button", { name: /eGFR/ })).toBeNull();
  });
});

describe("buildAsk", () => {
  const items = buildAsk(viewFor("clara"), "Stevie");

  it("offers three or four preset questions, with the dose question among them", () => {
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(items.length).toBeLessThanOrEqual(4);
    expect(items.map((item) => item.question)).toContain(DOSE_QUESTION);
    expect(DOSE_QUESTION).toBe("So which dose is right?");
  });

  it("answers the dose question with what each record says, and picks neither", () => {
    const dose = items.find((item) => item.question === DOSE_QUESTION);
    expect(dose?.lines.map((line) => line.text)).toEqual([
      "The hospital discharge says metoprolol succinate 25 mg, once daily.",
      "The family doctor's list says metoprolol succinate 50 mg, once daily.",
    ]);
    expect(dose?.lines.map((line) => line.cites[0]?.source)).toEqual([
      { paperId: discharge.id, passageId: "ds-metoprolol" },
      { paperId: PAPER_IDS.familyDoctorList, passageId: expect.any(String) as string },
    ]);
    expect(dose?.close).toBe("The records do not say which is current. Stevie's doctor or pharmacist can answer that.");
    expect(dose?.toAsk?.short).toBe("Which dose should Stevie take now: 25 mg or 50 mg?");
    // No sentence that names one dose says to take it, or calls it right.
    const sentences = [dose?.lead, ...(dose?.lines.map((line) => line.text) ?? []), dose?.close].join(" ").split(/(?<=[.?])\s+/);
    for (const sentence of sentences) {
      const doses = (sentence.match(/\b\d+ mg\b/g) ?? []).length;
      if (doses === 1) expect(sentence).not.toMatch(/\b(right|correct|current|take|should|use|follow|trust)\b/i);
    }
  });

  it("cites a record on every line of every reply, and gives no advice", () => {
    for (const item of items) {
      expect(item.lines.length, item.id).toBeGreaterThan(0);
      for (const line of item.lines) expect(line.cites.length, line.text).toBe(1);
      const words = [item.lead, ...item.lines.map((line) => line.text), item.close].join(" ");
      expect(words, item.id).not.toMatch(JUDGEMENT);
      expect(words, item.id).not.toMatch(/\byou should\b|\bstop taking\b|\bkeep taking\b/i);
      expect(item.close, item.id).toMatch(/doctor/);
    }
  });

  it("speaks to the patient as you, and drops a question whose record she hid from the helper", () => {
    expect(buildAsk(viewFor("stevie"), "Stevie")[0]?.close).toContain("Your doctor or pharmacist");
    const asClara = buildAsk(viewFor("clara", hidden(lab.id)), "Stevie");
    expect(asClara.map((item) => item.id)).not.toContain("lab");
    expect(buildAsk(viewFor("clara", hidden(PAPER_IDS.familyDoctorList)), "Stevie").map((item) => item.id)).not.toContain("dose");
  });
});

describe("Ask a follow-up, the screen", () => {
  it("has no box to type in, only the preset questions", () => {
    renderApp("/chats");
    expect(main().getByRole("heading", { level: 1, name: "Ask a follow-up" })).toBeTruthy();
    expect(main().queryByRole("textbox")).toBeNull();
    const presets = within(main().getByRole("list", { name: "Questions to pick" })).getAllByRole("button");
    expect(presets.map((button) => button.textContent)).toEqual(["So which dose is right?", "Was aspirin stopped?", "What did the kidney lab say?"]);
  });

  it("shows the question and a reply with both doses, a source for each, and the question for the doctor", () => {
    renderApp("/chats");
    fireEvent.click(main().getByRole("button", { name: DOSE_QUESTION }));
    const thread = within(main().getByRole("list", { name: "Questions asked" }));
    expect(thread.getByRole("heading", { level: 2, name: DOSE_QUESTION })).toBeTruthy();
    const reply = document.querySelector<HTMLElement>("[data-reply]");
    expect(reply?.textContent).toContain("25 mg");
    expect(reply?.textContent).toContain("50 mg");
    expect(reply?.textContent).toContain("doctor or pharmacist");
    expect(within(reply as HTMLElement).getAllByRole("button", { name: /^Source for / })).toHaveLength(2);
    expect(thread.getByRole("button", { name: "Copy the question about metoprolol succinate" })).toBeTruthy();
    expect(thread.getByRole("button", { name: "Share the question about metoprolol succinate" })).toBeTruthy();
    // The asked question leaves the presets, and focus moves to the new exchange.
    expect(main().queryByRole("button", { name: DOSE_QUESTION })).toBeNull();
    expect(document.activeElement?.getAttribute("data-ask")).toBe("dose");
    fireEvent.click(within(reply as HTMLElement).getByRole("button", { name: /^Source for metoprolol in the hospital discharge/ }));
    expect(screen.getByTestId("where").textContent).toBe(`/home/source/${discharge.id}/ds-metoprolol`);
  });

  it("rates one reply without touching another", () => {
    renderApp("/chats");
    fireEvent.click(main().getByRole("button", { name: DOSE_QUESTION }));
    fireEvent.click(main().getByRole("button", { name: "What did the kidney lab say?" }));
    const [first, second] = main().getAllByRole("button", { name: "Good response" });
    fireEvent.click(second as HTMLElement);
    expect(second?.getAttribute("aria-pressed")).toBe("true");
    expect(first?.getAttribute("aria-pressed")).toBe("false");
    expect(main().getAllByText(THANKS)).toHaveLength(1);
  });
});

describe("What was wrong?", () => {
  function renderRow() {
    return render(
      <StoryProvider initial={initialStory()}>
        <Feedback id="thing" />
        <Saved />
      </StoryProvider>,
    );
  }
  const openSheet = () => {
    fireEvent.click(screen.getByRole("button", { name: "Bad response" }));
    return within(screen.getByRole("dialog", { name: "What was wrong?" }));
  };

  it("offers the four choices and an optional text box, all labelled", () => {
    renderRow();
    const sheet = openSheet();
    expect(sheet.getAllByRole("radio").map((radio) => (radio as HTMLInputElement).value)).toEqual([...FEEDBACK_REASONS]);
    expect([...FEEDBACK_REASONS]).toEqual(["Doesn't match the record", "Something's missing", "Hard to understand", "Sounded like medical advice"]);
    for (const reason of FEEDBACK_REASONS) expect(sheet.getByRole("radio", { name: reason })).toBeTruthy();
    expect(sheet.getByRole("textbox", { name: "Anything to add? (optional)" })).toBeTruthy();
    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
  });

  it("sends a reason and a note, closes, thanks, and keeps both for the session only", () => {
    renderRow();
    expect(screen.getByText("How was this?")).toBeTruthy();
    const sheet = openSheet();
    fireEvent.click(sheet.getByRole("radio", { name: "Hard to understand" }));
    fireEvent.change(sheet.getByRole("textbox"), { target: { value: "  Too many words  " } });
    fireEvent.click(sheet.getByRole("button", { name: "Send" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Thanks. Nothing in the space changed.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bad response" }).getAttribute("aria-pressed")).toBe("true");
    expect(JSON.parse(screen.getByTestId("saved").textContent ?? "")).toEqual({ thing: { reason: "Hard to understand", note: "Too many words" } });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Bad response" }));
  });

  it("sends with nothing chosen", () => {
    renderRow();
    fireEvent.click(openSheet().getByRole("button", { name: "Send" }));
    expect(screen.getByText(THANKS)).toBeTruthy();
    expect(JSON.parse(screen.getByTestId("saved").textContent ?? "")).toEqual({ thing: { reason: null, note: "" } });
  });

  it("closes on Escape or Cancel with nothing recorded, and focus goes back to the button", () => {
    renderRow();
    openSheet();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("How was this?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bad response" }).getAttribute("aria-pressed")).toBe("false");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Bad response" }));
    fireEvent.click(openSheet().getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTestId("saved").textContent).toBe("{}");
  });

  it("keeps focus inside the sheet", () => {
    renderRow();
    const sheet = openSheet();
    const dialog = screen.getByRole("dialog");
    expect(document.activeElement).toBe(dialog);
    const cancel = sheet.getByRole("button", { name: "Cancel" });
    cancel.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(sheet.getAllByRole("radio")[0]);
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(cancel);
    // The text box is a stop inside the trap.
    expect(dialog.contains(sheet.getByRole("textbox"))).toBe(true);
  });

  it.each(["/home", "/home/disagree", "/records/explained", "/chats"])("opens from the bad response on %s", (route) => {
    renderApp(route);
    if (route === "/chats") fireEvent.click(main().getByRole("button", { name: DOSE_QUESTION }));
    fireEvent.click(main().getByRole("button", { name: "Bad response" }));
    const sheet = within(screen.getByRole("dialog", { name: "What was wrong?" }));
    fireEvent.click(sheet.getByRole("radio", { name: "Sounded like medical advice" }));
    fireEvent.click(sheet.getByRole("button", { name: "Send" }));
    expect(main().getByText(THANKS)).toBeTruthy();
  });
});

describe("feedback in the story state", () => {
  it("keeps what was wrong with a bad response, and drops it when the rating changes", () => {
    const detail = { reason: "Something's missing", note: "" };
    const bad = storyReducer(initialStory(), { type: "give-feedback", targetId: "summary", value: "bad", detail });
    expect(bad.feedback.summary).toBe("bad");
    expect(bad.feedbackDetail.summary).toEqual(detail);
    const good = storyReducer(bad, { type: "give-feedback", targetId: "summary", value: "good" });
    expect(good.feedbackDetail).toEqual({});
    // Nothing else in the space moves.
    expect({ ...bad, feedback: {}, feedbackDetail: {} }).toEqual(initialStory());
  });

  it("loads an older save that has no feedback detail", () => {
    const loaded = loadStory({ getItem: () => JSON.stringify({ accepted: true, feedback: { summary: "bad" } }) });
    expect(loaded.feedbackDetail).toEqual({});
    expect(storyReducer(loaded, { type: "restart" }).feedbackDetail).toEqual({});
  });
});

describe("explain notes for the new screens", () => {
  it("has an entry for each, with product decisions only", () => {
    expect(explainFor("/home/changes")).toBe(EXPLAIN["home/changes"]);
    expect(explainFor("/home/changes").title).toBe("What changed");
    expect(explainFor("/chats").title).toBe("Ask a follow-up");
    expect(explainFor("/chats").decisions).toEqual(["consistency-check", "no-severity-no-advice", "good-bad-response"]);
    for (const entry of Object.values(EXPLAIN)) expect(entry.decisions.every((decision) => decision in DECISIONS)).toBe(true);
  });
});
