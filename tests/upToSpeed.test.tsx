import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { PRIVATE_SENTENCE } from "../src/components/CoverageLine";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID, getPerson } from "../src/data/people";
import { mismatchKey, questionFor } from "../src/lib/questions";
import { buildSummary } from "../src/lib/summary";
import type { SharingChoices } from "../src/lib/types";
import { READERS, buildUpToSpeed, factIdsOf } from "../src/lib/upToSpeed";
import type { Reader, SpeedCard } from "../src/lib/upToSpeed";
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
      <StoryProvider initial={{ ...initialStory(), accepted: true, ...story }}>
        <App />
      </StoryProvider>
    </MemoryRouter>,
  );
}

function viewFor(viewerId: "clara" | "stevie", sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID)) {
  return getView({ papers: PAPERS, sharing, viewerId, ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
}

const context = { patientName: "Stevie", nameOf: (id: Parameters<typeof getPerson>[0]) => getPerson(id).firstName };
const cardsFor = (reader: Reader, view = viewFor("clara")) => buildUpToSpeed(view, reader, context);
const allText = (cards: SpeedCard[]) =>
  cards
    .flatMap((card) => [
      card.title,
      card.note ?? "",
      ...card.items.flatMap((item) => [item.heading ?? "", ...item.lines.map((line) => line.text), ...item.tags.map((tag) => tag.label ?? "")]),
    ])
    .join("\n");

describe("buildUpToSpeed", () => {
  const view = viewFor("clara");
  const summary = buildSummary(view);

  it("gives all three readers the same set of facts (E8)", () => {
    const [doctor, caregiver, family] = READERS.map((reader) => factIdsOf(cardsFor(reader)));
    expect(doctor?.length).toBeGreaterThan(0);
    expect(caregiver).toEqual(doctor);
    expect(family).toEqual(doctor);
  });

  it("covers every fact on the summary and every mismatch in the view", () => {
    const ids = factIdsOf(cardsFor("doctor"));
    const count = (prefix: string) => ids.filter((id) => id.startsWith(prefix)).length;
    expect(count("condition:")).toBe(summary.conditions.length);
    expect(count("dose:")).toBe(summary.medicines.flatMap((row) => row.doses).length);
    expect(count("stopped:")).toBe(summary.medicines.filter((row) => row.stoppedOn.length > 0).length);
    expect(count("family:")).toBe(view.familyItems.length);
    expect(count("event:")).toBe(summary.events.length);
    expect(count("place:")).toBe(summary.doctors.length);
    expect(ids.filter((id) => id.startsWith("question:"))).toEqual(view.mismatches.map((m) => `question:${mismatchKey(m)}`).sort());
  });

  it("keeps the same facts for every reader when the view changes", () => {
    const sharing: SharingChoices = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [PAPER_IDS.familyDoctorList] };
    for (const changed of [viewFor("clara", sharing), viewFor("stevie", sharing)]) {
      const [doctor, caregiver, family] = READERS.map((reader) => factIdsOf(cardsFor(reader, changed)));
      expect(caregiver).toEqual(doctor);
      expect(family).toEqual(doctor);
    }
    // With the family doctor's list hidden from her, Clara gets no questions from it.
    expect(factIdsOf(cardsFor("doctor", viewFor("clara", sharing))).some((id) => id.startsWith("question:"))).toBe(false);
  });

  it("orders and names the cards for each reader", () => {
    expect(cardsFor("doctor").map((card) => card.title)).toEqual([
      "Prescribed medicines and doses",
      "Not prescribed. Said by family",
      "Conditions",
      "Recent hospital stay and results",
      "Open questions",
      "Care team and places",
    ]);
    expect(cardsFor("caregiver").map((card) => card.title)).toEqual([
      "What is prescribed each day",
      "Not prescribed. Said by family",
      "What changed recently",
      "Questions for the doctor or pharmacist",
      "Stevie's conditions",
      "Which clinics to call",
    ]);
    expect(cardsFor("family").map((card) => card.title)).toEqual([
      "What happened recently",
      "What is coming up",
      "Stevie's health in short",
    ]);
  });

  it("makes the family view the shortest", () => {
    const length = (reader: Reader) => cardsFor(reader).flatMap((card) => card.items).length;
    expect(length("family")).toBeLessThan(length("caregiver"));
    expect(length("family")).toBeLessThan(length("doctor"));
  });

  it("never says taken in the caregiver view, and says prescribed", () => {
    const text = allText(cardsFor("caregiver"));
    expect(text).not.toMatch(/\btaken\b/i);
    expect(text).not.toMatch(/\btakes\b/i);
    expect(text).toMatch(/prescribed/i);
    for (const reader of READERS) expect(allText(cardsFor(reader))).not.toMatch(/\btaken\b/i);
  });

  it("shows what the family said as family-reported, with no chip", () => {
    for (const reader of READERS) {
      const items = cardsFor(reader).flatMap((card) => card.items);
      const aspirin = items.find((item) => item.tags.some((tag) => tag.label === "Stopped, says Clara"));
      expect(aspirin, reader).toBeDefined();
      const painkiller = items.find((item) => item.heading === "Acetaminophen");
      expect(painkiller?.tags).toEqual([{ kind: "no-paper", by: "clara" }]);
      expect(painkiller?.lines.flatMap((line) => line.cites)).toEqual([]);
    }
  });

  it("keeps medical terms for the doctor and plain words for the caregiver", () => {
    expect(allText(cardsFor("doctor"))).toContain("25 mg, once daily");
    expect(allText(cardsFor("doctor"))).toContain("Atrial fibrillation");
    expect(allText(cardsFor("caregiver"))).toContain("25 mg, once a day");
    expect(allText(cardsFor("caregiver"))).toContain("An irregular heartbeat (atrial fibrillation)");
  });

  it("carries the three questions from the mismatches, and the follow-up as coming up", () => {
    const questions = view.mismatches.map((m) => questionFor(m, { papers: view.papers, patientName: "Stevie" }));
    for (const reader of ["doctor", "caregiver"] as const) {
      const card = cardsFor(reader).find((entry) => entry.id === "questions");
      expect(card?.items.map((item) => item.lines[0]?.text)).toEqual(questions);
    }
    const comingUp = cardsFor("family").find((card) => card.id === "coming-up");
    expect(comingUp?.items[0]?.lines[0]?.text).toBe("Follow up with the heart doctor within two weeks");
    expect(comingUp?.items[1]?.lines[0]?.text).toContain("3 questions are ready for the doctor or pharmacist");
  });

  it("puts a source chip on every paper fact, using the summary's numbers", () => {
    const numbers = new Map(summary.cites.map((cite) => [cite.source.paperId, cite.number]));
    for (const reader of READERS) {
      for (const item of cardsFor(reader).flatMap((card) => card.items)) {
        const cites = item.lines.flatMap((line) => line.cites);
        for (const cite of cites) expect(cite.number).toBe(numbers.get(cite.source.paperId));
        // Only what the family said, and a medicine from a paper not shared with Clara, go without a chip.
        if (cites.length === 0) {
          const familyOnly = item.factIds.every((id) => id.startsWith("family:"));
          const noSource = item.key === "medicine:sertraline|";
          expect(familyOnly || noSource, `${reader}: ${item.key}`).toBe(true);
        }
      }
    }
  });

  it("uses no severity word and no banned wording", () => {
    for (const reader of READERS) {
      const text = allText(cardsFor(reader));
      expect(text).not.toMatch(/\b(severe|urgent|critical|warning|danger\w*|safe\w*|normal|abnormal|all clear)\b/i);
      expect(text).not.toContain("\u2014");
    }
  });
});

describe("get someone up to speed, the screen", () => {
  it("asks who is reading, with three choices", () => {
    renderApp("/home/up-to-speed");
    expect(screen.getByRole("heading", { level: 1, name: "Who are you getting up to speed?" })).toBeTruthy();
    const main = within(screen.getByRole("main"));
    expect(main.getByRole("link", { name: /^A new doctor/ })).toBeTruthy();
    expect(main.getByRole("link", { name: /^A new caregiver \(Sam, visiting\)/ })).toBeTruthy();
    expect(main.getByRole("link", { name: /^Family catching up/ })).toBeTruthy();
    expect(main.getByText("Shown on your phone. Nothing is sent.")).toBeTruthy();
    expect(main.getByRole("link", { name: "Back to the summary" }).getAttribute("href")).toBe("/home");
  });

  it.each(READERS)("walks the %s cards to the recap, with chips and the coverage line on each", (reader) => {
    renderApp("/home/up-to-speed");
    const main = within(screen.getByRole("main"));
    const labels = { doctor: /^A new doctor/, caregiver: /^A new caregiver/, family: /^Family catching up/ };
    fireEvent.click(main.getByRole("link", { name: labels[reader] }));

    const cards = cardsFor(reader);
    const next = () => within(screen.getByRole("navigation", { name: "Cards" })).getByRole("button", { name: "Next card" });
    for (const card of cards) {
      expect(main.getByRole("heading", { level: 1, name: card.title })).toBeTruthy();
      // What the family said is on no paper, so that one card has no chip (D32).
      const chips = main.queryAllByRole("button", { name: /^Sources? for / });
      if (card.id === "family") expect(chips).toHaveLength(0);
      else expect(chips.length).toBeGreaterThan(0);
      expect(main.getByText(PRIVATE_SENTENCE, { exact: false })).toBeTruthy();
      expect(main.getByText("Shown on your phone. Nothing is sent.")).toBeTruthy();
      fireEvent.click(next());
    }
    expect(main.getByRole("heading", { level: 1, name: "What you just saw" })).toBeTruthy();
    expect(main.getAllByRole("listitem").length).toBeGreaterThanOrEqual(4);
    expect(next().hasAttribute("disabled")).toBe(true);
  });

  it("moves with the arrow keys, and stops at both ends", () => {
    renderApp("/home/up-to-speed?reader=family");
    const titles = cardsFor("family").map((card) => card.title);
    const title = () => screen.getByRole("heading", { level: 1 }).textContent;
    expect(title()).toBe(titles[0]);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(title()).toBe(titles[0]);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(title()).toBe(titles[1]);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(title()).toBe(titles[0]);
    for (let step = 0; step < 6; step += 1) fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(title()).toBe("What you just saw");
  });

  it("turns the card on a sideways swipe, not on a scroll", () => {
    renderApp("/home/up-to-speed?reader=family");
    const titles = cardsFor("family").map((card) => card.title);
    const surface = screen.getByRole("heading", { level: 1 });
    const swipe = (from: [number, number], to: [number, number]) => {
      fireEvent.touchStart(surface, { touches: [{ clientX: from[0], clientY: from[1] }] });
      fireEvent.touchEnd(surface, { changedTouches: [{ clientX: to[0], clientY: to[1] }] });
    };
    swipe([200, 300], [190, 80]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(titles[0]);
    swipe([300, 300], [120, 310]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(titles[1]);
  });

  it("the recap ends the tour: explore the rest goes home with no tour bar", () => {
    const last = cardsFor("doctor").length + 1;
    renderApp(`/home/up-to-speed?reader=doctor&card=${last}`, { tourStep: 6 });
    expect(screen.getByRole("region", { name: "Guided tour" }).textContent).toContain("Step 6 of 6");
    fireEvent.click(screen.getByRole("button", { name: "Explore the rest" }));
    expect(screen.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Guided tour" })).toBeNull();
  });

  it("on the tour, Finish tour goes from the first card to the recap, and then ends the tour", () => {
    renderApp("/home/up-to-speed?reader=caregiver", { tourStep: 6 });
    const tour = () => within(screen.getByRole("region", { name: "Guided tour" }));
    fireEvent.click(tour().getByRole("button", { name: "Finish tour" }));
    expect(screen.getByRole("heading", { level: 1, name: "What you just saw" })).toBeTruthy();
    expect(within(screen.getByRole("main")).getAllByRole("listitem")).toHaveLength(5);
    fireEvent.click(tour().getByRole("button", { name: "Finish tour" }));
    expect(screen.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Guided tour" })).toBeNull();
  });

  it("the recap can restart the story", () => {
    const last = cardsFor("family").length + 1;
    renderApp(`/home/up-to-speed?reader=family&card=${last}`, { tourStep: 6 });
    fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Restart story" }));
    expect(screen.getByRole("heading", { name: "Shared health space" })).toBeTruthy();
  });

  it("shows the caregiver the family's word as the family's word", () => {
    renderApp("/home/up-to-speed?reader=caregiver");
    const main = within(screen.getByRole("main"));
    expect(main.getByRole("heading", { level: 1, name: "What is prescribed each day" })).toBeTruthy();
    expect(main.getByText("Stopped, says Clara")).toBeTruthy();
    fireEvent.click(main.getByRole("button", { name: "Next card" }));
    expect(main.getByText("Acetaminophen")).toBeTruthy();
    expect(main.getByText("No paper")).toBeTruthy();
  });
});
