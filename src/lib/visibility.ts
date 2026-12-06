import { findMismatches } from "./mismatch";
import { HIDDEN_BY_DEFAULT, RECORD_TYPES } from "./types";
import type {
  Coverage,
  FamilyReportedItem,
  ListedMedicine,
  Mismatch,
  Paper,
  PaperId,
  Person,
  PersonId,
  PrivateNote,
  RecordType,
  SharingChoices,
  View,
  WithheldReason,
} from "./types";

// What each person can see, given the patient's choices (D22, D30).
// Every screen reads through getView, so a hidden item cannot leak into one
// view by mistake. Pure functions: nothing given is changed.

function tidy(text: string): string {
  return text.trim().toLowerCase();
}

/**
 * The starting choices. Everyone but the owner gets an entry. Mental health
 * and sexual health start hidden. Everything else starts shared.
 */
export function defaultSharing(people: Person[], ownerId: PersonId): SharingChoices {
  const byPerson: SharingChoices["byPerson"] = {};
  for (const person of people) {
    if (person.id === ownerId) continue;
    byPerson[person.id] = suggestedChoices();
  }
  return { byPerson, hiddenPaperIds: [], hiddenIngredients: [] };
}

/**
 * The suggested preset for one person: "Share everything except private
 * notes". Every type is shared except the ones that start hidden (D22, D36).
 */
export function suggestedChoices(): Record<RecordType, boolean> {
  const choices = {} as Record<RecordType, boolean>;
  for (const type of RECORD_TYPES) choices[type] = !HIDDEN_BY_DEFAULT.includes(type);
  return choices;
}

/** The one choice the patient makes per person: the suggested preset, or her own switches. */
export type SharingPreset = "suggested" | "custom";

/** Which preset a person's switches match. Anything but the exact suggested set is the patient's own. */
export function presetOf(choices: Record<RecordType, boolean>): SharingPreset {
  const suggested = suggestedChoices();
  return RECORD_TYPES.every((type) => choices[type] === suggested[type]) ? "suggested" : "custom";
}

/** Who, other than the patient, can see each paper and each medicine. For the patient's own screens only. */
export type SeenBy = {
  /** By paper id. An empty list means only the patient sees it. */
  papers: Record<PaperId, PersonId[]>;
  /** By ingredient, lower case. */
  medicines: Record<string, PersonId[]>;
};

/**
 * Works out who sees what by asking getView for each person, so the answer
 * is the rule itself and cannot drift from it.
 */
export function seenBy(input: { papers: Paper[]; sharing: SharingChoices; ownerId: PersonId }): SeenBy {
  const { papers, sharing, ownerId } = input;
  const result: SeenBy = { papers: {}, medicines: {} };
  for (const paper of papers) {
    result.papers[paper.id] = [];
    for (const medicine of paper.medicines) result.medicines[tidy(medicine.ingredient)] = [];
  }
  for (const personId of Object.keys(sharing.byPerson) as PersonId[]) {
    if (personId === ownerId) continue;
    const view = getView({ papers, sharing, viewerId: personId, ownerId });
    for (const paper of view.papers) result.papers[paper.id]?.push(personId);
    for (const ingredient of new Set(view.medicines.map((medicine) => tidy(medicine.ingredient)))) {
      result.medicines[ingredient]?.push(personId);
    }
  }
  return result;
}

/** Every mismatch between the papers that set out to list all medicines. Fixed rules only. */
function allMismatches(papers: Paper[]): Mismatch[] {
  const fullLists = papers.filter((paper) => paper.listsAllMedicines);
  const found: Mismatch[] = [];
  fullLists.forEach((a, index) => {
    for (const b of fullLists.slice(index + 1)) {
      found.push(...findMismatches(a.medicines, b.medicines, { a: a.id, b: b.id }));
    }
  });
  return found;
}

function coverageOf(papers: Paper[]): Coverage {
  return {
    papersRead: papers.length,
    unreadableParts: papers.flatMap((paper) => paper.passages).filter((passage) => passage.unreadable).length,
  };
}

function mismatchMedicine(mismatch: Mismatch): { ingredient: string } {
  return mismatch.kind === "different-dose" ? mismatch.a : mismatch.present;
}

function mismatchPaperIds(mismatch: Mismatch): PaperId[] {
  return mismatch.kind === "different-dose"
    ? [mismatch.a.source.paperId, mismatch.b.source.paperId]
    : [mismatch.present.source.paperId, mismatch.missingFrom];
}

/** What one person, who is not the owner, is allowed to see. */
type Access = {
  canSeePaper: (paper: Paper) => boolean;
  medicineHidden: (ingredient: string) => boolean;
  /** Lower-case medicine names (ingredients and brand names) that must not appear in any text. */
  hiddenNames: string[];
  types: Record<RecordType, boolean>;
};

function accessFor(papers: Paper[], sharing: SharingChoices, types: Record<RecordType, boolean>): Access {
  const hiddenPapers = new Set(sharing.hiddenPaperIds);
  const hiddenIngredients = new Set(sharing.hiddenIngredients.map(tidy));
  const medicineHidden = (ingredient: string) => !types.medicines || hiddenIngredients.has(tidy(ingredient));

  // A hidden medicine is hidden under every name a paper uses for it.
  const hiddenNames = new Set<string>();
  for (const paper of papers) {
    for (const medicine of paper.medicines) {
      if (!medicineHidden(medicine.ingredient)) continue;
      hiddenNames.add(tidy(medicine.ingredient));
      if (medicine.brandName) hiddenNames.add(tidy(medicine.brandName));
    }
    for (const stopped of paper.stoppedMedicines) {
      if (medicineHidden(stopped.ingredient)) hiddenNames.add(tidy(stopped.ingredient));
    }
  }
  for (const ingredient of hiddenIngredients) hiddenNames.add(ingredient);

  return {
    canSeePaper: (paper) => types[paper.recordType] && !hiddenPapers.has(paper.id),
    medicineHidden,
    hiddenNames: [...hiddenNames].filter((name) => name !== ""),
    types,
  };
}

/**
 * A copy of a paper with everything this person may not see taken out:
 * hidden medicines and the passages that name them, and whole record types
 * that are switched off.
 */
function redact(paper: Paper, access: Access): Paper {
  const removed = new Set<string>();
  const drop = (facts: { source: { passageId: string } }[]) => {
    for (const fact of facts) removed.add(fact.source.passageId);
  };

  const medicines = paper.medicines.filter((m) => !access.medicineHidden(m.ingredient));
  const stoppedMedicines = paper.stoppedMedicines.filter((m) => !access.medicineHidden(m.ingredient));
  drop(paper.medicines.filter((m) => access.medicineHidden(m.ingredient)));
  drop(paper.stoppedMedicines.filter((m) => access.medicineHidden(m.ingredient)));

  const conditions = access.types.conditions ? paper.conditions : [];
  if (!access.types.conditions) drop(paper.conditions);
  const labs = access.types.labs ? paper.labs : [];
  if (!access.types.labs) drop(paper.labs);

  const passages = paper.passages.filter((passage) => {
    if (removed.has(passage.id)) return false;
    const text = passage.text.toLowerCase();
    return !access.hiddenNames.some((name) => text.includes(name));
  });
  const kept = new Set(passages.map((passage) => passage.id));

  return {
    ...paper,
    passages,
    medicines,
    stoppedMedicines,
    conditions: conditions.filter((c) => kept.has(c.source.passageId)),
    labs: labs.filter((l) => kept.has(l.source.passageId)),
    events: paper.events.filter((e) => kept.has(e.source.passageId)),
  };
}

/** Why this person cannot see a mismatch, or null when they can. */
function withheldReason(mismatch: Mismatch, visiblePaperIds: Set<PaperId>, access: Access): WithheldReason | null {
  if (!mismatchPaperIds(mismatch).every((id) => visiblePaperIds.has(id))) return "hidden-paper";
  if (access.medicineHidden(mismatchMedicine(mismatch).ingredient)) return "hidden-medicine";
  return null;
}

/**
 * What the viewer can see: papers, the medicine list, mismatches and
 * coverage counts.
 *
 * - The owner (the patient) always sees everything, plus a private note for
 *   each mismatch that someone else in the space cannot see.
 * - A hidden paper reaches no one else: not their papers, mismatches or
 *   coverage counts. Its medicines still reach their medicine list, with no
 *   source, so nothing points back at the paper.
 * - A hidden medicine reaches no one else anywhere, and neither does what
 *   the family said about it.
 * - A person with no sharing entry is not in the space and sees nothing.
 */
export function getView(input: {
  papers: Paper[];
  sharing: SharingChoices;
  viewerId: PersonId;
  ownerId: PersonId;
  /** What the family said. Optional, so the rules can be tested on papers alone. */
  familyItems?: FamilyReportedItem[];
}): View {
  const { papers, sharing, viewerId, ownerId, familyItems = [] } = input;
  const everyMismatch = allMismatches(papers);

  if (viewerId === ownerId) {
    const privateNotes: PrivateNote[] = [];
    for (const mismatch of everyMismatch) {
      const hiddenFrom: PrivateNote["hiddenFrom"] = [];
      for (const [personId, types] of Object.entries(sharing.byPerson) as [PersonId, Record<RecordType, boolean>][]) {
        if (personId === ownerId) continue;
        const access = accessFor(papers, sharing, types);
        const visibleIds = new Set(papers.filter(access.canSeePaper).map((paper) => paper.id));
        const reason = withheldReason(mismatch, visibleIds, access);
        if (reason) hiddenFrom.push({ personId, reason });
      }
      if (hiddenFrom.length > 0) privateNotes.push({ mismatch, hiddenFrom });
    }

    return {
      viewerId,
      isOwner: true,
      papers,
      medicines: papers.flatMap((paper) => paper.medicines),
      mismatches: everyMismatch,
      coverage: coverageOf(papers),
      familyItems,
      privateNotes,
    };
  }

  const types = sharing.byPerson[viewerId];
  if (!types) {
    return {
      viewerId,
      isOwner: false,
      papers: [],
      medicines: [],
      mismatches: [],
      coverage: coverageOf([]),
      familyItems: [],
      privateNotes: [],
    };
  }

  const access = accessFor(papers, sharing, types);
  const visiblePapers = papers.filter(access.canSeePaper).map((paper) => redact(paper, access));
  const visibleIds = new Set(visiblePapers.map((paper) => paper.id));

  // Medicines are their own type: the list is built from every paper, hidden
  // or not. A medicine from a hidden paper keeps no source.
  const medicines: ListedMedicine[] = papers
    .flatMap((paper) => paper.medicines)
    .filter((medicine) => !access.medicineHidden(medicine.ingredient))
    .map((medicine) => ({
      ...medicine,
      source: visibleIds.has(medicine.source.paperId) ? medicine.source : null,
    }));

  return {
    viewerId,
    isOwner: false,
    papers: visiblePapers,
    medicines,
    mismatches: everyMismatch.filter((mismatch) => withheldReason(mismatch, visibleIds, access) === null),
    coverage: coverageOf(visiblePapers),
    // A family item about a hidden medicine would give the medicine away.
    familyItems: familyItems.filter((item) => !access.medicineHidden(item.ingredient)),
    privateNotes: [],
  };
}
