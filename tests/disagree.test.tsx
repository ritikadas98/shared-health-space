import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { EXPLAIN, explainFor } from "../src/content/explain";
import { TOUR_STEPS } from "../src/content/tour";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import { NOT_LISTED, buildDisagreements } from "../src/lib/disagree";
import { findMismatches } from "../src/lib/mismatch";
import { mismatchKey, questionFor, shortQuestionFor } from "../src/lib/questions";
import type { Medicine, Mismatch, Paper, SharingChoices } from "../src/lib/types";
import { defaultSharing, getView } from "../src/lib/visibility";
import { StoryProvider } from "../src/state/story";
import { initialStory } from "../src/state/storyReducer";
import type { StoryState } from "../src/state/storyReducer";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

function renderApp(path: string, story: Partial<StoryState> = {}) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoryProvider initial={{ ...initialStory(), accepted: true, ...story }}>
        <App />
      </StoryProvider>
    </MemoryRouter>,
  );
}

function viewFor(viewerId: "clara" | "stevie", sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID), papers = PAPERS) {
  return getView({ papers, sharing, viewerId, ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
}

const discharge = getPaper(PAPER_IDS.dischargeSummary);
const familyList = getPaper(PAPER_IDS.familyDoctorList);
const context = { papers: PAPERS, patientName: "Stevie" };

/** The words the task asks for, by ingredient. The test finds each mismatch by what it is about, not by position. */
const EXPECTED: Record<string, string> = {
  metoprolol:
    "The hospital discharge lists metoprolol succinate 25 mg once daily, and the family doctor's list says 50 mg. Which dose should Stevie take now?",
  aspirin:
    "The discharge summary says aspirin was stopped, and the family doctor's list lists aspirin 81 mg. Should Stevie still take aspirin?",
  apixaban:
    "The discharge summary lists apixaban 5 mg twice daily, a new blood thinner, but the family doctor's list does not. Does the family doctor know about it?",
};

/** The question as the card shows it: short, because the papers sit right under it. */
const SHORT: Record<string, string> = {
  metoprolol: "Which dose should Stevie take now: 25 mg or 50 mg?",
  aspirin: "Should Stevie still take aspirin?",
  apixaban: "Does the family doctor know about apixaban?",
};

/** What each paper says, in card order: discharge summary first, family doctor's list second. */
const SAYS: Record<string, [string, string]> = {
  metoprolol: ["25 mg, once daily", "50 mg, once daily"],
  aspirin: ["Stopped", "81 mg, once daily"],
  apixaban: ["5 mg, twice daily", "Not on this list"],
};

const BANNED = /\b(severe|severity|urgent|critical|warning|danger\w*|safe\w*|unsafe|normal|abnormal|risk\w*|should stop|must|recommend\w*|all clear|high priority|low priority)\b/i;

describe("questionFor", () => {
  const found = findMismatches(discharge.medicines, familyList.medicines, { a: discharge.id, b: familyList.id });

  it("writes one question per mismatch the rules find, from the mismatch itself", () => {
    expect(found).toHaveLength(3);
    const byIngredient = Object.fromEntries(
      found.map((mismatch) => [
        mismatch.kind === "different-dose" ? mismatch.a.ingredient : mismatch.present.ingredient,
        questionFor(mismatch, context),
      ]),
    );
    expect(byIngredient).toEqual(EXPECTED);
  });

  it("ends every question in a question mark, with no severity word and no advice", () => {
    for (const mismatch of found) {
      const question = questionFor(mismatch, context);
      expect(question.endsWith("?")).toBe(true);
      expect(question.match(/\?/g)).toHaveLength(1);
      expect(question).not.toMatch(BANNED);
      expect(question).not.toContain("\u2014");
    }
  });

  it("follows the data: other numbers, other papers, another patient", () => {
    const medicine = (over: Partial<Medicine>, paperId: string): Medicine => ({
      ingredient: "lisinopril",
      strengthMg: 10,
      frequency: "once daily",
      source: { paperId, passageId: "p" },
      ...over,
    });
    const paper = (id: string, title: string, date: string, medicines: Medicine[]): Paper => ({
      ...discharge,
      id,
      title,
      date,
      medicines,
      stoppedMedicines: [],
      passages: [],
    });
    const papers = [
      paper("clinic-a", "Clinic letter", "2026-01-01", [medicine({}, "clinic-a")]),
      paper("clinic-b", "Pharmacy printout", "2026-02-01", [medicine({ strengthMg: 20, frequency: "twice daily" }, "clinic-b")]),
    ];
    const [dose] = findMismatches(papers[0]!.medicines, papers[1]!.medicines);
    expect(questionFor(dose as Mismatch, { papers, patientName: "Robin" })).toBe(
      "The clinic letter lists lisinopril 10 mg once daily, and the pharmacy printout says 20 mg twice daily. Which dose should Robin take now?",
    );
    const [missing] = findMismatches(papers[0]!.medicines, [], { a: "clinic-a", b: "clinic-b" });
    // No known kind of medicine and no known keeper of the list: the plain form.
    expect(questionFor(missing as Mismatch, { papers, patientName: "Robin" })).toBe(
      "The clinic letter lists lisinopril 10 mg once daily, but the pharmacy printout does not. Should it be on that list?",
    );
  });

  it("gives each mismatch its own key", () => {
    expect(new Set(found.map(mismatchKey)).size).toBe(found.length);
  });

  it("writes a short question for the card, with no severity word and no advice", () => {
    const shorts = found.map((mismatch) => shortQuestionFor(mismatch, context));
    expect(shorts.sort()).toEqual(Object.values(SHORT).sort());
    for (const short of shorts) {
      expect(short.match(/\?/g)).toHaveLength(1);
      expect(short).not.toMatch(BANNED);
      expect(short.split(" ").length).toBeLessThanOrEqual(12);
    }
  });
});

describe("buildDisagreements", () => {
  const view = viewFor("clara");
  const items = buildDisagreements(view, "Stevie");

  it("makes one card per mismatch in the view, in the view's order", () => {
    expect(items.map((item) => item.key)).toEqual(view.mismatches.map(mismatchKey));
    expect(items.map((item) => item.medicine)).toEqual(["Metoprolol succinate", "Apixaban", "Aspirin"]);
  });

  it("marks exactly one differing line or placeholder on each side", () => {
    for (const item of items) {
      expect(item.sides.map((side) => side.paper.id)).toEqual([discharge.id, familyList.id]);
      for (const side of item.sides) {
        const marked = side.lines.filter((line) => line.differs).length + (side.notListed ? 1 : 0);
        expect(marked).toBe(1);
      }
    }
    const apixaban = items.find((item) => item.medicine === "Apixaban");
    expect(apixaban?.sides[1]?.notListed).toBe(true);
    const aspirin = items.find((item) => item.medicine === "Aspirin");
    // The discharge summary names aspirin, as stopped. So that line is shown, not a placeholder.
    expect(aspirin?.sides[0]?.notListed).toBe(false);
    expect(aspirin?.sides[0]?.lines.find((line) => line.differs)?.passage.text).toBe("Stopped: aspirin.");
  });

  it("keeps each excerpt to the one line that differs, and counts what it left out", () => {
    for (const item of items) {
      for (const side of item.sides) {
        expect(side.lines.length).toBe(side.notListed ? 0 : 1);
        expect(side.lines.every((line) => line.differs)).toBe(true);
        const medicineLines = side.paper.medicines.length + side.paper.stoppedMedicines.length;
        expect(side.otherLineCount).toBe(medicineLines - side.lines.length);
      }
    }
  });

  it("follows the rules when the papers change: no card is hard-coded", () => {
    const changed = PAPERS.map((paper) =>
      paper.id === familyList.id
        ? { ...paper, medicines: paper.medicines.map((m) => (m.ingredient === "metoprolol" ? { ...m, strengthMg: 25 } : m)) }
        : paper,
    );
    const fewer = buildDisagreements(viewFor("clara", undefined, changed), "Stevie");
    expect(fewer.map((item) => item.medicine)).toEqual(["Apixaban", "Aspirin"]);
  });

  it("gives Clara nothing when one of the two papers is hidden from her", () => {
    const sharing: SharingChoices = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [familyList.id] };
    expect(buildDisagreements(viewFor("clara", sharing), "Stevie")).toEqual([]);
    expect(buildDisagreements(viewFor("stevie", sharing), "Stevie")).toHaveLength(3);
  });
});

describe("papers that disagree, the screen", () => {
  it("shows one card per mismatch, each with two papers and one question", () => {
    renderApp("/home/disagree");
    const view = viewFor("clara");
    expect(screen.getByRole("heading", { level: 1, name: "Questions for the next visit" })).toBeTruthy();
    // The heading is the only line above the cards. Nothing under it repeats them.
    expect(screen.getByRole("heading", { level: 1 }).parentElement?.textContent).toBe("Questions for the next visit");
    expect(screen.getByText(`${view.coverage.papersRead} records read.`)).toBeTruthy();

    const cards = screen.getAllByRole("listitem").filter((item) => item.querySelector("[data-question]"));
    expect(cards).toHaveLength(view.mismatches.length);
    for (const card of cards) {
      const sides = Array.from(card.querySelectorAll("[data-side]"));
      expect(sides.map((side) => side.getAttribute("data-side"))).toEqual([discharge.id, familyList.id]);
      expect(card.querySelectorAll("[data-question]")).toHaveLength(1);
      expect(within(card).getAllByRole("button", { name: /^Copy/ })).toHaveLength(1);
      expect(within(card).getAllByRole("button", { name: /^Share/ })).toHaveLength(1);
      expect(within(card).getAllByRole("button", { name: /See the whole record/ })).toHaveLength(2);
      // The short names, whole, so no record's name is cut off.
      expect(card.textContent).toContain("Hospital discharge · 24 Nov 2026");
      expect(card.textContent).toContain("Family doctor's list · 12 Nov 2026");
      for (const side of sides) expect(side.querySelector(".truncate")).toBeNull();
      // Reading load: no line from the papers beyond what each says about this medicine.
      expect(card.textContent).not.toContain("Atorvastatin");
    }
    for (const [ingredient, short] of Object.entries(SHORT)) {
      const card = cards.find((item) => item.querySelector("[data-question]")?.textContent === short);
      expect(card).toBeTruthy();
      const says = Array.from((card as HTMLElement).querySelectorAll("[data-says]")).map((node) => node.textContent);
      expect(says).toEqual(SAYS[ingredient]);
    }
    expect(screen.getAllByText(NOT_LISTED)).toHaveLength(1);
    // The full question is not on screen. It is what Copy gives.
    for (const question of Object.values(EXPECTED)) expect(screen.queryByText(question)).toBeNull();

    const text = document.querySelector("main")?.textContent ?? "";
    expect(text).not.toMatch(BANNED);
    expect(screen.queryByRole("region", { name: "Only you can see this" })).toBeNull();
  });

  it("copies the question and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    renderApp("/home/disagree");
    const button = screen.getByRole("button", { name: "Copy the question about apixaban" });
    fireEvent.click(button);
    await waitFor(() => expect(button.getAttribute("aria-label")).toBe("Copied the question about apixaban"));
    expect(writeText).toHaveBeenCalledWith(EXPECTED.apixaban);
    expect(screen.getAllByRole("status").some((status) => status.textContent === "Copied")).toBe(true);
  });

  it("shares the full question through the phone's own share sheet", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share });
    renderApp("/home/disagree");
    // Icons only, with a spoken name on each.
    const card = screen.getByRole("region", { name: "Apixaban" });
    expect(within(card).getByRole("button", { name: "Copy the question about apixaban" }).textContent).toBe("");
    fireEvent.click(within(card).getByRole("button", { name: "Share the question about apixaban" }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: EXPECTED.apixaban }));
    await waitFor(() => expect(within(card).getByRole("status").textContent).toBe("Shared"));
  });

  it("copies instead where there is no share sheet, and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: { writeText } });
    renderApp("/home/disagree");
    fireEvent.click(screen.getByRole("button", { name: "Share the question about aspirin" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(EXPECTED.aspirin));
    const card = screen.getByRole("region", { name: "Aspirin" });
    await waitFor(() => expect(within(card).getByRole("status").textContent).toBe("Copied"));
  });

  it("takes a good or bad response", () => {
    renderApp("/home/disagree");
    fireEvent.click(screen.getByRole("button", { name: "Bad response" }));
    // A bad response asks what was wrong first. It counts once it is sent.
    fireEvent.click(within(screen.getByRole("dialog", { name: "What was wrong?" })).getByRole("button", { name: "Send" }));
    expect(screen.getByRole("button", { name: "Bad response" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Thanks. Nothing in the space changed.")).toBeTruthy();
  });

  it("as Stevie with a paper hidden, keeps her private note. Clara then sees no cards", () => {
    const sharing: SharingChoices = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [familyList.id] };
    renderApp("/home/disagree", { viewerId: "stevie", sharing });
    expect(screen.getByRole("region", { name: "Only you can see this" })).toBeTruthy();
    expect(document.querySelectorAll("[data-question]")).toHaveLength(3);
    expect(screen.getByRole("heading", { level: 1 }).parentElement?.textContent).toBe("Questions for the next visit");
    cleanup();

    renderApp("/home/disagree", { viewerId: "clara", sharing });
    expect(document.querySelectorAll("[data-question]")).toHaveLength(0);
    expect(screen.queryByRole("region", { name: "Only you can see this" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).parentElement?.textContent).toBe(
      "Questions for the next visitNo questions yet. We only compare records that were added and could be read. Stevie may keep some private.",
    );
    expect(document.body.textContent).not.toContain(familyList.title);
  });
});

describe("tour and explain copy for screens 10 and 11", () => {
  it("lands step 5 on the disagree screen and step 6 on up to speed", () => {
    expect(TOUR_STEPS[4]?.route).toBe("/home/disagree");
    expect(TOUR_STEPS[5]?.route).toBe("/home/up-to-speed");
  });

  it("names the decisions, in one sentence", () => {
    const decisions = (path: string) => explainFor(path).decisions;
    expect(explainFor("/home/disagree").title).toBe("Questions for the next visit");
    expect(decisions("/home/disagree")).toEqual(["ai-reads-rules-compare", "no-severity-no-advice", "compares-records"]);
    expect(explainFor("/home/up-to-speed").title).toBe("Get someone up to date");
    expect(decisions("/home/up-to-speed")).toEqual(["page-behind-every-fact", "shown-on-your-phone", "nothing-sent"]);
    for (const key of ["home/disagree", "home/up-to-speed"]) {
      expect(EXPLAIN[key]?.text).toMatch(/^[^.]*\.$/);
    }
  });
});
