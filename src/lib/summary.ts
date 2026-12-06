import { formatDate } from "./format";
import { medicineKey } from "./mismatch";
import type { FamilyReportedItem, Frequency, Paper, PaperId, SourceRef, View } from "./types";

// Turns a view into the summary's sections. It only arranges what getView
// already allowed: it never decides what a person may see. Pure, so the
// screen stays thin and the arrangement can be tested.

/**
 * A source that points at a paper's own header (who issued it), not at one of
 * its lines. Used for the Doctors section.
 */
export const HEADER_PASSAGE_ID = "header";

/** One paper behind a fact. Papers are numbered in reading order. A line's chip gathers its cites. */
export type Cite = { number: number; source: SourceRef; paperTitle: string; /** ISO date of the paper. */ paperDate: string };

export type ConditionRow = { name: string; cites: Cite[] };

/** One strength and frequency of a medicine, with every paper that lists it. */
export type DoseLine = { strengthMg: number; frequency: Frequency; cites: Cite[] };

export type MedicineRow = {
  key: string;
  /** What is inside, with the salt form: "Metoprolol succinate". */
  name: string;
  /** Brand names a paper used for it, such as Lipitor. */
  brandNames: string[];
  /** More than one line means the papers give different doses. Neither is picked. */
  doses: DoseLine[];
  /** Papers that say it was stopped. */
  stoppedOn: Cite[];
  /** Family members who say it was stopped. Not a paper fact. */
  familyStopped: FamilyReportedItem[];
};

export type EventRow = { key: string; text: string; cites: Cite[] };

/** A clinic, practice or other place named on a paper, with the papers it issued. */
export type DoctorRow = { name: string; cites: Cite[] };

export type Summary = {
  paperCount: number;
  /** ISO date of the newest paper, or null with no papers. */
  latestPaperDate: string | null;
  conditions: ConditionRow[];
  medicines: MedicineRow[];
  /** Family-reported items that sit on no prescribed medicine's row. */
  familyOnly: FamilyReportedItem[];
  events: EventRow[];
  doctors: DoctorRow[];
  /** Every chip, in reading order. */
  cites: Cite[];
};

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "25 mg, once daily". */
export function doseText(dose: Pick<DoseLine, "strengthMg" | "frequency">): string {
  return `${dose.strengthMg} mg, ${dose.frequency}`;
}

export function buildSummary(view: View): Summary {
  const papers = new Map<PaperId, Paper>(view.papers.map((paper) => [paper.id, paper]));
  const numbers = new Map<PaperId, number>();
  const cites: Cite[] = [];

  // Papers are numbered in the order the summary first cites them.
  const numberOf = (paperId: PaperId): number => {
    let number = numbers.get(paperId);
    if (number === undefined) {
      number = numbers.size + 1;
      numbers.set(paperId, number);
    }
    return number;
  };
  const cite = (source: SourceRef): Cite => {
    const paper = papers.get(source.paperId);
    const made = { number: numberOf(source.paperId), source, paperTitle: paper?.title ?? "", paperDate: paper?.date ?? "" };
    cites.push(made);
    return made;
  };
  /** The chips of one row, lowest number first. Papers not cited before keep their order. */
  const citeAll = (sources: SourceRef[]): Cite[] => {
    const known = sources.filter((source) => numbers.has(source.paperId));
    const fresh = sources.filter((source) => !numbers.has(source.paperId));
    known.sort((a, b) => numberOf(a.paperId) - numberOf(b.paperId));
    return [...known, ...fresh].map(cite);
  };

  // Rows are gathered first and cited after, row by row, so the numbers and
  // the list of chips both follow the reading order.
  const gather = <T extends { name: string }>(facts: T[], sourceOf: (fact: T) => SourceRef) => {
    const rows: { name: string; sources: SourceRef[] }[] = [];
    for (const fact of facts) {
      const row = rows.find((entry) => entry.name.toLowerCase() === fact.name.toLowerCase());
      if (row) row.sources.push(sourceOf(fact));
      else rows.push({ name: fact.name, sources: [sourceOf(fact)] });
    }
    return rows;
  };

  // Conditions: one row per name, with every paper that names it.
  const conditions: ConditionRow[] = gather(
    view.papers.flatMap((paper) => paper.conditions),
    (condition) => condition.source,
  ).map((row) => ({ name: row.name, cites: citeAll(row.sources) }));

  // Medicines: grouped the way the mismatch rules match them, by what is inside.
  type Draft = Omit<MedicineRow, "doses" | "stoppedOn"> & {
    doses: { strengthMg: number; frequency: Frequency; sources: SourceRef[] }[];
  };
  const drafts: Draft[] = [];
  for (const medicine of view.medicines) {
    const key = medicineKey(medicine);
    let draft = drafts.find((entry) => entry.key === key);
    if (!draft) {
      const name = capitalise([medicine.ingredient, medicine.saltForm].filter(Boolean).join(" "));
      draft = { key, name, brandNames: [], doses: [], familyStopped: [] };
      drafts.push(draft);
    }
    if (medicine.brandName && !draft.brandNames.includes(medicine.brandName)) draft.brandNames.push(medicine.brandName);
    let dose = draft.doses.find(
      (entry) => entry.strengthMg === medicine.strengthMg && entry.frequency === medicine.frequency,
    );
    if (!dose) {
      dose = { strengthMg: medicine.strengthMg, frequency: medicine.frequency, sources: [] };
      draft.doses.push(dose);
    }
    // A medicine from a paper the viewer cannot see has no source, so no chip.
    if (medicine.source) dose.sources.push(medicine.source);
  }

  const stopped = view.papers.flatMap((paper) => paper.stoppedMedicines);
  const familyOnly: FamilyReportedItem[] = [];
  for (const item of view.familyItems) {
    const draft =
      item.kind === "stopped" ? drafts.find((entry) => entry.key === medicineKey({ ingredient: item.ingredient })) : undefined;
    if (draft) draft.familyStopped.push(item);
    else familyOnly.push(item);
  }

  const medicines: MedicineRow[] = drafts.map((draft) => ({
    ...draft,
    doses: draft.doses.map(({ sources, ...dose }) => ({ ...dose, cites: citeAll(sources) })),
    stoppedOn: citeAll(stopped.filter((entry) => medicineKey(entry) === draft.key).map((entry) => entry.source)),
  }));

  // Events and lab results, oldest first. An undated line takes its paper's date.
  const dated: { date: string; row: () => EventRow }[] = [];
  for (const paper of view.papers) {
    for (const event of paper.events) {
      dated.push({
        date: event.date ?? paper.date,
        row: () => ({ key: `${event.source.paperId}/${event.source.passageId}`, text: event.description, cites: [cite(event.source)] }),
      });
    }
    for (const lab of paper.labs) {
      dated.push({
        date: lab.takenOn,
        // Only what the paper says. The number is never read as high or low.
        row: () => ({
          key: `${lab.source.paperId}/${lab.source.passageId}`,
          text: `${lab.name}: ${lab.value} ${lab.unit}, blood taken ${formatDate(lab.takenOn)}`,
          cites: [cite(lab.source)],
        }),
      });
    }
  }
  const events = dated
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index)
    .map((entry) => entry.row());

  // The places that issued the papers. No doctor is named on any paper.
  const doctors: DoctorRow[] = gather(
    view.papers.map((paper) => ({ name: paper.source, id: paper.id })),
    (paper) => ({ paperId: paper.id, passageId: HEADER_PASSAGE_ID }),
  ).map((row) => ({ name: row.name, cites: citeAll(row.sources) }));

  const dates = view.papers.map((paper: Paper) => paper.date).sort();
  return {
    paperCount: view.papers.length,
    latestPaperDate: dates[dates.length - 1] ?? null,
    conditions,
    medicines,
    familyOnly,
    events,
    doctors,
    cites,
  };
}

/** What a dose line is about, for its chip's spoken label: "metoprolol succinate 25 mg once daily". */
export function aboutDose(row: Pick<MedicineRow, "name">, dose: Pick<DoseLine, "strengthMg" | "frequency">): string {
  return `${row.name.toLowerCase()} ${dose.strengthMg} mg ${dose.frequency}`;
}

/** "aspirin marked as stopped". */
export function aboutStopped(row: Pick<MedicineRow, "name">): string {
  return `${row.name.toLowerCase()} marked as stopped`;
}

/** One line of the summary that carries a chip: what it is about, and the papers behind it. */
export type ChipLine = { about: string; cites: Cite[] };

/** Every line with a chip, in reading order. Each chip stands for all the papers behind its line. */
export function chipLines(summary: Summary): ChipLine[] {
  return [
    ...summary.conditions.map((row) => ({ about: row.name, cites: row.cites })),
    ...summary.medicines.flatMap((row) => [
      ...row.doses.map((dose) => ({ about: aboutDose(row, dose), cites: dose.cites })),
      { about: aboutStopped(row), cites: row.stoppedOn },
    ]),
    ...summary.events.map((row) => ({ about: row.text, cites: row.cites })),
    ...summary.doctors.map((row) => ({ about: row.name, cites: row.cites })),
  ].filter((line) => line.cites.length > 0);
}
