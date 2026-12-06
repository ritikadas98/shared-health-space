import { MEDICINE_KINDS, PAPER_WORDS } from "../content/words";
import { capitalise } from "./format";
import { medicineKey } from "./mismatch";
import type { Medicine, Mismatch, Paper, PaperId } from "./types";

// One plain question per mismatch, for the doctor or pharmacist (D18).
// Written from the mismatch itself, so a new mismatch gets a question with no
// extra work. A question never says which paper is right, never ranks, and
// never tells anyone what to do.

export type QuestionContext = {
  /** The papers the viewer can see, from the view. */
  papers: Paper[];
  /** The patient's first name. */
  patientName: string;
};

/** The medicine a mismatch is about. */
export function mismatchMedicine(mismatch: Mismatch): Medicine {
  return mismatch.kind === "different-dose" ? mismatch.a : mismatch.present;
}

/** The two papers a mismatch is between. */
export function mismatchPaperIds(mismatch: Mismatch): [PaperId, PaperId] {
  return mismatch.kind === "different-dose"
    ? [mismatch.a.source.paperId, mismatch.b.source.paperId]
    : [mismatch.present.source.paperId, mismatch.missingFrom];
}

/** A stable id for a mismatch: what kind, which medicine, which two papers. */
export function mismatchKey(mismatch: Mismatch): string {
  return [mismatch.kind, medicineKey(mismatchMedicine(mismatch)), ...mismatchPaperIds(mismatch)].join("/");
}

/** "metoprolol succinate": what is inside, with the salt form. */
export function medicineName(medicine: Pick<Medicine, "ingredient" | "saltForm">): string {
  return [medicine.ingredient, medicine.saltForm].filter(Boolean).join(" ");
}

/**
 * True when the paper the medicine is missing from says, in its own words,
 * that the medicine was stopped.
 */
export function stoppedOnOtherPaper(mismatch: Mismatch, papers: Paper[]): boolean {
  if (mismatch.kind !== "missing-on-one") return false;
  const other = papers.find((paper) => paper.id === mismatch.missingFrom);
  const key = medicineKey(mismatch.present);
  return other?.stoppedMedicines.some((stopped) => medicineKey(stopped) === key) ?? false;
}

export function questionFor(mismatch: Mismatch, context: QuestionContext): string {
  const { papers, patientName } = context;
  const paperOf = (id: PaperId) => papers.find((paper) => paper.id === id);
  const words = (id: PaperId, form: "long" | "short"): string => {
    const title = paperOf(id)?.title;
    return PAPER_WORDS[id]?.[form] ?? (title ? `the ${title.toLowerCase()}` : "the other paper");
  };

  if (mismatch.kind === "different-dose") {
    const { a, b } = mismatch;
    const otherDose = a.frequency === b.frequency ? `${b.strengthMg} mg` : `${b.strengthMg} mg ${b.frequency}`;
    return [
      `${capitalise(words(a.source.paperId, "long"))} lists ${medicineName(a)} ${a.strengthMg} mg ${a.frequency}.`,
      `${capitalise(words(b.source.paperId, "short"))} says ${otherDose}.`,
      `Which dose should ${patientName} take now?`,
    ].join(" ");
  }

  const { present, missingFrom } = mismatch;
  const listed = words(present.source.paperId, "short");
  const other = words(missingFrom, "short");
  const name = medicineName(present);

  if (stoppedOnOtherPaper(mismatch, papers)) {
    return [
      `${capitalise(other)} says ${present.ingredient} was stopped.`,
      `${capitalise(listed)} still has ${name} ${present.strengthMg} mg.`,
      `Should ${patientName} still take ${present.ingredient}?`,
    ].join(" ");
  }

  // "New" only when the paper that lists it is the later of the two.
  const listedDate = paperOf(present.source.paperId)?.date;
  const otherDate = paperOf(missingFrom)?.date;
  const newer = listedDate !== undefined && otherDate !== undefined && listedDate > otherDate;
  const kind = MEDICINE_KINDS[present.ingredient.toLowerCase()];
  const kindWords = kind ? `, ${newer ? "a new" : "a"} ${kind}` : "";
  const keeper = PAPER_WORDS[missingFrom]?.keeper;
  return [
    `${capitalise(listed)} lists ${name} ${present.strengthMg} mg ${present.frequency}${kindWords}.`,
    `It is not on ${other}.`,
    keeper ? `Does ${keeper} know about it?` : "Should it be on that list?",
  ].join(" ");
}

/**
 * The question as the card shows it: one short line, because the two papers
 * sit right under it. Copying gives the full question from questionFor, which
 * names both papers so it makes sense on its own (D36).
 */
export function shortQuestionFor(mismatch: Mismatch, context: QuestionContext): string {
  const { papers, patientName } = context;
  if (mismatch.kind === "different-dose") {
    const { a, b } = mismatch;
    const dose = (m: Medicine) => (a.frequency === b.frequency ? `${m.strengthMg} mg` : `${m.strengthMg} mg ${m.frequency}`);
    return `Which dose should ${patientName} take now: ${dose(a)} or ${dose(b)}?`;
  }
  const { present, missingFrom } = mismatch;
  if (stoppedOnOtherPaper(mismatch, papers)) return `Should ${patientName} still take ${present.ingredient}?`;
  const keeper = PAPER_WORDS[missingFrom]?.keeper;
  return keeper ? `Does ${keeper} know about ${present.ingredient}?` : `Should ${present.ingredient} be on both lists?`;
}
