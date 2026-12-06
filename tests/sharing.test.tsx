import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { PRIVATE_SENTENCE } from "../src/components/CoverageLine";
import { explainFor } from "../src/content/explain";
import { RECORD_TYPE_LABELS } from "../src/content/words";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import { HIDDEN_BY_DEFAULT, RECORD_TYPES } from "../src/lib/types";
import type { Mismatch, PersonId, RecordType, SharingChoices, View } from "../src/lib/types";
import { defaultSharing, getView, presetOf, seenBy, suggestedChoices } from "../src/lib/visibility";
import { StoryProvider } from "../src/state/story";
import { initialStory, storyReducer } from "../src/state/storyReducer";
import type { StoryState } from "../src/state/storyReducer";

// Screens 4 and 14: the preset logic, and proof that nothing hidden reaches
// Clara through any output of getView.

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

const therapy = getPaper(PAPER_IDS.therapyNote);
const discharge = getPaper(PAPER_IDS.dischargeSummary);

function viewFor(viewerId: PersonId, sharing: SharingChoices): View {
  return getView({ papers: PAPERS, sharing, viewerId, ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
}

function sharingWith(changes: Partial<SharingChoices> & { on?: RecordType[] } = {}): SharingChoices {
  const base = defaultSharing(PEOPLE, SPACE_OWNER_ID);
  const byPerson = { ...base.byPerson };
  for (const personId of ["clara", "sam"] as const) {
    const current = byPerson[personId];
    if (!current) continue;
    const next = { ...current };
    for (const type of changes.on ?? []) next[type] = true;
    byPerson[personId] = next;
  }
  return {
    byPerson: changes.byPerson ?? byPerson,
    hiddenPaperIds: changes.hiddenPaperIds ?? [],
    hiddenIngredients: changes.hiddenIngredients ?? [],
  };
}

function renderApp(path: string, story: Partial<StoryState> = {}) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoryProvider initial={{ ...initialStory(), accepted: true, invite: "opened", ...story }}>
        <App />
      </StoryProvider>
    </MemoryRouter>,
  );
}

const main = () => within(screen.getByRole("main"));

describe("the two presets", () => {
  it("suggested shares every type except the ones that start hidden", () => {
    const suggested = suggestedChoices();
    for (const type of RECORD_TYPES) expect(suggested[type], type).toBe(!HIDDEN_BY_DEFAULT.includes(type));
    expect(suggested["mental-health"]).toBe(false);
    expect(suggested["sexual-health"]).toBe(false);
    expect(suggested.medicines).toBe(true);
  });

  it("everyone starts on the suggested preset", () => {
    const sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID);
    for (const personId of ["clara", "sam"] as const) {
      const choices = sharing.byPerson[personId];
      expect(choices && presetOf(choices)).toBe("suggested");
    }
  });

  it("any one switch away from the suggested set is the patient's own choice", () => {
    for (const type of RECORD_TYPES) {
      const choices = suggestedChoices();
      choices[type] = !choices[type];
      expect(presetOf(choices), type).toBe("custom");
    }
  });

  it("hands out a fresh set each time, so one person's switches cannot move another's", () => {
    const first = suggestedChoices();
    first.labs = false;
    expect(suggestedChoices().labs).toBe(true);
  });

  it("going back to suggested resets one person and leaves the rest alone", () => {
    let state = initialStory();
    state = storyReducer(state, { type: "set-sharing", personId: "clara", recordType: "mental-health", shared: true });
    state = storyReducer(state, { type: "set-sharing", personId: "clara", recordType: "labs", shared: false });
    state = storyReducer(state, { type: "set-sharing", personId: "sam", recordType: "labs", shared: false });
    state = storyReducer(state, { type: "set-paper-hidden", paperId: therapy.id, hidden: true });
    const before = state;
    state = storyReducer(state, { type: "share-suggested", personId: "clara" });

    expect(state.sharing.byPerson.clara).toEqual(suggestedChoices());
    expect(state.sharing.byPerson.sam?.labs).toBe(false);
    expect(state.sharing.hiddenPaperIds).toEqual([therapy.id]);
    expect(before.sharing.byPerson.clara?.["mental-health"]).toBe(true);
  });

  it("does not bring back a person who was removed", () => {
    let state = storyReducer(initialStory(), { type: "remove-person", personId: "sam" });
    state = storyReducer(state, { type: "share-suggested", personId: "sam" });
    expect(state.sharing.byPerson.sam).toBeUndefined();
  });
});

describe("seenBy: who sees each paper and medicine", () => {
  it("at the start, only Stevie sees the therapy note, and everyone sees its medicine", () => {
    const seen = seenBy({ papers: PAPERS, sharing: sharingWith(), ownerId: SPACE_OWNER_ID });
    expect(seen.papers[therapy.id]).toEqual([]);
    expect(seen.papers[discharge.id]).toEqual(["clara", "sam"]);
    expect(seen.medicines.sertraline).toEqual(["clara", "sam"]);
  });

  it("follows each person's own switches, and the one-by-one choices", () => {
    const base = sharingWith();
    const clara = base.byPerson.clara;
    if (!clara) throw new Error("Clara has no choices");
    const sharing = { ...base, byPerson: { ...base.byPerson, clara: { ...clara, "mental-health": true } } };
    expect(seenBy({ papers: PAPERS, sharing, ownerId: SPACE_OWNER_ID }).papers[therapy.id]).toEqual(["clara"]);

    const pinned = { ...sharing, hiddenPaperIds: [therapy.id], hiddenIngredients: ["sertraline"] };
    const seen = seenBy({ papers: PAPERS, sharing: pinned, ownerId: SPACE_OWNER_ID });
    expect(seen.papers[therapy.id]).toEqual([]);
    expect(seen.medicines.sertraline).toEqual([]);
    expect(seen.medicines.apixaban).toEqual(["clara", "sam"]);
  });
});

describe("nothing hidden leaks into Clara's view", () => {
  /** Every string that would give a hidden paper away. */
  function tracesOf(paperId: string): string[] {
    const paper = getPaper(paperId);
    return [paper.id, paper.title, paper.source, ...paper.passages.map((p) => p.id), ...paper.passages.map((p) => p.text)]
      .filter((text) => text !== "")
      .map((text) => text.toLowerCase());
  }

  function mismatchPapers(mismatch: Mismatch): string[] {
    return mismatch.kind === "different-dose"
      ? [mismatch.a.source.paperId, mismatch.b.source.paperId]
      : [mismatch.present.source.paperId, mismatch.missingFrom];
  }

  function mismatchIngredient(mismatch: Mismatch): string {
    return mismatch.kind === "different-dose" ? mismatch.a.ingredient : mismatch.present.ingredient;
  }

  const CASES: { name: string; sharing: SharingChoices }[] = [
    { name: "the start: mental health hidden by type", sharing: sharingWith() },
    { name: "the therapy note hidden one by one", sharing: sharingWith({ hiddenPaperIds: [therapy.id] }) },
    {
      name: "the therapy note hidden one by one, with mental health switched on",
      sharing: sharingWith({ hiddenPaperIds: [therapy.id], on: ["mental-health"] }),
    },
    {
      name: "the therapy note and sertraline both hidden",
      sharing: sharingWith({ hiddenPaperIds: [therapy.id], hiddenIngredients: ["sertraline"], on: ["mental-health"] }),
    },
    { name: "the discharge summary hidden", sharing: sharingWith({ hiddenPaperIds: [discharge.id] }) },
    { name: "metoprolol hidden", sharing: sharingWith({ hiddenIngredients: ["metoprolol"] }) },
    {
      name: "two papers and two medicines hidden",
      sharing: sharingWith({ hiddenPaperIds: [therapy.id, discharge.id], hiddenIngredients: ["sertraline", "aspirin"] }),
    },
  ];

  it.each(CASES)("$name", ({ sharing }) => {
    const view = viewFor("clara", sharing);
    const stevie = viewFor("stevie", sharing);
    const hiddenPapers = PAPERS.filter((paper) => !view.papers.some((shown) => shown.id === paper.id)).map((paper) => paper.id);
    const hiddenNames = sharing.hiddenIngredients;

    // The case hides what it says it hides.
    for (const id of sharing.hiddenPaperIds) expect(hiddenPapers).toContain(id);
    expect(hiddenPapers).toContain(therapy.id);

    // Papers: no hidden paper, and no line of one.
    const everything = JSON.stringify(view).toLowerCase();
    for (const id of hiddenPapers) {
      // A place that also issued a visible paper is not a trace of the hidden one.
      const shownSources = view.papers.map((paper) => paper.source.toLowerCase());
      for (const trace of tracesOf(id).filter((text) => !shownSources.includes(text))) {
        expect(everything, `${id}: ${trace}`).not.toContain(trace);
      }
    }

    // Medicines: a hidden medicine is gone under every name, and no source points at a hidden paper.
    for (const name of hiddenNames) expect(everything, name).not.toContain(name);
    for (const medicine of view.medicines) {
      if (medicine.source) expect(hiddenPapers).not.toContain(medicine.source.paperId);
    }

    // Mismatches: none that touches a hidden paper or a hidden medicine.
    for (const mismatch of view.mismatches) {
      for (const id of mismatchPapers(mismatch)) expect(hiddenPapers).not.toContain(id);
      expect(hiddenNames).not.toContain(mismatchIngredient(mismatch));
    }

    // Coverage: counts only what she sees.
    expect(view.coverage.papersRead).toBe(view.papers.length);
    expect(view.coverage.papersRead).toBe(PAPERS.length - hiddenPapers.length);
    expect(view.coverage.unreadableParts).toBe(view.papers.flatMap((paper) => paper.passages).filter((p) => p.unreadable).length);

    // Family items: none about a hidden medicine.
    for (const item of view.familyItems) expect(hiddenNames).not.toContain(item.ingredient);

    // Private notes: never hers. Stevie gets one for each question Clara is not shown.
    expect(view.privateNotes).toEqual([]);
    expect(view.isOwner).toBe(false);
    const withheld = stevie.mismatches.length - view.mismatches.length;
    expect(stevie.privateNotes.filter((note) => note.hiddenFrom.some((entry) => entry.personId === "clara"))).toHaveLength(withheld);
  });

  it("keeps sertraline in her medicine list when only the therapy note is hidden, with nothing pointing back", () => {
    const view = viewFor("clara", sharingWith({ hiddenPaperIds: [therapy.id], on: ["mental-health"] }));
    const sertraline = view.medicines.filter((medicine) => medicine.ingredient === "sertraline");
    expect(sertraline).toHaveLength(1);
    expect(sertraline[0]?.source).toBeNull();
  });

  it("gives Stevie a private note for a hidden medicine that is in a question, and none for sertraline", () => {
    expect(viewFor("stevie", sharingWith({ hiddenPaperIds: [therapy.id], hiddenIngredients: ["sertraline"] })).privateNotes).toEqual([]);
    const notes = viewFor("stevie", sharingWith({ hiddenIngredients: ["metoprolol"] })).privateNotes;
    expect(notes).toHaveLength(1);
    expect(notes[0]?.hiddenFrom.map((entry) => entry.reason)).toEqual(["hidden-medicine", "hidden-medicine"]);
  });
});

describe("screen 4: who sees what", () => {
  const personRow = (name: string) => main().getByRole("button", { name: new RegExp(`^${name}`) });

  const choiceOf = (name: string) => personRow(name).querySelector("[data-choice]")?.textContent;

  it("leads with one row per person, and the presets sit one tap away, with the switches behind Choose myself", () => {
    renderApp("/people/sharing", { viewerId: "stevie" });
    expect(main().getByRole("heading", { level: 1, name: "Who sees what" })).toBeTruthy();
    // The rows say the current choice. No radio, no switch and no long preset label on the page itself.
    expect(choiceOf("Clara")).toBe("Everything except private notes");
    expect(choiceOf("Sam")).toBe("Everything except private notes");
    expect(main().queryAllByRole("radio")).toHaveLength(0);
    expect(main().queryAllByRole("switch")).toHaveLength(0);
    expect(main().queryByText(/suggested/)).toBeNull();

    fireEvent.click(personRow("Clara"));
    const sheet = within(screen.getByRole("dialog", { name: "What Clara sees" }));
    const suggested = sheet.getByRole("radio", { name: /^Share everything except private notes \(suggested\)/ }) as HTMLInputElement;
    const own = sheet.getByRole("radio", { name: "Choose myself" }) as HTMLInputElement;
    expect(suggested.checked).toBe(true);
    expect(document.activeElement).toBe(suggested);
    expect(sheet.queryAllByRole("switch")).toHaveLength(0);

    fireEvent.click(own);
    const switches = sheet.getAllByRole("switch");
    expect(switches.map((item) => item.getAttribute("aria-checked"))).toEqual(["true", "true", "true", "true", "false", "false"]);
    for (const type of RECORD_TYPES) expect(sheet.getByRole("switch", { name: RECORD_TYPE_LABELS[type] })).toBeTruthy();

    // A switch changes Clara only, and her row says so. Going back to suggested puts it right again.
    fireEvent.click(sheet.getByRole("switch", { name: "Lab results" }));
    expect(sheet.getByRole("switch", { name: "Lab results" }).getAttribute("aria-checked")).toBe("false");
    expect(choiceOf("Clara")).toBe("Chosen by Stevie: 3 of 6 types");
    expect(choiceOf("Sam")).toBe("Everything except private notes");
    fireEvent.click(suggested);
    expect(sheet.queryAllByRole("switch")).toHaveLength(0);
    fireEvent.click(own);
    expect(sheet.getByRole("switch", { name: "Lab results" }).getAttribute("aria-checked")).toBe("true");

    // Done closes the sheet and focus goes back to the row.
    fireEvent.click(sheet.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(personRow("Clara"));
    expect(choiceOf("Clara")).toBe("Everything except private notes");
  });

  it("hiding a paper says its medicines stay in the medicine list", () => {
    renderApp("/people/sharing", { viewerId: "stevie" });
    fireEvent.click(main().getByRole("button", { name: /^Hide one record/ }));
    const row = main().getByText("Therapy note").closest("li");
    if (!row) throw new Error("No row for the therapy note");
    expect(within(row).getByText("Only you. Mental health starts hidden.")).toBeTruthy();
    fireEvent.click(within(row).getByRole("button", { name: "Hide Therapy note" }));
    expect(within(row).getByText("Hidden. Its medicines stay in the medicine list.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(within(row).getByRole("button", { name: "Show Therapy note again" }));
    expect(within(row).queryByText(/Its medicines stay/)).toBeNull();
  });

  it("hiding a medicine asks a plain question first, and changes nothing until answered", () => {
    renderApp("/people/sharing", { viewerId: "stevie" });
    fireEvent.click(main().getByRole("button", { name: /^Hide one medicine/ }));
    fireEvent.click(main().getByRole("button", { name: "Hide sertraline" }));

    const sheet = within(screen.getByRole("dialog", { name: "Hide sertraline from others?" }));
    expect(sheet.getByText("Clara and Sam will no longer see it. A doctor using the summary may not know about it.")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("Keep it shared");
    // Neutral: ink and grey only.
    expect(screen.getByRole("dialog").innerHTML).not.toMatch(/-(red|amber|yellow|orange|green|accent|person)\b/);
    expect(screen.getByRole("dialog").textContent).not.toMatch(/!|\b(warn\w*|danger\w*|risk\w*|careful|sure)\b/i);

    fireEvent.click(sheet.getByRole("button", { name: "Keep it shared" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(main().getByRole("button", { name: "Hide sertraline" })).toBeTruthy();

    fireEvent.click(main().getByRole("button", { name: "Hide sertraline" }));
    fireEvent.click(screen.getByRole("button", { name: "Hide it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(main().getByRole("button", { name: "Show sertraline again" })).toBeTruthy();
    // Showing it again needs no question.
    fireEvent.click(main().getByRole("button", { name: "Show sertraline again" }));
    expect(main().getByRole("button", { name: "Hide sertraline" })).toBeTruthy();
  });

  it("removes a person from their sheet, only after a confirm", () => {
    renderApp("/people/sharing", { viewerId: "stevie" });
    expect(main().queryByRole("button", { name: /^Remove/ })).toBeNull();
    fireEvent.click(personRow("Sam"));
    fireEvent.click(within(screen.getByRole("dialog", { name: "What Sam sees" })).getByRole("button", { name: "Remove Sam" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Remove Sam?" })).getByRole("button", { name: "Keep Sam" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(personRow("Sam")).toBeTruthy();

    fireEvent.click(personRow("Sam"));
    fireEvent.click(within(screen.getByRole("dialog", { name: "What Sam sees" })).getByRole("button", { name: "Remove Sam" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Remove Sam?" })).getByRole("button", { name: "Remove Sam" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(main().queryByRole("button", { name: /^Sam/ })).toBeNull();
    expect(personRow("Clara")).toBeTruthy();
  });

  it("is the patient's screen: Clara gets no choices, and no one does before Stevie accepts", () => {
    renderApp("/people/sharing");
    expect(main().getByText("Stevie chooses who sees what")).toBeTruthy();
    expect(main().queryByRole("region", { name: "People in this space" })).toBeNull();
    expect(main().queryByRole("button", { name: /^Hide/ })).toBeNull();
    fireEvent.click(main().getByRole("button", { name: "View as Stevie" }));
    expect(within(main().getByRole("region", { name: "People in this space" })).getAllByRole("button")).toHaveLength(2);
    cleanup();

    renderApp("/people/sharing", { viewerId: "stevie", accepted: false, invite: "not-sent" });
    expect(main().getByText("Stevie has not accepted yet")).toBeTruthy();
    expect(main().queryByRole("region", { name: "People in this space" })).toBeNull();
  });
});

describe("screen 14: two views", () => {
  const viewAs = (name: RegExp) => fireEvent.click(main().getByRole("radio", { name }));

  it("Stevie hides her therapy note: Clara sees no trace of it, and sertraline stays in her list", () => {
    // She hides the paper under "Who sees what". This screen shows what that leaves on each side.
    renderApp("/people/two-views", { viewerId: "stevie", sharing: sharingWith({ hiddenPaperIds: [therapy.id] }) });
    expect(main().queryByText("Yours to hide")).toBeNull();
    expect(main().queryByRole("button", { name: /Therapy note/ })).toBeNull();
    expect(main().getByRole("link", { name: /^Sertraline/ }).textContent).toBe("Sertraline50 mg, once dailyTherapy note · Only you");
    expect(main().queryByRole("region", { name: "Only you can see this" })).toBeNull();

    viewAs(/Clara/);
    const text = (screen.getByRole("main").textContent ?? "").toLowerCase();
    for (const trace of [therapy.title, therapy.source, "therapy", "counseling", "session", "hidden", "mental health"]) {
      expect(text, trace).not.toContain(trace.toLowerCase());
    }
    expect(within(main().getByRole("region", { name: "Medicine list" })).getByText("Sertraline")).toBeTruthy();
    expect(text).toContain(`6 records read. ${PRIVATE_SENTENCE}`.toLowerCase());
    expect(main().queryByRole("button", { name: /^(Hide|Show)/ })).toBeNull();
    expect(main().queryByRole("region", { name: "Only you can see this" })).toBeNull();
  });

  it("both sides lead with only what differs: Clara's sertraline row names no paper, Stevie's names hers", () => {
    renderApp("/people/two-views");
    const list = () => main().getByRole("region", { name: "Medicine list" });
    const keys = () => [...list().querySelectorAll("li")].map((item) => item.getAttribute("data-medicine"));

    // Clara: one row up front, with the medicine, its dose, and a plain line where the paper would be. Nothing to tap.
    expect(within(list()).getByRole("heading", { name: "What's different" })).toBeTruthy();
    const shown = within(list()).getAllByRole("listitem");
    expect(shown).toHaveLength(1);
    const hers = shown[0] as HTMLElement;
    expect(hers.textContent).toBe("Sertraline50 mg, once dailyRecord not shared with you");
    expect(within(hers).queryByRole("link")).toBeNull();
    expect(hers.innerHTML).not.toContain("text-accent");
    const dom = screen.getByRole("main").innerHTML.toLowerCase();
    for (const trace of [therapy.id, therapy.title, therapy.source, "therapy", "quiet harbor", "10 nov", "only you", ...therapy.passages.map((p) => p.id)]) {
      expect(dom, trace).not.toContain(trace.toLowerCase());
    }
    // The rest is folded: what reads the same in both views, one short line each, opening its own paper.
    const fold = within(list()).getByRole("button", { name: /^4 other medicines/ });
    expect(fold.textContent).toBe("4 other medicinesSame in both views");
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(fold);
    const apixaban = within(list()).getByRole("link", { name: /^Apixaban/ });
    expect(apixaban.textContent).toBe("Apixaban 5 mg, twice daily");
    expect(apixaban.getAttribute("href")).toBe(`/home/source/${discharge.id}/ds-apixaban`);
    const claraRows = keys();
    expect(claraRows).toHaveLength(6);

    // Stevie: the same rows, and sertraline shows its paper, marked as hers alone.
    viewAs(/Stevie/);
    expect(keys()).toEqual(claraRows);
    const own = list().querySelector("li");
    expect(own?.textContent).toBe("Sertraline50 mg, once dailyTherapy note · Only you");
    expect(own?.querySelector("a")?.getAttribute("href")).toBe(`/home/source/${therapy.id}/th-sertraline`);
    expect(own?.innerHTML).toContain("text-accent");
    // Her one action sits beside the row, as an icon. The row's own tap still opens the paper.
    const hide = within(own as HTMLElement).getByRole("button", { name: "Hide sertraline from Clara and Sam" });
    expect(hide.getAttribute("title")).toBe("Hide");
    expect(hide.textContent).toBe("");
    expect(own?.querySelector("a")?.contains(hide)).toBe(false);
    expect(within(list()).getByRole("button", { name: /^4 other medicines/ })).toBeTruthy();
  });

  it("the coverage line reads the same for Clara whether or not anything is hidden", () => {
    renderApp("/people/two-views");
    const line = () => main().getByText(PRIVATE_SENTENCE, { exact: false }).textContent;
    const before = line();
    cleanup();
    renderApp("/people/two-views", { sharing: sharingWith({ hiddenPaperIds: [therapy.id] }) });
    expect(line()).toBe(before);
    cleanup();
    renderApp("/people/two-views", { sharing: sharingWith({ hiddenIngredients: ["sertraline"] }) });
    expect(line()).toBe(before);
  });

  it("if Stevie hides sertraline too, she is asked first, and then it is gone from Clara's list", () => {
    renderApp("/people/two-views", { viewerId: "stevie" });
    fireEvent.click(main().getByRole("button", { name: "Hide sertraline from Clara and Sam" }));
    expect(screen.getByRole("dialog", { name: "Hide sertraline from others?" })).toBeTruthy();
    viewAs(/Stevie/);
    fireEvent.click(screen.getByRole("button", { name: "Hide it" }));
    // The row stays hers, says so quietly, and still opens its paper. An eye undoes it, with no question.
    const row = () => main().getByRole("region", { name: "Medicine list" }).querySelector("li") as HTMLElement;
    expect(row().textContent).toBe("Sertraline50 mg, once dailyHidden from Clara and Sam");
    expect(row().querySelector("a")?.getAttribute("href")).toBe(`/home/source/${therapy.id}/th-sertraline`);
    expect(within(row()).getByRole("button", { name: "Show sertraline to Clara and Sam" }).getAttribute("title")).toBe("Show");

    viewAs(/Clara/);
    expect((screen.getByRole("main").textContent ?? "").toLowerCase()).not.toContain("sertraline");
    expect(screen.getByRole("main").innerHTML.toLowerCase()).not.toContain("hidden from");
    fireEvent.click(main().getByRole("button", { name: /^4 medicines/ }));
    expect(main().getByText("Apixaban")).toBeTruthy();

    viewAs(/Stevie/);
    fireEvent.click(main().getByRole("button", { name: "Show sertraline to Clara and Sam" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(row().textContent).toBe("Sertraline50 mg, once dailyTherapy note · Only you");
    viewAs(/Clara/);
    expect(within(main().getByRole("region", { name: "Medicine list" })).getByText("Sertraline")).toBeTruthy();
  });

  it("only Stevie gets the private note about a question that involves something hidden", () => {
    const sharing = sharingWith({ hiddenIngredients: ["metoprolol"] });
    renderApp("/people/two-views", { viewerId: "stevie", sharing });
    const note = within(main().getByRole("region", { name: "Only you can see this" }));
    expect(note.getByText("1 question involves something you hid.")).toBeTruthy();
    expect(note.getByText(/not shown to Clara and Sam/)).toBeTruthy();

    viewAs(/Clara/);
    expect(main().queryByRole("region", { name: "Only you can see this" })).toBeNull();
    expect((screen.getByRole("main").textContent ?? "").toLowerCase()).not.toContain("metoprolol");
  });
});

describe("explore freely", () => {
  it("starts with Stevie already accepted, so the People screens are open", () => {
    const state = storyReducer({ ...initialStory(), tourStep: 2 }, { type: "explore" });
    expect(state).toEqual({ ...initialStory(), accepted: true, invite: "opened", tourStep: null });

    renderApp("/intro", { accepted: false, invite: "not-sent" });
    fireEvent.click(screen.getByRole("button", { name: "Explore on your own" }));
    expect(JSON.parse(window.sessionStorage.getItem("shared-health-space.story.v1") ?? "{}")).toMatchObject({ accepted: true, tourStep: null });
    cleanup();

    renderApp("/people/sharing", { ...state, viewerId: "stevie" });
    expect(main().queryByText("Stevie has not accepted yet")).toBeNull();
    expect(main().getByRole("region", { name: "People in this space" })).toBeTruthy();
  });

  it("the tour still starts before the invite", () => {
    renderApp("/intro", { accepted: false, invite: "not-sent" });
    fireEvent.click(screen.getByRole("button", { name: "Take the 3-minute tour" }));
    expect(JSON.parse(window.sessionStorage.getItem("shared-health-space.story.v1") ?? "{}")).toMatchObject({ accepted: false, invite: "not-sent", tourStep: 1 });
  });
});

describe("explain cards and the way in", () => {
  it("each new screen has one sentence and two product decision tags", () => {
    for (const [path, title] of [
      ["/people/sharing", "Who sees what"],
      ["/people/two-views", "Two views"],
    ] as const) {
      const entry = explainFor(path);
      expect(entry.title).toBe(title);
      expect(entry.decisions).toEqual(["patient-chooses", "privacy-wins"]);
      expect(entry.text.split(". ")).toHaveLength(1);
    }
  });

  it("the People tab leads to both screens and to the invite", () => {
    renderApp("/people");
    const links = within(main().getByRole("navigation", { name: "People screens" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/people/sharing", "/people/two-views", "/people/invite"]);
  });
});
