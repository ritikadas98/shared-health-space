import { CONDITION_WORDS, FREQUENCY_WORDS } from "../content/words";
import { capitalise, countOf, formatDate, listOf } from "./format";
import { medicineName, mismatchKey, mismatchMedicine, questionFor } from "./questions";
import { buildSummary } from "./summary";
import type { Cite, MedicineRow } from "./summary";
import type { FamilyReportedItem, PersonId, SourceRef, View } from "./types";

// "Get someone up to speed": the summary, re-ordered and re-worded for who is
// reading. Every reader gets the same facts (E8). Only the order, the
// grouping and the words change. Nothing here decides what a person may see:
// it only arranges the view.

export type Reader = "doctor" | "caregiver" | "family";

export const READERS: readonly Reader[] = ["doctor", "caregiver", "family"];

export type SpeedLine = { text: string; cites: Cite[] };

/** Marks what a person said, apart from what a paper says (D32). */
export type SpeedTag = { kind: "family" | "no-paper"; by: PersonId; label?: string };

export type SpeedItem = {
  key: string;
  /** The facts this item stands for. A short item can stand for several. */
  factIds: string[];
  heading?: string;
  lines: SpeedLine[];
  tags: SpeedTag[];
};

/** One topic, shown alone in large type. */
export type SpeedCard = { id: string; title: string; note?: string; items: SpeedItem[] };

export type SpeedContext = {
  patientName: string;
  /** A person's first name. */
  nameOf: (id: PersonId) => string;
};

/** Every fact id a set of cards stands for, sorted, each once. */
export function factIdsOf(cards: SpeedCard[]): string[] {
  return [...new Set(cards.flatMap((card) => card.items.flatMap((item) => item.factIds)))].sort();
}

/** One cite per paper, lowest number first. For a short line that stands for many facts. */
function onePerPaper(cites: Cite[]): Cite[] {
  const byNumber = new Map<number, Cite>();
  for (const cite of cites) if (!byNumber.has(cite.number)) byNumber.set(cite.number, cite);
  return [...byNumber.values()].sort((a, b) => a.number - b.number);
}

function medicineFactIds(row: MedicineRow): string[] {
  return [
    ...row.doses.map((dose) => `dose:${row.key}:${dose.strengthMg}:${dose.frequency}`),
    ...(row.stoppedOn.length > 0 ? [`stopped:${row.key}`] : []),
    ...row.familyStopped.map((item) => `family:${item.id}`),
  ];
}

export function buildUpToSpeed(view: View, reader: Reader, context: SpeedContext): SpeedCard[] {
  const { patientName, nameOf } = context;
  const summary = buildSummary(view);
  const plain = reader !== "doctor";

  // Cites keep the numbers the summary gave each paper.
  const numbers = new Map(summary.cites.map((cite) => [cite.source.paperId, cite]));
  const citeOf = (source: SourceRef): Cite[] => {
    const known = numbers.get(source.paperId);
    return known ? [{ number: known.number, source, paperTitle: known.paperTitle, paperDate: known.paperDate }] : [];
  };

  const stoppedTag = (item: FamilyReportedItem): SpeedTag => ({
    kind: "family",
    by: item.reportedBy,
    label: `Stopped, says ${nameOf(item.reportedBy)}`,
  });

  // --- Medicines -----------------------------------------------------------

  const medicineItem = (row: MedicineRow): SpeedItem => {
    const lines: SpeedLine[] = row.doses.map((dose) => ({
      text: `${dose.strengthMg} mg, ${plain ? (FREQUENCY_WORDS[dose.frequency] ?? dose.frequency) : dose.frequency}`,
      cites: dose.cites,
    }));
    if (row.doses.length > 1) lines.push({ text: "The papers give different doses.", cites: [] });
    if (row.stoppedOn.length > 0) {
      lines.push({ text: plain ? "One paper says it was stopped" : "Marked as stopped", cites: row.stoppedOn });
    }
    return {
      key: `medicine:${row.key}`,
      factIds: medicineFactIds(row),
      heading: row.brandNames.length > 0 ? `${row.name} (${row.brandNames.join(", ")})` : row.name,
      lines,
      tags: row.familyStopped.map(stoppedTag),
    };
  };

  const familyItem = (item: FamilyReportedItem): SpeedItem => ({
    key: `family:${item.id}`,
    factIds: [`family:${item.id}`],
    heading: capitalise(item.ingredient),
    lines: item.kind === "taken-no-paper" ? [{ text: `From the drugstore, says ${nameOf(item.reportedBy)}`, cites: [] }] : [],
    tags: [item.kind === "taken-no-paper" ? { kind: "no-paper", by: item.reportedBy } : stoppedTag(item)],
  });

  const medicineItems = summary.medicines.map(medicineItem);
  const familyOnlyItems = summary.familyOnly.map(familyItem);

  /** The family view: every prescribed medicine in one line. What the family said stays tagged. */
  const medicinesInShort: SpeedItem[] =
    summary.medicines.length === 0
      ? []
      : [
          {
            key: "medicines",
            factIds: summary.medicines.flatMap((row) => medicineFactIds(row).filter((id) => !id.startsWith("family:"))),
            lines: [
              {
                text: `${countOf(summary.medicines.length, "prescribed medicine", "prescribed medicines")}: ${listOf(
                  summary.medicines.map((row) => row.name.toLowerCase()),
                )}.`,
                cites: onePerPaper(summary.medicines.flatMap((row) => [...row.doses.flatMap((dose) => dose.cites), ...row.stoppedOn])),
              },
            ],
            tags: [],
          },
          ...summary.medicines.flatMap((row) => row.familyStopped.map(familyItem)),
        ];

  // --- Conditions ----------------------------------------------------------

  const conditionItems: SpeedItem[] = summary.conditions.map((row) => {
    const words = plain ? CONDITION_WORDS[row.name.toLowerCase()] : undefined;
    return {
      key: `condition:${row.name}`,
      factIds: [`condition:${row.name.toLowerCase()}`],
      lines: [{ text: words ? `${words} (${row.name.toLowerCase()})` : row.name, cites: row.cites }],
      tags: [],
    };
  });

  const conditionsInShort: SpeedItem[] =
    summary.conditions.length === 0
      ? []
      : [
          {
            key: "conditions",
            factIds: conditionItems.flatMap((item) => item.factIds),
            lines: [
              {
                text: `Conditions on the papers: ${listOf(summary.conditions.map((row) => row.name.toLowerCase()))}.`,
                cites: onePerPaper(summary.conditions.flatMap((row) => row.cites)),
              },
            ],
            tags: [],
          },
        ];

  // --- Events and lab results ----------------------------------------------

  const sourceKey = (source: SourceRef) => `${source.paperId}/${source.passageId}`;
  // A line with no date of its own is something still to come, such as a follow-up.
  const planned = new Set(
    view.papers.flatMap((paper) => paper.events.filter((event) => event.date === undefined).map((event) => sourceKey(event.source))),
  );
  const labs = new Map(view.papers.flatMap((paper) => paper.labs.map((lab) => [sourceKey(lab.source), lab] as const)));

  const eventItems: SpeedItem[] = summary.events.map((row) => {
    const lab = labs.get(row.key);
    let text = row.text;
    // Only what the paper says. The number is never read as high or low.
    if (lab) {
      text = plain
        ? `Blood test on ${formatDate(lab.takenOn)}. ${lab.name}: ${lab.value} ${lab.unit}`
        : `${lab.name}: ${lab.value} ${lab.unit}, ${formatDate(lab.takenOn)}`;
    } else if (planned.has(row.key) && reader === "caregiver") text = `Coming up: ${row.text}`;
    return { key: `event:${row.key}`, factIds: [`event:${row.key}`], lines: [{ text, cites: row.cites }], tags: [] };
  });

  const happened = summary.events.filter((row) => !labs.has(row.key) && !planned.has(row.key));
  const comingUp = summary.events.filter((row) => planned.has(row.key));
  const labRows = summary.events.filter((row) => labs.has(row.key));
  const plainEvent = (row: (typeof summary.events)[number]): SpeedItem => ({
    key: `event:${row.key}`,
    factIds: [`event:${row.key}`],
    lines: [{ text: row.text, cites: row.cites }],
    tags: [],
  });
  const labsInShort: SpeedItem[] =
    labRows.length === 0
      ? []
      : [
          {
            key: "labs",
            factIds: labRows.map((row) => `event:${row.key}`),
            lines: [
              {
                text: `Blood test results, ${listOf([
                  ...new Set(labRows.map((row) => formatDate(labs.get(row.key)?.takenOn ?? ""))),
                ])}: ${listOf(labRows.map((row) => labs.get(row.key)?.name ?? ""))}.`,
                cites: onePerPaper(labRows.flatMap((row) => row.cites)),
              },
            ],
            tags: [],
          },
        ];

  // --- Open questions, one per mismatch from the view ----------------------

  const questionItems: SpeedItem[] = view.mismatches.map((mismatch) => {
    const sources = mismatch.kind === "different-dose" ? [mismatch.a.source, mismatch.b.source] : [mismatch.present.source];
    return {
      key: `question:${mismatchKey(mismatch)}`,
      factIds: [`question:${mismatchKey(mismatch)}`],
      lines: [{ text: questionFor(mismatch, { papers: view.papers, patientName }), cites: sources.flatMap(citeOf) }],
      tags: [],
    };
  });

  const questionsInShort: SpeedItem[] =
    view.mismatches.length === 0
      ? []
      : [
          {
            key: "questions",
            factIds: questionItems.flatMap((item) => item.factIds),
            lines: [
              {
                text: `The papers say different things about ${listOf(
                  view.mismatches.map((mismatch) => medicineName(mismatchMedicine(mismatch))),
                )}. ${countOf(view.mismatches.length, "question is", "questions are")} ready for the doctor or pharmacist.`,
                cites: onePerPaper(questionItems.flatMap((item) => item.lines.flatMap((line) => line.cites))),
              },
            ],
            tags: [],
          },
        ];

  // --- Care team and places ------------------------------------------------

  const placeItems: SpeedItem[] = summary.doctors.map((row) => ({
    key: `place:${row.name}`,
    factIds: [`place:${row.name}`],
    lines: [{ text: row.name, cites: row.cites }],
    tags: [],
  }));

  const placesInShort: SpeedItem[] =
    summary.doctors.length === 0
      ? []
      : [
          {
            key: "places",
            factIds: placeItems.flatMap((item) => item.factIds),
            lines: [
              {
                text: `Care comes from ${listOf(summary.doctors.map((row) => row.name))}.`,
                cites: onePerPaper(summary.doctors.flatMap((row) => row.cites)),
              },
            ],
            tags: [],
          },
        ];

  // --- The same facts, in the order each reader needs ----------------------

  const ONLY_DOCTOR_CAN_SAY = "Two papers say different things. Only the doctor or pharmacist can say which is right.";
  const AS_WRITTEN = "Prescribed, as written on the papers.";
  const cards: Record<Reader, SpeedCard[]> = {
    doctor: [
      { id: "medicines", title: "Prescribed medicines and doses", note: AS_WRITTEN, items: medicineItems },
      { id: "family", title: "Not prescribed. Said by family", items: familyOnlyItems },
      { id: "conditions", title: "Conditions", items: conditionItems },
      { id: "events", title: "Recent hospital stay and results", items: eventItems },
      { id: "questions", title: "Open questions", note: ONLY_DOCTOR_CAN_SAY, items: questionItems },
      { id: "places", title: "Care team and places", items: placeItems },
    ],
    caregiver: [
      { id: "medicines", title: "What is prescribed each day", note: AS_WRITTEN, items: medicineItems },
      { id: "family", title: "Not prescribed. Said by family", items: familyOnlyItems },
      { id: "events", title: "What changed recently", items: eventItems },
      { id: "questions", title: "Questions for the doctor or pharmacist", note: ONLY_DOCTOR_CAN_SAY, items: questionItems },
      { id: "conditions", title: `${patientName}'s conditions`, items: conditionItems },
      { id: "places", title: "Which clinics to call", items: placeItems },
    ],
    family: [
      { id: "events", title: "What happened recently", items: [...happened.map(plainEvent), ...labsInShort] },
      { id: "coming-up", title: "What is coming up", items: [...comingUp.map(plainEvent), ...questionsInShort] },
      {
        id: "today",
        title: `${patientName}'s health in short`,
        items: [...conditionsInShort, ...medicinesInShort, ...familyOnlyItems, ...placesInShort],
      },
    ],
  };

  // A topic with nothing in it is left out.
  return cards[reader].filter((card) => card.items.length > 0);
}
