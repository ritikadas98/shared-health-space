import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { PRIVATE_SENTENCE } from "../src/components/CoverageLine";
import { TOUR_STEPS } from "../src/content/tour";
import { PAPER_SHORT_NAMES } from "../src/content/words";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID, SPACE_STARTER_ID } from "../src/data/people";
import { peopleInSpace } from "../src/lib/space";
import { buildGlance } from "../src/lib/glance";
import { HEADER_PASSAGE_ID, buildSummary, chipLines } from "../src/lib/summary";
import type { Cite } from "../src/lib/summary";
import type { SourceRef } from "../src/lib/types";
import { defaultSharing, getView } from "../src/lib/visibility";
import { StoryProvider } from "../src/state/story";
import { initialStory } from "../src/state/storyReducer";
import type { StoryState } from "../src/state/storyReducer";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function renderApp(path: string, story: Partial<StoryState> = {}) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoryProvider initial={{ ...initialStory(), ...story }}>
        <App />
      </StoryProvider>
    </MemoryRouter>,
  );
}

function viewFor(viewerId: "clara" | "stevie", sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID)) {
  return getView({ papers: PAPERS, sharing, viewerId, ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
}

/** The text a source points at: a passage, or the paper's issuer for a header source. */
function citedText(source: SourceRef): string {
  const paper = getPaper(source.paperId);
  if (source.passageId === HEADER_PASSAGE_ID) return paper.source;
  const passage = paper.passages.find((entry) => entry.id === source.passageId);
  if (!passage) throw new Error(`No passage ${source.passageId}`);
  return passage.text;
}

/** The four section headers, in reading order. Only one section is open at a time. */
const SECTIONS = [/^Conditions/, /^Prescribed medicines/, /^Recent events/, /^Care team and places/] as const;
const MEDICINES = SECTIONS[1];

/** Opens one section, which folds the others. Leaves it alone when it is already open. */
function openSection(name: RegExp) {
  const header = screen.getByRole("button", { name });
  if (header.getAttribute("aria-expanded") !== "true") fireEvent.click(header);
}

/**
 * Where each chip sits, in reading order: the one in "At a glance" (no
 * section), then each section's chips. Opens the sections one at a time.
 * `local` is the chip's place among the chips on screen while its section is open.
 */
function chipPlaces(): { section: RegExp | null; local: number; text: string }[] {
  const glance = within(screen.getByRole("region", { name: "At a glance" })).queryAllByRole("button", { name: CHIP });
  const places: { section: RegExp | null; local: number; text: string }[] = glance.map((chip, local) => ({
    section: null,
    local,
    text: chip.textContent ?? "",
  }));
  for (const section of SECTIONS) {
    openSection(section);
    screen.getAllByRole("button", { name: CHIP }).forEach((chip, local) => {
      if (local >= glance.length) places.push({ section, local, text: chip.textContent ?? "" });
    });
  }
  return places;
}

const therapy = getPaper(PAPER_IDS.therapyNote);

const CHIP = /^Sources? for /;

/** Every chip on the summary screen, in reading order: the one in "At a glance", then one per line. */
function chipGroups(viewerId: "clara" | "stevie" = "clara"): Cite[][] {
  const view = viewFor(viewerId);
  const glance = buildGlance(view).changed?.cites ?? [];
  return [...(glance.length > 0 ? [glance] : []), ...chipLines(buildSummary(view)).map((line) => line.cites)];
}

describe("buildSummary", () => {
  const view = viewFor("clara");
  const summary = buildSummary(view);

  it("cites every paper fact the view holds, and nothing else", () => {
    const expected = [
      ...view.papers.flatMap((paper) => [
        ...paper.conditions,
        ...paper.events,
        ...paper.labs,
        ...paper.stoppedMedicines,
        { source: { paperId: paper.id, passageId: HEADER_PASSAGE_ID } },
      ]),
      ...view.medicines.filter((medicine) => medicine.source !== null),
    ].map((fact) => `${fact.source?.paperId}/${fact.source?.passageId}`);
    const cited = summary.cites.map((cite) => `${cite.source.paperId}/${cite.source.passageId}`);
    expect([...cited].sort()).toEqual([...expected].sort());
  });

  it("numbers papers in reading order, one number per paper", () => {
    const firstSeen: string[] = [];
    for (const cite of summary.cites) {
      if (!firstSeen.includes(cite.source.paperId)) firstSeen.push(cite.source.paperId);
      expect(cite.number).toBe(firstSeen.indexOf(cite.source.paperId) + 1);
      expect(cite.paperTitle).toBe(getPaper(cite.source.paperId).title);
    }
    expect(firstSeen.length).toBe(view.papers.length);
  });

  it("keeps both doses when papers differ, and picks neither", () => {
    const metoprolol = summary.medicines.find((row) => row.name === "Metoprolol succinate");
    expect(metoprolol?.doses.map((dose) => dose.strengthMg).sort()).toEqual([25, 50]);
  });

  it("puts the brand a paper used beside the ingredient", () => {
    expect(summary.medicines.find((row) => row.name === "Atorvastatin")?.brandNames).toEqual(["Lipitor"]);
  });

  it("lists a medicine from a hidden paper with no chip", () => {
    const sertraline = summary.medicines.find((row) => row.name === "Sertraline");
    expect(sertraline?.doses).toHaveLength(1);
    expect(sertraline?.doses[0]?.cites).toEqual([]);
  });

  it("leaves out a family item about a medicine the patient hid", () => {
    const sharing = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenIngredients: ["aspirin"] };
    const clara = viewFor("clara", sharing);
    expect(clara.familyItems.map((item) => item.ingredient)).toEqual(["acetaminophen"]);
    expect(JSON.stringify(buildSummary(clara)).toLowerCase()).not.toContain("aspirin");
    expect(viewFor("stevie", sharing).familyItems).toHaveLength(FAMILY_ITEMS.length);
  });
});

describe("the summary, as Clara", () => {
  it("has the heading, the paper count from the view, and the four section labels", () => {
    renderApp("/home");
    const view = viewFor("clara");
    expect(screen.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeTruthy();
    expect(screen.getByText(new RegExp(`^Updated from ${view.papers.length} records\\.`))).toBeTruthy();
    const sections = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent ?? "");
    for (const label of ["Conditions", "Prescribed medicines", "Recent events", "Care team and places"]) {
      expect(sections.some((text) => text.startsWith(label)), label).toBe(true);
    }
    expect(document.body.textContent?.toLowerCase()).not.toContain("current medicines");
  });

  it("leads with At a glance: what changed, what to ask, who is helping", () => {
    renderApp("/home", { accepted: true, invite: "opened" });
    const view = viewFor("clara");
    const glance = within(screen.getByRole("region", { name: "At a glance" }));
    const lines = glance.getAllByRole("listitem");
    expect(lines).toHaveLength(3);
    expect(lines[0]?.textContent).toContain("Back from hospital on 24 Nov. The hospital started a new blood thinner.");
    expect(lines[1]?.textContent).toContain(`${view.mismatches.length} questions for Stevie's next visit`);
    expect(lines[1]?.textContent).toContain("Two records say different things");
    expect(lines[2]?.textContent).toContain("Clara and Sam are helping");
    // What changed has the paper behind it, like every other line.
    expect(glance.getAllByRole("button", { name: CHIP })).toHaveLength(1);
  });

  it("says nothing in At a glance that the view does not hold", () => {
    // With the family doctor's list hidden the rules find no mismatch, so no question and no "new" medicine.
    const sharing = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [PAPER_IDS.familyDoctorList] };
    const view = viewFor("clara", sharing);
    expect(buildGlance(view)).toMatchObject({ questionCount: 0, changed: { text: "Back from hospital on 24 Nov." } });
    renderApp("/home", { sharing });
    const glance = screen.getByRole("region", { name: "At a glance" });
    expect(glance.textContent).not.toMatch(/question|blood thinner/);
    expect(screen.queryByRole("link", { name: "See the questions" })).toBeNull();

    // With the discharge summary hidden, nothing is said about the hospital at all.
    const noDischarge = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [PAPER_IDS.dischargeSummary] };
    expect(buildGlance(viewFor("clara", noDischarge)).changed).toBeNull();
  });

  it("folds every section by default, with a short count on each header", () => {
    renderApp("/home");
    const summary = buildSummary(viewFor("clara"));
    const counts: [RegExp, string][] = [
      [/^Conditions/, `${summary.conditions.length} conditions`],
      [/^Prescribed medicines/, `${summary.medicines.length} medicines`],
      [/^Recent events/, `${summary.events.length} entries`],
      [/^Care team and places/, `${summary.doctors.length} places`],
    ];
    for (const [name, count] of counts) {
      const header = screen.getByRole("button", { name });
      expect(header.getAttribute("aria-expanded")).toBe("false");
      expect(header.textContent).toContain(count);
    }
    fireEvent.click(screen.getByRole("button", { name: /^Prescribed medicines/ }));
    expect(screen.getByRole("button", { name: /^Prescribed medicines/ }).getAttribute("aria-expanded")).toBe("true");
    // One at a time: opening a second section folds the first, and tapping the open one folds it.
    fireEvent.click(screen.getByRole("button", { name: /^Conditions/ }));
    expect(screen.getByRole("button", { name: /^Conditions/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: /^Prescribed medicines/ }).getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: /^Conditions/ }));
    expect(screen.queryAllByRole("button", { expanded: true }).filter((button) => button.getAttribute("aria-controls"))).toHaveLength(0);
    expect(document.body.textContent).not.toContain("Tap a number");
  });

  it("puts one chip on each line, with the count of papers behind it", () => {
    const groups = chipGroups();
    renderApp("/home");
    // Section by section: each one's chips are counted while it is open.
    const chips = chipPlaces();
    expect(chips).toHaveLength(groups.length);
    groups.forEach((group, index) => {
      const text = chips[index]?.text ?? "";
      expect(text).toContain(group.length === 1 ? ": 1 record" : `: ${group.length} records`);
    });
    openSection(MEDICINES);
    const apixaban = screen.getByRole("button", { name: "Sources for apixaban 5 mg twice daily: 3 records" });
    expect(apixaban.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("draws each fact in a section as one row: the value, the papers under it, a teal paper mark", () => {
    renderApp("/home");
    openSection(MEDICINES);
    const row = screen.getByRole("button", { name: "Sources for apixaban 5 mg twice daily: 3 records" });
    expect(row.textContent).toBe("5 mg, twice dailySources for apixaban 5 mg twice daily: 3 records");
    expect(row.querySelector("svg.text-accent")).toBeTruthy();
    expect(row.closest("li")?.textContent).toBe(row.textContent);
    // What is said in a sentence, not listed, keeps its chip.
    const glance = within(screen.getByRole("region", { name: "At a glance" })).getByRole("button", { name: CHIP });
    expect(glance.querySelector("svg")).toBeNull();
  });

  it("every fact opens the right paper with the right passage highlighted, through its chip", () => {
    const { cites } = buildSummary(viewFor("clara"));
    const groups = chipGroups();
    expect(cites.length).toBeGreaterThan(10);
    // Every cite of the summary sits behind exactly one chip.
    expect(groups.flat().length).toBe(cites.length + 1);
    renderApp("/home");
    const places = chipPlaces();
    expect(places).toHaveLength(groups.length);

    let opened = 0;
    groups.forEach((group, index) => {
      group.forEach((cite, place) => {
        // One section at a time: open the chip's own section, check its facts, then move to the next.
        const at = places[index];
        if (!at) throw new Error(`No chip ${index}`);
        if (at.section) openSection(at.section);
        const chip = screen.getAllByRole("button", { name: CHIP })[at.local];
        if (!chip) throw new Error(`No chip ${index}`);
        fireEvent.click(chip);
        if (group.length > 1) {
          // Several papers: the chip opens a list, one entry per paper, in order.
          const options = within(screen.getByRole("dialog")).getAllByRole("listitem");
          expect(options).toHaveLength(group.length);
          const option = options[place];
          if (!option) throw new Error(`No paper ${place} behind chip ${index}`);
          expect(option.textContent).toContain(PAPER_SHORT_NAMES[cite.source.paperId] ?? cite.paperTitle);
          fireEvent.click(within(option).getByRole("button"));
        }

        expect(screen.getByRole("heading", { level: 1, name: "Where this came from" })).toBeTruthy();
        const paper = screen.getByRole("article", { name: getPaper(cite.source.paperId).title });
        const marks = paper.querySelectorAll("mark");
        expect(marks).toHaveLength(1);
        expect(marks[0]?.textContent).toContain(citedText(cite.source));
        opened += 1;

        fireEvent.click(screen.getByRole("button", { name: "Back" }));
        expect(screen.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeTruthy();
      });
    });
    expect(opened).toBe(cites.length + 1);
  });

  it("shows family items as family-reported, with no chip", () => {
    renderApp("/home");
    openSection(MEDICINES);
    const stopped = screen.getByText("Stopped, says Clara");
    expect(stopped.className).toContain("border-dashed");
    expect(stopped.className).toContain("person-clara");
    const aspirinRow = stopped.closest("li");
    expect(aspirinRow?.textContent).toContain("Aspirin");

    const noPaper = screen.getByText("Not in a record");
    expect(noPaper.className).toContain("person-clara");
    const row = noPaper.closest("li");
    if (!row) throw new Error("No acetaminophen row");
    expect(row.textContent).toContain("Acetaminophen");
    expect(row.textContent).toContain("Taken from the drugstore, says Clara");
    expect(within(row).queryByRole("button")).toBeNull();
  });

  it("with the therapy note hidden, shows no trace of it, and sertraline with no chip", () => {
    const sharing = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [PAPER_IDS.therapyNote] };
    renderApp("/home", { sharing });
    openSection(MEDICINES);
    const text = document.body.textContent ?? "";
    for (const trace of [therapy.title, therapy.source, ...therapy.passages.map((passage) => passage.text)]) {
      expect(text).not.toContain(trace);
    }
    expect(document.body.innerHTML).not.toContain(PAPER_IDS.therapyNote);
    expect(screen.queryByRole("button", { name: new RegExp(therapy.title) })).toBeNull();

    const sertraline = screen.getByText("Sertraline").closest("li");
    if (!sertraline) throw new Error("No sertraline row");
    expect(sertraline.textContent).toContain("50 mg, once daily");
    expect(within(sertraline).queryByRole("button")).toBeNull();
    expect(text).toContain(PRIVATE_SENTENCE);
  });

  it("links the mismatch card and the action rows", () => {
    renderApp("/home");
    const count = viewFor("clara").mismatches.length;
    expect(screen.getByText(`${count} questions for Stevie's next visit`)).toBeTruthy();
    expect(screen.getByText("Two records say different things")).toBeTruthy();
    expect(screen.getByRole("link", { name: "See the questions" }).getAttribute("href")).toBe("/home/disagree");
    // Calm by design: the entry leads with what to do, with no word of alarm.
    expect(document.querySelector("main")?.textContent).not.toMatch(/disagree|warning|urgent|problem/i);
    const hrefs = within(screen.getByRole("navigation", { name: "More from this summary" }))
      .getAllByRole("link")
      .map((link) => [link.textContent?.replace(/(.)([A-Z])/, "$1|$2").split("|")[0], link.getAttribute("href")]);
    expect(hrefs).toEqual([
      ["Get someone up to date", "/home/up-to-speed"],
      ["What changed", "/home/changes"],
      ["Ask about this", "/chats"],
    ]);
    expect(screen.queryByText("Only you can see this")).toBeNull();
  });

  it("records a good or bad response", () => {
    renderApp("/home");
    fireEvent.click(screen.getByRole("button", { name: "Bad response" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "What was wrong?" })).getByRole("button", { name: "Send" }));
    expect(screen.getByRole("button", { name: "Bad response" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("the summary, as Stevie", () => {
  it("shows everything, with a chip for sertraline and the therapy practice", () => {
    renderApp("/home", { viewerId: "stevie", accepted: true });
    expect(screen.getByRole("heading", { level: 1, name: "Your summary" })).toBeTruthy();
    openSection(MEDICINES);
    const sertraline = screen.getByText("Sertraline").closest("li");
    if (!sertraline) throw new Error("No sertraline row");
    expect(within(sertraline).getByRole("button", { name: new RegExp(`1 record · ${therapy.title}$`) })).toBeTruthy();
    expect(screen.getByText("3 questions for your next visit")).toBeTruthy();
    openSection(SECTIONS[3]);
    const practice = screen.getByText(therapy.source);
    expect(practice.closest("[hidden]")).toBeNull();
    expect(within(practice.closest("li") ?? practice).getByRole("button", { name: CHIP })).toBeTruthy();
  });

  it("gives her a private note when a hidden paper is part of a mismatch", () => {
    const sharing = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [PAPER_IDS.familyDoctorList] };
    renderApp("/home", { viewerId: "stevie", accepted: true, sharing });
    const expected = viewFor("stevie", sharing).privateNotes.length;
    expect(expected).toBeGreaterThan(0);
    const note = screen.getByRole("region", { name: "Only you can see this" });
    expect(within(note).getAllByRole("listitem")).toHaveLength(expected);
  });
});

describe("the source view", () => {
  it("does not open a paper that is not shared with the viewer, or name it", () => {
    renderApp(`/home/source/${PAPER_IDS.therapyNote}/th-sertraline`);
    expect(screen.getByText("This record is not shared with you")).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
    expect(document.body.textContent).not.toContain(therapy.title);
    expect(document.body.textContent).not.toContain("sertraline");
  });

  it("is where tour step 4 lands: the metoprolol line on the discharge summary", () => {
    expect(TOUR_STEPS[2]?.route).toBe("/home");
    const route = TOUR_STEPS[3]?.route ?? "";
    expect(route).toBe(`/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol`);
    renderApp(route);
    expect(document.querySelector("mark")?.textContent).toContain(
      citedText({ paperId: PAPER_IDS.dischargeSummary, passageId: "ds-metoprolol" }),
    );
  });
});

describe("the source view, folded to the cited line", () => {
  it("shows the cited line alone, and the rest of the paper on request", () => {
    renderApp(`/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol`);
    const main = within(screen.getByRole("main"));
    expect(main.getByText("Metoprolol succinate 25 mg, once daily.")).toBeTruthy();
    expect(main.queryByText("Apixaban 5 mg, twice daily.")).toBeNull();
    expect(main.getByText(/^\d+ more lines$/)).toBeTruthy();
    fireEvent.click(main.getByRole("button", { name: "See the whole record" }));
    expect(main.getByText("Apixaban 5 mg, twice daily.")).toBeTruthy();
    expect(main.getByText("Metoprolol succinate 25 mg, once daily.").closest("[data-cited]")).toBeTruthy();
    expect(main.queryByRole("button", { name: "See the whole record" })).toBeNull();
  });
});

describe("who is in the space", () => {
  const base = { people: PEOPLE, ownerId: SPACE_OWNER_ID, starterId: SPACE_STARTER_ID, sharing: defaultSharing(PEOPLE, SPACE_OWNER_ID) };

  it("is the helper alone until the patient accepts, then all three", () => {
    expect(peopleInSpace({ ...base, accepted: false }).map((person) => person.id)).toEqual(["clara"]);
    expect(peopleInSpace({ ...base, accepted: true }).map((person) => person.id)).toEqual(["stevie", "clara", "sam"]);
  });

  it("drops a removed person", () => {
    const sharing = { ...base.sharing, byPerson: { clara: base.sharing.byPerson.clara } };
    expect(peopleInSpace({ ...base, sharing, accepted: true }).map((person) => person.id)).toEqual(["stevie", "clara"]);
  });

  it("shows on the space switcher: Clara and a pending hint, then everyone", () => {
    renderApp("/home");
    const before = screen.getByRole("button", { name: /Stevie's health/ });
    expect(before.textContent).toContain("In this space: Clara");
    expect(before.textContent).not.toContain("Stevie,");
    expect(before.textContent).toContain("Invite pending");
    cleanup();

    renderApp("/home", { accepted: true, invite: "opened" });
    const after = screen.getByRole("button", { name: /Stevie's health/ });
    expect(after.textContent).toContain("In this space: Stevie, Clara, Sam");
    expect(after.textContent).not.toContain("Invite pending");
  });
});
