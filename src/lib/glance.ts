import { MEDICINE_KINDS, PAPER_WORDS } from "../content/words";
import { PAPER_IDS } from "../data/papers";
import { capitalise, formatDate } from "./format";
import type { Cite } from "./summary";
import type { View } from "./types";

// "At a glance": the few short lines the summary leads with. It only
// rephrases what the view already holds. It adds no fact, and a paper or
// medicine the viewer cannot see never reaches it.

export type Glance = {
  /** What changed lately, with the paper behind it. Null when the view has nothing to say. */
  changed: { text: string; cites: Cite[] } | null;
  /** One question per mismatch the rules found. */
  questionCount: number;
};

/** "24 Nov", from an ISO date. */
export function dayAndMonth(iso: string): string {
  return formatDate(iso).replace(/ \d{4}$/, "");
}

export function buildGlance(view: View): Glance {
  const discharge = view.papers.find((paper) => paper.id === PAPER_IDS.dischargeSummary);
  let changed: Glance["changed"] = null;
  if (discharge) {
    const sentences = [`Back from hospital on ${dayAndMonth(discharge.date)}.`];
    // A medicine the rules found on the discharge summary and on no earlier list.
    for (const mismatch of view.mismatches) {
      if (mismatch.kind !== "missing-on-one" || mismatch.present.source.paperId !== discharge.id) continue;
      const kind = MEDICINE_KINDS[mismatch.present.ingredient];
      // The discharge summary is the hospital's paper, so the hospital is the one who started it.
      const keeper = PAPER_WORDS[discharge.id]?.keeper;
      if (kind) sentences.push(keeper ? `${capitalise(keeper)} started a new ${kind}.` : `A new ${kind} was started.`);
    }
    const stay = discharge.events.find((event) => event.date !== undefined) ?? discharge.events[0];
    changed = {
      text: sentences.join(" "),
      cites: stay ? [{ number: 0, source: stay.source, paperTitle: discharge.title, paperDate: discharge.date }] : [],
    };
  }
  return { changed, questionCount: view.mismatches.length };
}
