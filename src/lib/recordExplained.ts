import { FREQUENCY_WORDS, MEDICINE_KINDS, PAPER_WORDS } from "../content/words";
import { capitalise } from "./format";
import { medicineKey } from "./mismatch";
import { medicineName, mismatchKey, mismatchMedicine, shortQuestionFor } from "./questions";
import type { Medicine, Paper, PaperId, View } from "./types";

// Screen 7: one record in plain words, and what changed since the last
// record that lists every medicine. It arranges what the view already holds.
// It never says which record is right, and never reads a number.

/** One medicine on the record, as people would say it. */
export type ExplainedMedicine = {
  key: string;
  /** "Apixaban". */
  name: string;
  /** "blood thinner", when the words file has one for this ingredient. */
  kind?: string;
  /** "5 mg, twice a day". */
  dose: string;
};

/** How one medicine on this record compares with the earlier one. */
export type ChangeLine = {
  key: string;
  name: string;
  kind: "same-dose" | "different-dose" | "not-listed";
  /** "Same as the hospital: 25 mg, once a day. The family doctor's list says 50 mg, once a day." */
  text: string;
};

/** A question the fixed rules already wrote about a medicine on this record. */
export type OpenQuestion = { key: string; question: string };

export type RecordExplained = {
  medicines: ExplainedMedicine[];
  /** Lines that could not be read. Nothing is guessed for them. */
  unreadableCount: number;
  /** The record this one is compared with, or null when the viewer has no earlier full list. */
  comparedWith: { paper: Paper; words: string } | null;
  changes: ChangeLine[];
  questions: OpenQuestion[];
};

function plainDose(medicine: Pick<Medicine, "strengthMg" | "frequency">): string {
  return `${medicine.strengthMg} mg, ${FREQUENCY_WORDS[medicine.frequency] ?? medicine.frequency}`;
}

/** How a record is named inside a sentence: "the discharge summary". */
export function recordWords(paper: Pick<Paper, "id" | "title">): string {
  return PAPER_WORDS[paper.id]?.short ?? `the ${paper.title.toLowerCase()}`;
}

/**
 * The last record before this one that sets out to list every medicine.
 * Only records the viewer can see are looked at, so nothing hidden is named.
 */
export function lastFullList(view: View, paperId: PaperId): Paper | null {
  const paper = view.papers.find((entry) => entry.id === paperId);
  if (!paper) return null;
  const earlier = view.papers.filter((entry) => entry.id !== paperId && entry.listsAllMedicines && entry.date <= paper.date);
  return earlier.reduce<Paper | null>((latest, entry) => (latest === null || entry.date > latest.date ? entry : latest), null);
}

/** How a record is named as a source: "the hospital". */
function keeperWords(paper: Pick<Paper, "id" | "title">): string {
  return PAPER_WORDS[paper.id]?.keeper ?? recordWords(paper);
}

/**
 * What another full list says about the same medicine, when it differs. Named
 * on the same line so a question about it below reads on the first pass.
 */
function otherNote(medicine: Medicine, other: Paper): string | null {
  const key = medicineKey(medicine);
  const there = other.medicines.filter((entry) => medicineKey(entry) === key);
  const first = there[0];
  if (!first) return `Not on ${PAPER_WORDS[other.id]?.long ?? recordWords(other)}.`;
  if (there.some((entry) => plainDose(entry) === plainDose(medicine))) return null;
  return `${capitalise(PAPER_WORDS[other.id]?.long ?? recordWords(other))} says ${plainDose(first)}.`;
}

function changeFor(medicine: Medicine, earlier: Paper, others: Paper[]): ChangeLine {
  const key = medicineKey(medicine);
  const name = capitalise(medicineName(medicine));
  const before = earlier.medicines.filter((entry) => medicineKey(entry) === key);
  const first = before[0];
  const notes = others.map((other) => otherNote(medicine, other)).filter((note): note is string => note !== null);
  const withNotes = (text: string): string => [text, ...notes].join(" ");
  if (!first) return { key, name, kind: "not-listed", text: withNotes(`Not listed in ${recordWords(earlier)}.`) };
  if (before.some((entry) => plainDose(entry) === plainDose(medicine))) {
    return { key, name, kind: "same-dose", text: withNotes(`Same as ${keeperWords(earlier)}: ${plainDose(medicine)}.`) };
  }
  return {
    key,
    name,
    kind: "different-dose",
    text: withNotes(`${plainDose(medicine)} here. ${capitalise(recordWords(earlier))} says ${plainDose(first)}.`),
  };
}

/** The record in plain words, or null when the viewer may not see it. */
export function explainRecord(view: View, paperId: PaperId, patientName: string): RecordExplained | null {
  const paper = view.papers.find((entry) => entry.id === paperId);
  if (!paper) return null;
  const earlier = lastFullList(view, paperId);
  const keys = new Set(paper.medicines.map(medicineKey));
  return {
    medicines: paper.medicines.map((medicine) => ({
      key: medicineKey(medicine),
      name: capitalise(medicineName(medicine)),
      kind: MEDICINE_KINDS[medicine.ingredient.toLowerCase()],
      dose: plainDose(medicine),
    })),
    unreadableCount: paper.passages.filter((passage) => passage.unreadable).length,
    comparedWith: earlier ? { paper: earlier, words: recordWords(earlier) } : null,
    changes: earlier
      ? paper.medicines.map((medicine) =>
          changeFor(
            medicine,
            earlier,
            view.papers.filter((entry) => entry.listsAllMedicines && entry.id !== paperId && entry.id !== earlier.id),
          ),
        )
      : [],
    // The questions the rules already found, kept in the view's order. None is written here.
    questions: view.mismatches
      .filter((mismatch) => keys.has(medicineKey(mismatchMedicine(mismatch))))
      .map((mismatch) => ({
        key: mismatchKey(mismatch),
        question: shortQuestionFor(mismatch, { papers: view.papers, patientName }),
      })),
  };
}
