import { PAPER_SHORT_NAMES, PAPER_WORDS } from "../content/words";
import { PAPER_IDS } from "../data/papers";
import { buildChanges } from "./changes";
import { buildDisagreements } from "./disagree";
import type { Disagreement, MismatchSide } from "./disagree";
import { capitalise, formatDate } from "./format";
import { medicineName, stoppedOnOtherPaper } from "./questions";
import { HEADER_PASSAGE_ID } from "./summary";
import type { Cite } from "./summary";
import type { View } from "./types";

// "Ask a follow-up": a few preset questions, each with a reply written from
// the view. A reply says what each record says, with the record behind every
// line, and leaves the answer to the doctor or pharmacist. It
// never picks a dose and never reads a number as good or bad. A question
// whose records the viewer cannot see is not offered.

export const DOSE_QUESTION = "So which dose is right?";

/** One line of a reply. `about` is the short spoken name for its source. */
export type AskLine = { text: string; about: string; cites: Cite[] };

export type AskItem = {
  id: string;
  /** The preset question, as the chip and the thread show it. */
  question: string;
  /** One line that opens the reply. */
  lead: string;
  /** What each record says, one line per record. */
  lines: AskLine[];
  /** Who can answer, since the records cannot. */
  close: string;
  /** The question to take to the doctor, when the rules already wrote one. */
  toAsk?: { short: string; full: string; what: string };
};

function paperWords(side: MismatchSide): string {
  return PAPER_WORDS[side.paper.id]?.long ?? `the ${side.paper.title.toLowerCase()}`;
}

/** One record's side as a sentence: "The hospital discharge says metoprolol succinate 25 mg, once daily." */
function sideLine(side: MismatchSide, ingredient: string): AskLine {
  const { paper, differsPassageId } = side;
  const listed = paper.medicines.find((entry) => entry.source.passageId === differsPassageId);
  const says = listed
    ? `says ${medicineName(listed)} ${listed.strengthMg} mg, ${listed.frequency}`
    : side.notListed
      ? `does not list ${ingredient}`
      : `says ${ingredient} was stopped`;
  return {
    text: `${capitalise(paperWords(side))} ${says}.`,
    about: `${ingredient} in ${paperWords(side)}`,
    cites: [{ number: 0, source: { paperId: paper.id, passageId: differsPassageId ?? HEADER_PASSAGE_ID }, paperTitle: paper.title, paperDate: paper.date }],
  };
}

function fromDisagreement(id: string, question: string, item: Disagreement, ingredient: string, whose: string): AskItem {
  return {
    id,
    question,
    lead: `${item.what}.`,
    lines: item.sides.map((side) => sideLine(side, ingredient)),
    close: `The records do not say which is current. ${whose} doctor or pharmacist can answer that.`,
    toAsk: { short: item.shortQuestion, full: item.question, what: `the question about ${item.medicine.toLowerCase()}` },
  };
}

export function buildAsk(view: View, patientName: string): AskItem[] {
  const whose = view.isOwner ? "Your" : `${patientName}'s`;
  const disagreements = buildDisagreements(view, patientName);
  const items: AskItem[] = [];

  const dose = view.mismatches.findIndex((mismatch) => mismatch.kind === "different-dose");
  const doseItem = disagreements[dose];
  const doseMismatch = view.mismatches[dose];
  if (doseItem && doseMismatch?.kind === "different-dose") {
    items.push(fromDisagreement("dose", DOSE_QUESTION, doseItem, doseMismatch.a.ingredient, whose));
  }

  const stopped = view.mismatches.findIndex((mismatch) => stoppedOnOtherPaper(mismatch, view.papers));
  const stoppedItem = disagreements[stopped];
  const stoppedMismatch = view.mismatches[stopped];
  if (stoppedItem && stoppedMismatch?.kind === "missing-on-one") {
    const { ingredient } = stoppedMismatch.present;
    items.push(fromDisagreement("stopped", `Was ${ingredient} stopped?`, stoppedItem, ingredient, whose));
  }

  const lab = buildChanges(view).find((group) => group.paper.id === PAPER_IDS.labReport);
  if (lab) {
    const name = (PAPER_SHORT_NAMES[lab.paper.id] ?? lab.paper.title).toLowerCase();
    items.push({
      id: "lab",
      question: "What did the kidney lab say?",
      lead: `The ${name} of ${formatDate(lab.paper.date)} says:`,
      lines: lab.rows.map((row) => ({ text: `${row.text}.`, about: row.text, cites: row.cites })),
      close: `The report gives the numbers only. ${whose} doctor can say what they mean.`,
    });
  }
  return items;
}
