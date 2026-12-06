import { PAPER_IDS } from "../data/papers";
import type { PaperId, RecordType } from "../lib/types";

// Plain words used when a question or a large-type card is written from the
// data. Pre-written, like every other "AI" output in the prototype.

/** How a paper is named inside a sentence, and who issued it. */
export type PaperWords = {
  /** The longer name, used once at the start of a dose question. */
  long: string;
  /** The everyday short name. */
  short: string;
  /** Who keeps this list, as a person or place the patient would name. */
  keeper: string;
};

export const PAPER_WORDS: Record<PaperId, PaperWords> = {
  [PAPER_IDS.dischargeSummary]: {
    long: "the hospital discharge",
    short: "the discharge summary",
    keeper: "the hospital",
  },
  [PAPER_IDS.familyDoctorList]: {
    long: "the family doctor's list",
    short: "the family doctor's list",
    keeper: "the family doctor",
  },
};

/** What kind of medicine an ingredient is, in everyday words. Keyed by ingredient, lower case. */
export const MEDICINE_KINDS: Record<string, string> = {
  apixaban: "blood thinner",
};

/** Everyday words for a condition's name. Keyed by the name, lower case. */
export const CONDITION_WORDS: Record<string, string> = {
  "atrial fibrillation": "An irregular heartbeat",
};

/** "once daily" as people say it. */
export const FREQUENCY_WORDS: Record<string, string> = {
  "once daily": "once a day",
  "twice daily": "twice a day",
};

/** A paper's short name, for a source chip and the list it opens. A paper not named here keeps its title. */
export const PAPER_SHORT_NAMES: Record<PaperId, string> = {
  [PAPER_IDS.dischargeSummary]: "Hospital discharge",
  [PAPER_IDS.familyDoctorList]: "Family doctor's list",
  [PAPER_IDS.heartDoctorNote]: "Heart doctor's note",
  [PAPER_IDS.pharmacyLabel]: "Pharmacy label",
  [PAPER_IDS.labReport]: "Lab report",
  [PAPER_IDS.handwrittenPrescription]: "Prescription",
};

/** The record types the patient can share or hide, as she would name them. */
export const RECORD_TYPE_LABELS: Record<RecordType, string> = {
  medicines: "Medicines",
  conditions: "Conditions",
  labs: "Lab results",
  visits: "Visits and hospital stays",
  "mental-health": "Mental health",
  "sexual-health": "Sexual health",
};

/** Said on a line that could not be read, and only there. The same words wherever the record is shown. */
export function unreadableLine(lineNumber: number): string {
  return `Line ${lineNumber} could not be read. Nothing was guessed.`;
}

/** The record the "Add a record" example walks: a photo of the clinic's handwritten prescription. */
export const EXAMPLE_PAPER_ID: PaperId = PAPER_IDS.handwrittenPrescription;

/** Said once a response is given, good or bad. */
export const THANKS = "Thanks. Nothing in the space changed.";

export const FEEDBACK_REASONS = [
  "Doesn't match the record",
  "Something's missing",
  "Hard to understand",
  "Sounded like medical advice",
] as const;
