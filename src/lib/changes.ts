import { PAPER_IDS } from "../data/papers";
import { dayAndMonth } from "./glance";
import type { Cite } from "./summary";
import type { LabResult, Paper, View } from "./types";

// "What changed": what the newest records say against the earlier ones.
// Worked out from the view, so a record the viewer cannot see never reaches
// it. Each line gives the numbers or the date as the record has them. It
// never reads a number as good or bad.

export type ChangeRow = {
  key: string;
  /** One plain line: "eGFR 44, was 53 in June". */
  text: string;
  cites: Cite[];
};

/** The changes one record brings, under that record's name. */
export type ChangeGroup = { paper: Paper; rows: ChangeRow[] };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "June", or "June 2025" when the year is not the newer result's year. */
function monthOf(iso: string, thisYear: string): string {
  const [year = "", month = ""] = iso.split("-");
  const name = MONTHS[Number(month) - 1] ?? iso;
  return year === thisYear ? name : `${name} ${year}`;
}

/** "eGFR 44, was 53 in June". The numbers only, as the report has them. */
export function labChangeText(lab: LabResult): string | null {
  if (!lab.previous) return null;
  return `${lab.name} ${lab.value}, was ${lab.previous.value} in ${monthOf(lab.previous.takenOn, lab.takenOn.slice(0, 4))}`;
}

function citeOf(paper: Paper, passageId: string): Cite {
  return { number: 0, source: { paperId: paper.id, passageId }, paperTitle: paper.title, paperDate: paper.date };
}

/** Newest record first. A record with nothing to compare has no group. */
export function buildChanges(view: View): ChangeGroup[] {
  const groups: ChangeGroup[] = [];
  for (const paper of view.papers) {
    const rows: ChangeRow[] = [];
    for (const lab of paper.labs) {
      const text = labChangeText(lab);
      if (text) rows.push({ key: lab.source.passageId, text, cites: [citeOf(paper, lab.source.passageId)] });
    }
    if (paper.id === PAPER_IDS.dischargeSummary) {
      const stay = paper.events.find((event) => event.date !== undefined);
      if (stay) {
        rows.push({ key: stay.source.passageId, text: `Back from hospital on ${dayAndMonth(paper.date)}`, cites: [citeOf(paper, stay.source.passageId)] });
      }
    }
    if (rows.length > 0) groups.push({ paper, rows });
  }
  return groups.sort((a, b) => b.paper.date.localeCompare(a.paper.date));
}
