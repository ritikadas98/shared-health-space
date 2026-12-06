import { describe, expect, it } from "vitest";
import { PAPERS, PAPER_IDS } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import type { PersonId, SharingChoices, View } from "../src/lib/types";
import { defaultSharing, getView } from "../src/lib/visibility";

const THERAPY_NOTE = PAPER_IDS.therapyNote;

function viewFor(viewerId: PersonId, sharing: SharingChoices): View {
  return getView({ papers: PAPERS, sharing, viewerId, ownerId: SPACE_OWNER_ID });
}

/** Default choices, with changes on top. Mental health can be switched on to test one thing at a time. */
function sharingWith(changes: {
  hiddenPaperIds?: string[];
  hiddenIngredients?: string[];
  mentalHealthOnFor?: PersonId[];
}): SharingChoices {
  const base = defaultSharing(PEOPLE, SPACE_OWNER_ID);
  const byPerson = { ...base.byPerson };
  for (const personId of changes.mentalHealthOnFor ?? []) {
    const current = byPerson[personId];
    if (current) byPerson[personId] = { ...current, "mental-health": true };
  }
  return {
    byPerson,
    hiddenPaperIds: changes.hiddenPaperIds ?? [],
    hiddenIngredients: changes.hiddenIngredients ?? [],
  };
}

/** Everything a viewer gets, as one lower-case string, to prove a word appears nowhere. */
function everythingIn(view: View): string {
  return JSON.stringify(view).toLowerCase();
}

describe("defaultSharing", () => {
  const sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID);

  it("starts mental health and sexual health hidden, for every person", () => {
    for (const personId of ["clara", "sam"] as const) {
      expect(sharing.byPerson[personId]?.["mental-health"]).toBe(false);
      expect(sharing.byPerson[personId]?.["sexual-health"]).toBe(false);
    }
  });

  it("starts medicines, conditions, labs and visits shared, with medicines as its own type", () => {
    for (const personId of ["clara", "sam"] as const) {
      expect(sharing.byPerson[personId]).toMatchObject({
        medicines: true,
        conditions: true,
        labs: true,
        visits: true,
      });
    }
  });

  it("starts with no paper and no medicine hidden one by one, and no entry for the owner", () => {
    expect(sharing.hiddenPaperIds).toEqual([]);
    expect(sharing.hiddenIngredients).toEqual([]);
    expect(sharing.byPerson.stevie).toBeUndefined();
  });
});

describe("getView: Stevie, the owner", () => {
  it("sees everything, whatever is hidden from others", () => {
    const sharing = sharingWith({
      hiddenPaperIds: [THERAPY_NOTE, PAPER_IDS.dischargeSummary],
      hiddenIngredients: ["sertraline", "metoprolol"],
    });
    const view = viewFor("stevie", sharing);

    expect(view.isOwner).toBe(true);
    expect(view.papers).toEqual(PAPERS);
    expect(view.medicines).toHaveLength(PAPERS.flatMap((p) => p.medicines).length);
    expect(view.medicines.every((m) => m.source !== null)).toBe(true);
    expect(view.mismatches.map((m) => m.kind)).toEqual(["different-dose", "missing-on-one", "missing-on-one"]);
    expect(view.coverage).toEqual({ papersRead: 7, unreadableParts: 1 });
  });

  it("gets no private note when nothing in a mismatch is hidden", () => {
    expect(viewFor("stevie", defaultSharing(PEOPLE, SPACE_OWNER_ID)).privateNotes).toEqual([]);
  });
});

describe("getView: a hidden paper", () => {
  it("keeps the therapy note from Clara by default, because mental health starts hidden", () => {
    const view = viewFor("clara", defaultSharing(PEOPLE, SPACE_OWNER_ID));
    expect(view.isOwner).toBe(false);
    expect(view.papers.map((p) => p.id)).not.toContain(THERAPY_NOTE);
    expect(view.papers).toHaveLength(6);
  });

  it("never reaches Clara's papers or coverage counts when hidden one by one", () => {
    const shown = viewFor("clara", sharingWith({ mentalHealthOnFor: ["clara"] }));
    expect(shown.papers.map((p) => p.id)).toContain(THERAPY_NOTE);
    expect(shown.coverage.papersRead).toBe(7);

    const hidden = viewFor("clara", sharingWith({ mentalHealthOnFor: ["clara"], hiddenPaperIds: [THERAPY_NOTE] }));
    expect(hidden.papers.map((p) => p.id)).not.toContain(THERAPY_NOTE);
    expect(hidden.coverage.papersRead).toBe(6);
  });

  it("leaves no sign of the note in anything Clara gets: no id, title, source or text", () => {
    const view = viewFor("clara", sharingWith({ hiddenPaperIds: [THERAPY_NOTE] }));
    const all = everythingIn(view);
    const note = PAPERS.find((p) => p.id === THERAPY_NOTE);
    expect(note).toBeDefined();
    expect(all).not.toContain(THERAPY_NOTE);
    expect(all).not.toContain(note?.title.toLowerCase());
    expect(all).not.toContain(note?.source.toLowerCase());
    for (const passage of note?.passages ?? []) {
      expect(all).not.toContain(passage.id);
      expect(all).not.toContain(passage.text.toLowerCase());
    }
  });

  it("gives Clara's coverage the same shape whether or not something is hidden, so no count gives it away", () => {
    const open = viewFor("clara", sharingWith({ mentalHealthOnFor: ["clara"] }));
    const hidden = viewFor("clara", sharingWith({ hiddenPaperIds: [THERAPY_NOTE] }));
    expect(Object.keys(hidden.coverage).sort()).toEqual(["papersRead", "unreadableParts"]);
    expect(Object.keys(open.coverage).sort()).toEqual(Object.keys(hidden.coverage).sort());
  });

  it("does not count unreadable parts of a hidden paper", () => {
    const view = viewFor("clara", sharingWith({ hiddenPaperIds: [PAPER_IDS.handwrittenPrescription] }));
    expect(view.coverage).toEqual({ papersRead: 5, unreadableParts: 0 });
  });

  it("still sends the medicines on a hidden paper to Clara's medicine list: sertraline stays", () => {
    const view = viewFor("clara", sharingWith({ hiddenPaperIds: [THERAPY_NOTE] }));
    const sertraline = view.medicines.filter((m) => m.ingredient === "sertraline");
    expect(sertraline).toHaveLength(1);
    expect(sertraline[0]).toMatchObject({ strengthMg: 50, frequency: "once daily" });
  });

  it("removes the source from a medicine whose paper is hidden, so no chip can open the paper", () => {
    const view = viewFor("clara", sharingWith({ hiddenPaperIds: [THERAPY_NOTE] }));
    expect(view.medicines.find((m) => m.ingredient === "sertraline")?.source).toBeNull();

    const visibleIds = view.papers.map((p) => p.id);
    for (const medicine of view.medicines) {
      if (medicine.source) expect(visibleIds).toContain(medicine.source.paperId);
    }
  });

  it("never reaches Clara's mismatches: hiding the discharge summary removes every flag", () => {
    const sharing = sharingWith({ hiddenPaperIds: [PAPER_IDS.dischargeSummary] });
    const clara = viewFor("clara", sharing);
    expect(clara.mismatches).toEqual([]);
    expect(clara.privateNotes).toEqual([]);
    expect(everythingIn(clara)).not.toContain(PAPER_IDS.dischargeSummary);
  });

  it("gives Stevie a private note for each flag that involves a hidden paper", () => {
    const stevie = viewFor("stevie", sharingWith({ hiddenPaperIds: [PAPER_IDS.dischargeSummary] }));
    expect(stevie.privateNotes).toHaveLength(3);
    for (const note of stevie.privateNotes) {
      expect(note.hiddenFrom).toContainEqual({ personId: "clara", reason: "hidden-paper" });
    }
  });
});

describe("getView: a hidden medicine", () => {
  it("does not reach Clara anywhere: sertraline hidden while the therapy note is shared", () => {
    const sharing = sharingWith({ mentalHealthOnFor: ["clara"], hiddenIngredients: ["sertraline"] });
    const view = viewFor("clara", sharing);
    expect(view.papers.map((p) => p.id)).toContain(THERAPY_NOTE);
    expect(view.medicines.map((m) => m.ingredient)).not.toContain("sertraline");
    expect(everythingIn(view)).not.toContain("sertraline");
  });

  it("does not reach Clara under its brand name either: atorvastatin hidden removes Lipitor too", () => {
    const view = viewFor("clara", sharingWith({ hiddenIngredients: ["atorvastatin"] }));
    const all = everythingIn(view);
    expect(all).not.toContain("atorvastatin");
    expect(all).not.toContain("lipitor");
    expect(view.medicines.map((m) => m.ingredient)).toContain("apixaban");
  });

  it("is matched without regard to letter case", () => {
    const view = viewFor("clara", sharingWith({ hiddenIngredients: ["Sertraline"] }));
    expect(everythingIn(view)).not.toContain("sertraline");
  });

  it("that is part of a mismatch sends nothing to Clara", () => {
    const view = viewFor("clara", sharingWith({ hiddenIngredients: ["metoprolol"] }));
    expect(view.mismatches).toHaveLength(2);
    expect(view.mismatches.every((m) => m.kind === "missing-on-one")).toBe(true);
    expect(view.mismatches.map((m) => (m.kind === "missing-on-one" ? m.present.ingredient : "")).sort()).toEqual(["apixaban", "aspirin"]);
    expect(view.privateNotes).toEqual([]);
    expect(everythingIn(view)).not.toContain("metoprolol");
  });

  it("that is part of a mismatch produces a private note, for Stevie only", () => {
    const sharing = sharingWith({ hiddenIngredients: ["metoprolol"] });

    const stevie = viewFor("stevie", sharing);
    expect(stevie.mismatches).toHaveLength(3);
    expect(stevie.privateNotes).toHaveLength(1);
    expect(stevie.privateNotes[0]?.mismatch).toMatchObject({
      kind: "different-dose",
      a: { ingredient: "metoprolol" },
    });
    expect(stevie.privateNotes[0]?.hiddenFrom).toEqual([
      { personId: "clara", reason: "hidden-medicine" },
      { personId: "sam", reason: "hidden-medicine" },
    ]);

    expect(viewFor("clara", sharing).privateNotes).toEqual([]);
    expect(viewFor("sam", sharing).privateNotes).toEqual([]);
  });
});

describe("getView: choices per person and per record type", () => {
  it("turning medicines off for Sam empties his list and flags, and leaves Clara's alone", () => {
    const sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID);
    const samChoices = sharing.byPerson.sam;
    if (!samChoices) throw new Error("Sam should have sharing choices");
    const changed: SharingChoices = {
      ...sharing,
      byPerson: { ...sharing.byPerson, sam: { ...samChoices, medicines: false } },
    };

    const sam = viewFor("sam", changed);
    expect(sam.medicines).toEqual([]);
    expect(sam.mismatches).toEqual([]);
    expect(sam.papers.flatMap((p) => p.medicines)).toEqual([]);
    expect(everythingIn(sam)).not.toContain("apixaban");

    const clara = viewFor("clara", changed);
    expect(clara.mismatches).toHaveLength(3);
    expect(clara.medicines.length).toBeGreaterThan(0);
  });

  it("turning labs off for Clara removes the lab report from her papers and counts", () => {
    const sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID);
    const claraChoices = sharing.byPerson.clara;
    if (!claraChoices) throw new Error("Clara should have sharing choices");
    const changed: SharingChoices = {
      ...sharing,
      byPerson: { ...sharing.byPerson, clara: { ...claraChoices, labs: false } },
    };
    const view = viewFor("clara", changed);
    expect(view.papers.map((p) => p.id)).not.toContain(PAPER_IDS.labReport);
    expect(view.coverage.papersRead).toBe(5);
  });

  it("shows nothing to a person who was removed from the space", () => {
    const sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID);
    const withoutSam: SharingChoices = { ...sharing, byPerson: { clara: sharing.byPerson.clara } };
    expect(viewFor("sam", withoutSam)).toEqual({
      viewerId: "sam",
      isOwner: false,
      papers: [],
      medicines: [],
      mismatches: [],
      coverage: { papersRead: 0, unreadableParts: 0 },
      familyItems: [],
      privateNotes: [],
    });
  });

  it("does not change the papers or the choices it is given", () => {
    const sharing = sharingWith({ hiddenPaperIds: [THERAPY_NOTE], hiddenIngredients: ["metoprolol"] });
    const before = JSON.stringify({ PAPERS, sharing });
    viewFor("clara", sharing);
    viewFor("stevie", sharing);
    expect(JSON.stringify({ PAPERS, sharing })).toBe(before);
  });
});
