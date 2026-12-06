import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { explainFor } from "../src/content/explain";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import { explainRecord, lastFullList } from "../src/lib/recordExplained";
import type { SharingChoices } from "../src/lib/types";
import { defaultSharing, getView } from "../src/lib/visibility";
import { StoryProvider } from "../src/state/story";
import { initialStory } from "../src/state/storyReducer";
import type { StoryState } from "../src/state/storyReducer";

// The Records tab, the one record view, and adding a record (screens 5 to 7).
// The flow walks the handwritten prescription that is already in the space:
// it adds no record and changes no count.

afterEach(cleanup);

const rx = getPaper(PAPER_IDS.handwrittenPrescription);
const therapy = getPaper(PAPER_IDS.therapyNote);
const discharge = getPaper(PAPER_IDS.dischargeSummary);
const START = { accepted: true, invite: "opened" } as const;
const RX_ROUTE = `/records/${rx.id}`;

function renderApp(path: string, story: Partial<StoryState> = {}) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoryProvider initial={{ ...initialStory(), ...START, ...story }}>
        <App />
      </StoryProvider>
    </MemoryRouter>,
  );
}

function viewFor(viewerId: "clara" | "stevie", sharing: SharingChoices = defaultSharing(PEOPLE, SPACE_OWNER_ID)) {
  return getView({ papers: PAPERS, sharing, viewerId, ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
}

const main = () => within(screen.getByRole("main"));

describe("the Records tab", () => {
  it("lists the records the viewer may see, each with its place and date, and one button to add", () => {
    renderApp("/records");
    const view = viewFor("clara");
    expect(main().getByRole("heading", { level: 1, name: "Records" })).toBeTruthy();
    const rows = within(main().getByRole("list", { name: "Records" })).getAllByRole("link");
    expect(rows.map((row) => row.getAttribute("href"))).toEqual(view.papers.map((paper) => `/records/${paper.id}`));
    expect(rows[0]?.textContent).toBe(`${discharge.title}${discharge.source} · 24 Nov 2026`);
    expect(main().getAllByRole("button", { name: "Add a record" })).toHaveLength(1);
    expect(main().getByText(/The patient may keep some records private\.$/)).toBeTruthy();
    // The tab stays lit on every screen inside it.
    expect(screen.getByRole("link", { name: "Records" }).getAttribute("aria-current")).toBe("page");
  });

  it("never lists a record that is hidden from Clara", () => {
    renderApp("/records");
    expect(document.body.textContent).not.toContain(therapy.title);
    expect(document.body.textContent).not.toContain(therapy.source);
    cleanup();

    const sharing = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [PAPER_IDS.labReport] };
    renderApp("/records", { sharing });
    expect(within(main().getByRole("list", { name: "Records" })).getAllByRole("link")).toHaveLength(5);
    expect(document.body.textContent).not.toContain("Lab report");
    expect(main().getByText("5 records read.")).toBeTruthy();
    cleanup();

    renderApp("/records", { viewerId: "stevie" });
    expect(within(main().getByRole("list", { name: "Records" })).getAllByRole("link")).toHaveLength(PAPERS.length);
    expect(main().getByText(therapy.title)).toBeTruthy();
  });

  it("opens a record from its row", () => {
    renderApp("/records");
    fireEvent.click(main().getByRole("link", { name: new RegExp(`^${rx.title}`) }));
    expect(main().getByRole("heading", { level: 1, name: rx.title })).toBeTruthy();
    fireEvent.click(main().getByRole("link", { name: "Records" }));
    expect(main().getByRole("heading", { level: 1, name: "Records" })).toBeTruthy();
  });
});

describe("the record view", () => {
  it("shows the record as it looks, what was read, and a few details", () => {
    renderApp(RX_ROUTE);
    const record = within(screen.getByRole("article", { name: rx.title }));
    expect(record.getByText(`${rx.source} · 1 Dec 2026`)).toBeTruthy();
    const image = record.getByRole("img", { name: "Image of the handwritten prescription" });
    expect(image.getAttribute("data-record-image")).toBe("handwritten");
    // The scrawl is a pen stroke with no letters in it.
    expect(image.querySelectorAll("svg")).toHaveLength(1);
    expect(image.querySelector("svg")?.textContent).toBe("");

    const read = within(record.getByRole("region", { name: "What I read" }));
    expect(read.getByRole("heading", { level: 2, name: "What I read" })).toBeTruthy();
    const lines = read.getAllByRole("listitem");
    expect(lines.map((line) => line.textContent)).toEqual([
      "Apixaban 5 mg, twice daily",
      "Metoprolol succ. 25 mg, once daily",
      "Line 3 could not be read. Nothing was guessed.",
    ]);
    expect(record.queryAllByRole("mark")).toHaveLength(0);

    const details = record.getByRole("region", { name: "Details" });
    expect(details.textContent).toBe("DetailsType of recordMedicinesAdded asPhotoWho can see itShared with you. Stevie chooses who sees it.");
  });

  it("draws a printed record as a clean sheet, with a bar for each line", () => {
    renderApp(`/records/${discharge.id}`);
    const image = main().getByRole("img", { name: `Image of the record from ${discharge.source}` });
    expect(image.getAttribute("data-record-image")).toBe("printed");
    expect(image.className).not.toContain("font-hand");
    expect(image.querySelector(".font-hand")).toBeNull();
    // Each line is listed once, under the drawing.
    expect(main().getByText("Apixaban 5 mg, twice daily.")).toBeTruthy();
    expect(main().getByText("Page 2 of 2")).toBeTruthy();
    expect(main().getByText("PDF, 2 pages")).toBeTruthy();
  });

  it("tells the patient who can see a record, from the sharing choices", () => {
    renderApp(RX_ROUTE, { viewerId: "stevie" });
    expect(main().getByText("Seen by Clara and Sam")).toBeTruthy();
    cleanup();
    renderApp(`/records/${therapy.id}`, { viewerId: "stevie" });
    expect(main().getByText("Only you. Mental health starts hidden.")).toBeTruthy();
    cleanup();
    const sharing = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [rx.id] };
    renderApp(RX_ROUTE, { viewerId: "stevie", sharing });
    expect(main().getByText("Hidden. Its medicines stay in the medicine list.")).toBeTruthy();
  });

  it("does not open a record that is not shared with the viewer, or name it", () => {
    renderApp(`/records/${therapy.id}`);
    expect(main().getByText("This record is not shared with you")).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    expect(document.body.textContent).not.toContain(therapy.title);
    expect(document.body.textContent?.toLowerCase()).not.toContain("sertraline");
  });

  it("is the view a source opens: folded to the cited line, then whole with the line still highlighted", () => {
    renderApp(`/home/source/${rx.id}/rx-line-2`);
    expect(main().getByRole("heading", { level: 1, name: "Where this came from" })).toBeTruthy();
    const record = within(screen.getByRole("article", { name: rx.title }));
    expect(record.getByRole("heading", { level: 2, name: rx.title })).toBeTruthy();
    expect(record.queryByRole("img")).toBeNull();
    expect(record.queryByText("Apixaban 5 mg, twice daily")).toBeNull();
    expect(document.querySelectorAll("mark")).toHaveLength(1);

    fireEvent.click(main().getByRole("button", { name: "See the whole record" }));
    expect(record.getByRole("img", { name: "Image of the handwritten prescription" })).toBeTruthy();
    expect(record.getByRole("heading", { level: 3, name: "What I read" })).toBeTruthy();
    const marks = document.querySelectorAll("mark");
    expect(marks).toHaveLength(1);
    expect(marks[0]?.textContent).toBe("Cited passage: Metoprolol succ. 25 mg, once daily");
    expect(marks[0]?.closest("[data-cited]")).toBeTruthy();
  });
});

describe("add a record", () => {
  it("offers four ways in, and says connected records come from Stevie's side", () => {
    renderApp("/records");
    fireEvent.click(main().getByRole("button", { name: "Add a record" }));
    expect(main().getByRole("heading", { level: 1, name: "Add a record" })).toBeTruthy();
    const ways = within(main().getByRole("list", { name: "Ways to add a record" })).getAllByRole("listitem");
    expect(ways.map((way) => way.textContent)).toEqual([
      "Connected recordsFrom Stevie's accounts. Only Stevie connects them.",
      "PhotoTake a photo of a paper record",
      "FileA PDF or image saved on this phone",
      "Forwarded PDFFrom email, text or WhatsApp",
    ]);
    expect(main().getByRole("link", { name: /^Connected records/ }).getAttribute("href")).toBe("/accounts");
    expect(main().getByText("Nothing uploads in this prototype. Photo walks one example.")).toBeTruthy();
    cleanup();

    renderApp("/records/add", { viewerId: "stevie" });
    expect(main().getByRole("link", { name: /^Connected records/ }).textContent).toContain("From your accounts. Only you connect them.");
  });

  it.each([
    ["File", "A file is read the same way as a photo. The photo example shows each step."],
    ["Forwarded PDF", "A forwarded PDF is read the same way as a photo. The photo example shows each step."],
  ])("%s says this prototype walks one example, and offers it", (label, body) => {
    renderApp("/records/add");
    const way = main().getByRole("button", { name: new RegExp(`^${label}`) });
    fireEvent.click(way);
    const sheet = within(screen.getByRole("dialog", { name: "This prototype walks one example" }));
    expect(sheet.getByText(body)).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(way);

    fireEvent.click(way);
    fireEvent.click(screen.getByRole("button", { name: "See the photo example" }));
    expect(main().getByRole("heading", { level: 1, name: "What I read" })).toBeTruthy();
  });

  it("walks the photo example to the record view, and adds or changes no record", () => {
    const before = viewFor("clara");
    renderApp("/records/add");
    fireEvent.click(main().getByRole("link", { name: /^Photo/ }));

    // What I read: the photo above the lines, a name to confirm on each medicine, the third line flagged.
    expect(main().getByRole("heading", { level: 1, name: "What I read" })).toBeTruthy();
    expect(main().getByText("Your photo of the handwritten prescription. Check each medicine name against it.")).toBeTruthy();
    const image = main().getByRole("img", { name: "Image of the handwritten prescription" });
    const lines = within(main().getByRole("list", { name: "Lines read from the photo" })).getAllByRole("listitem");
    expect(image.compareDocumentPosition(lines[0] as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(lines).toHaveLength(rx.passages.length);
    expect(lines[0]?.textContent).toBe("Apixaban 5 mg, twice dailyRead as apixabanConfirm the name apixaban");
    expect(lines[1]?.textContent).toBe("Metoprolol succ. 25 mg, once dailyRead as metoprolol succinateConfirm the name metoprolol succinate");
    expect(lines[2]?.textContent).toBe(
      "Line 3 could not be read. Nothing was guessed.Ask the clinic what it says, or check the label on the bottle.",
    );
    expect(within(lines[2] as HTMLElement).queryByRole("button")).toBeNull();
    expect(main().getByText("0 of 2 names confirmed")).toBeTruthy();

    fireEvent.click(main().getByRole("button", { name: "Confirm the name apixaban" }));
    expect(main().getByRole("button", { name: "Confirmed the name apixaban" }).getAttribute("aria-pressed")).toBe("true");
    expect(main().getByText("1 of 2 names confirmed")).toBeTruthy();
    fireEvent.click(main().getByRole("button", { name: "Confirm the name metoprolol succinate" }));
    expect(main().getByText("2 of 2 names confirmed")).toBeTruthy();
    fireEvent.click(main().getByRole("button", { name: "Continue" }));

    // Explained: plain words, what changed since the last full list, and the questions the rules already found.
    expect(main().getByRole("heading", { level: 1, name: "What this record says" })).toBeTruthy();
    expect(main().getByText(`${rx.title} from ${rx.source}, 1 Dec 2026.`)).toBeTruthy();
    const plain = within(main().getByRole("region", { name: "In plain words" })).getAllByRole("listitem");
    expect(plain.map((line) => line.textContent)).toEqual([
      "Apixaban, a blood thinner5 mg, twice a day",
      "Metoprolol succinate25 mg, once a day",
      "Line 3 could not be read. Nothing was guessed.",
    ]);
    const changed = main().getByRole("region", { name: "Since the last record" });
    expect(within(changed).getAllByRole("listitem").map((line) => line.textContent)).toEqual([
      "ApixabanSame as the hospital: 5 mg, twice a day. Not on the family doctor's list.",
      "Metoprolol succinateSame as the hospital: 25 mg, once a day. The family doctor's list says 50 mg, once a day.",
    ]);
    expect(changed.textContent).toContain("Compared with the discharge summary, 24 Nov 2026.");
    const questions = within(main().getByRole("region", { name: "Already a question for the next visit" })).getAllByRole("link");
    expect(questions.map((link) => link.textContent)).toEqual([
      "Which dose should Stevie take now: 25 mg or 50 mg?",
      "Does the family doctor know about apixaban?",
    ]);
    for (const link of questions) expect(link.getAttribute("href")).toBe("/home/disagree");

    fireEvent.click(main().getByRole("button", { name: "Good response" }));
    expect(main().getByRole("button", { name: "Good response" }).getAttribute("aria-pressed")).toBe("true");
    expect(main().getByText("Thanks. Nothing in the space changed.")).toBeTruthy();

    // Done lands on the record view, where the confirmed names show.
    fireEvent.click(main().getByRole("button", { name: "Done" }));
    expect(main().getByRole("heading", { level: 1, name: rx.title })).toBeTruthy();
    expect(main().getAllByText("Name confirmed")).toHaveLength(2);

    // Nothing was added: the same records, the same questions, the same counts.
    fireEvent.click(main().getByRole("link", { name: "Records" }));
    expect(within(main().getByRole("list", { name: "Records" })).getAllByRole("link")).toHaveLength(before.papers.length);
    expect(main().getByText(`${before.coverage.papersRead} records read.`)).toBeTruthy();
    expect(PAPERS).toHaveLength(7);
  });

  it("names whose photo it is when Stevie walks the example", () => {
    renderApp("/records/read", { viewerId: "stevie" });
    expect(main().getByText("Clara's photo of the handwritten prescription. Check each medicine name against it.")).toBeTruthy();
  });

  it("shows nothing of the example to a viewer who may not see it", () => {
    const sharing = { ...defaultSharing(PEOPLE, SPACE_OWNER_ID), hiddenPaperIds: [rx.id] };
    for (const route of ["/records/read", "/records/explained"]) {
      renderApp(route, { sharing });
      expect(main().getByText("This record is not shared with you")).toBeTruthy();
      expect(screen.queryByRole("img")).toBeNull();
      expect(main().queryByRole("button", { name: /Confirm/ })).toBeNull();
      cleanup();
    }
  });
});

describe("a record in plain words", () => {
  it("compares with the last record that lists every medicine", () => {
    const view = viewFor("clara");
    expect(lastFullList(view, rx.id)?.id).toBe(discharge.id);
    const explained = explainRecord(view, rx.id, "Stevie");
    expect(explained?.comparedWith?.words).toBe("the discharge summary");
    expect(explained?.changes.map((change) => change.kind)).toEqual(["same-dose", "same-dose"]);
    expect(explained?.unreadableCount).toBe(1);
    // The questions are the ones the fixed rules already found. None is written here.
    expect(explained?.questions).toHaveLength(2);
    expect(view.mismatches).toHaveLength(3);
  });

  it("works from what the viewer can see, and says so when there is nothing to compare with", () => {
    const base = defaultSharing(PEOPLE, SPACE_OWNER_ID);
    // With the discharge summary hidden, the family doctor's list is the last full list Clara has.
    const older = explainRecord(viewFor("clara", { ...base, hiddenPaperIds: [discharge.id] }), rx.id, "Stevie");
    expect(older?.comparedWith?.paper.id).toBe(PAPER_IDS.familyDoctorList);
    expect(older?.changes.map((change) => change.text)).toEqual([
      "Not listed in the family doctor's list.",
      "25 mg, once a day here. The family doctor's list says 50 mg, once a day.",
    ]);
    expect(older?.questions).toEqual([]);

    const none = explainRecord(viewFor("clara", { ...base, hiddenPaperIds: [discharge.id, PAPER_IDS.familyDoctorList] }), rx.id, "Stevie");
    expect(none?.comparedWith).toBeNull();
    expect(none?.changes).toEqual([]);

    expect(explainRecord(viewFor("clara", { ...base, hiddenPaperIds: [rx.id] }), rx.id, "Stevie")).toBeNull();
    expect(lastFullList(viewFor("clara"), "no-such-record")).toBeNull();
  });

  it("never says which record is right, and gives no advice", () => {
    renderApp("/records/explained");
    const text = main().getByRole("heading", { level: 1 }).closest("div")?.textContent ?? "";
    expect(text).not.toMatch(/\b(should take|correct|wrong|right dose|safe|fine|no change|all clear)\b/i);
    expect(text).not.toContain("\u2014");
    expect(text).not.toContain("!");
  });
});

describe("explain notes for the Records tab", () => {
  it("has a note for each new screen, with the decisions behind it", () => {
    expect(explainFor("/records")).toMatchObject({ title: "Records", decisions: ["easy-to-add", "patient-chooses", "privacy-wins"] });
    expect(explainFor("/records/add")).toMatchObject({ title: "Add a record", decisions: ["easy-to-add"] });
    expect(explainFor("/records/read")).toMatchObject({ title: "What I read", decisions: ["person-confirms-names", "says-what-it-read"] });
    expect(explainFor("/records/explained")).toMatchObject({ title: "Record explained", decisions: ["good-bad-response", "no-severity-no-advice"] });
    expect(explainFor(RX_ROUTE)).toMatchObject({ title: "A record", decisions: ["page-behind-every-fact", "person-confirms-names", "patient-chooses"] });
    // A screen with no entry of its own still falls back to its tab.
    expect(explainFor("/people/no-such-screen").title).toBe("People");
  });

  it("shows the feedback decision by name on the explained screen", () => {
    renderApp("/records/explained");
    const panel = within(screen.getByRole("complementary", { name: "For reviewers" }));
    expect(panel.getByRole("heading", { name: "Record explained" })).toBeTruthy();
    expect(panel.getByRole("button", { name: "Why: Good and bad response" })).toBeTruthy();
  });
});
