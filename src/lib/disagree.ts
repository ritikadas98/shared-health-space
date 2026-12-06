import { capitalise } from "./format";
import { medicineName, mismatchKey, mismatchMedicine, mismatchPaperIds, questionFor, shortQuestionFor, stoppedOnOtherPaper } from "./questions";
import { medicineKey } from "./mismatch";
import type { Mismatch, Paper, Passage, PassageId, View } from "./types";

// Lays out each mismatch from the view as one short question with the two
// papers under it as proof: what each paper says, in a few words, and which
// paper it is. The card reads in one look; the whole paper is one tap away
// (D36). It arranges what the rules found. It never finds, ranks or drops a
// mismatch itself.

/** What a paper says when the medicine is not on it. Neutral on purpose. */
export const NOT_LISTED = "Not on this list";

export type ExcerptLine = { passage: Passage; differs: boolean };

/** One paper's side of a mismatch: the one line that differs for this medicine, and nothing else. */
export type MismatchSide = {
  paper: Paper;
  /** The differing line alone. Empty when the medicine is not on this paper. */
  lines: ExcerptLine[];
  /** How many other medicine lines the paper has, left out of the excerpt. */
  otherLineCount: number;
  /** The line that differs, for the link to the whole paper. Null when the medicine is not on this paper. */
  differsPassageId: PassageId | null;
  /** True when the medicine is nowhere on this paper. The screen then shows a neutral placeholder line. */
  notListed: boolean;
  /** What this paper says about the medicine, in a few words: "25 mg, once daily", "Stopped" or "Not on this list". */
  says: string;
};

export type Disagreement = {
  key: string;
  /** "Metoprolol succinate". */
  medicine: string;
  /** What differs, in a few neutral words. */
  what: string;
  /** The two papers, in the order the view holds them. */
  sides: MismatchSide[];
  /** The full question, naming both papers. This is what Copy gives. */
  question: string;
  /** The same question in one short line, for the card. */
  shortQuestion: string;
};

/** The lines of a paper that list a medicine, or say one was stopped. */
function medicineLines(paper: Paper): Passage[] {
  const ids = new Set([...paper.medicines, ...paper.stoppedMedicines].map((entry) => entry.source.passageId));
  return paper.passages.filter((passage) => ids.has(passage.id));
}

function sideOf(paper: Paper, mismatch: Mismatch): MismatchSide {
  const key = medicineKey(mismatchMedicine(mismatch));
  const listed = paper.medicines.find((entry) => medicineKey(entry) === key);
  const stopped = paper.stoppedMedicines.find((entry) => medicineKey(entry) === key);
  const differsPassageId = (listed ?? stopped)?.source.passageId ?? null;
  const all = medicineLines(paper);
  return {
    paper,
    lines: all.filter((passage) => passage.id === differsPassageId).map((passage) => ({ passage, differs: true })),
    otherLineCount: all.filter((passage) => passage.id !== differsPassageId).length,
    differsPassageId,
    notListed: differsPassageId === null,
    says: listed ? `${listed.strengthMg} mg, ${listed.frequency}` : stopped ? "Stopped" : NOT_LISTED,
  };
}

function whatDiffers(mismatch: Mismatch, papers: Paper[]): string {
  if (mismatch.kind === "different-dose") return "Two papers give different doses";
  if (stoppedOnOtherPaper(mismatch, papers)) return "Listed on one paper, stopped on the other";
  return "On one paper, not on the other";
}

export function buildDisagreements(view: View, patientName: string): Disagreement[] {
  return view.mismatches.map((mismatch) => {
    const ids = mismatchPaperIds(mismatch);
    // Papers keep the order of the view, so the same paper sits on the same side in every card.
    const papers = view.papers.filter((paper) => ids.includes(paper.id));
    return {
      key: mismatchKey(mismatch),
      medicine: capitalise(medicineName(mismatchMedicine(mismatch))),
      what: whatDiffers(mismatch, view.papers),
      sides: papers.map((paper) => sideOf(paper, mismatch)),
      question: questionFor(mismatch, { papers: view.papers, patientName }),
      shortQuestion: shortQuestionFor(mismatch, { papers: view.papers, patientName }),
    };
  });
}
