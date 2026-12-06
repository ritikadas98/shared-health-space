// Shared types for the made-up story data and the two rule modules.
// No React here. Everything is plain data.

export type PersonId = "clara" | "stevie" | "sam";

export type Person = {
  id: PersonId;
  firstName: string;
  fullName: string;
  /** patient: the person the space is about. helper: started the space. caregiver: new to the care. */
  role: "patient" | "helper" | "caregiver";
  /** How this person relates to the patient, in plain words. */
  relation: string;
  age?: number;
};

export type PaperId = string;
export type PassageId = string;

/** How a paper looks in the story. */
export type PaperType = "portal record" | "PDF" | "photo" | "file";

/** The record types the patient can share or hide, per person. Medicines are their own type. */
export type RecordType =
  | "medicines"
  | "conditions"
  | "labs"
  | "visits"
  | "mental-health"
  | "sexual-health";

export const RECORD_TYPES: readonly RecordType[] = [
  "medicines",
  "conditions",
  "labs",
  "visits",
  "mental-health",
  "sexual-health",
];

/** These start hidden for everyone but the patient (D22). */
export const HIDDEN_BY_DEFAULT: readonly RecordType[] = ["mental-health", "sexual-health"];

/** Points at one exact passage of one paper, so the UI can highlight it. */
export type SourceRef = { paperId: PaperId; passageId: PassageId };

/**
 * One piece of a paper. The id never changes.
 * An unreadable passage has empty text: nothing is guessed for it.
 */
export type Passage = {
  id: PassageId;
  text: string;
  page?: number;
  unreadable?: true;
};

export type Frequency = "once daily" | "twice daily";

/** A medicine as read from a paper. Always has a source. */
export type Medicine = {
  /** The brand name printed on the paper, if any. Never used for matching (D21). */
  brandName?: string;
  /** What is inside, in lower case. Matching uses this. */
  ingredient: string;
  /** The salt form when it matters, in lower case. Matching uses this too. */
  saltForm?: string;
  strengthMg: number;
  frequency: Frequency;
  source: SourceRef;
};

/** A medicine a paper says was stopped. It is not on that paper's current list. */
export type StoppedMedicine = { ingredient: string; saltForm?: string; source: SourceRef };

export type Condition = { name: string; source: SourceRef };

/** A visit, a hospital stay or a planned follow-up, as written on a paper. */
export type PaperEvent = { description: string; date?: string; source: SourceRef };

/** A lab value. No ranges and no reading of the number: only what the paper says. */
export type LabResult = {
  name: string;
  value: number;
  unit: string;
  takenOn: string;
  /** The earlier value printed on the same report, so "what changed" can be shown. */
  previous?: { value: number; takenOn: string };
  source: SourceRef;
};

export type Paper = {
  id: PaperId;
  title: string;
  type: PaperType;
  /** A short extra note on the type, such as "2 pages" or "Forwarded by email". */
  typeDetail?: string;
  /** The record type used for sharing choices. */
  recordType: RecordType;
  /** Who issued the paper. */
  source: string;
  /** ISO date, year-month-day. */
  date: string;
  passages: Passage[];
  medicines: Medicine[];
  stoppedMedicines: StoppedMedicine[];
  conditions: Condition[];
  events: PaperEvent[];
  labs: LabResult[];
  /**
   * True when the paper sets out to list every current medicine.
   * Only these papers are compared with each other for mismatches.
   */
  listsAllMedicines: boolean;
};

/**
 * Something a family member said. It is not a paper fact: it has no source
 * and is a different type from Medicine, so it cannot be passed to the
 * mismatch rules (D32).
 */
export type FamilyReportedItem = {
  id: string;
  ingredient: string;
  kind: "stopped" | "taken-no-paper";
  reportedBy: PersonId;
  /** ISO date, year-month-day. */
  reportedOn: string;
  /** What the family said, shown as said. */
  text: string;
};

export type Mismatch =
  | { kind: "different-dose"; a: Medicine; b: Medicine }
  | { kind: "missing-on-one"; present: Medicine; missingFrom: PaperId };

/** The patient's sharing choices. */
export type SharingChoices = {
  /** Per person, per record type: true means shared. A person with no entry is not in the space. */
  byPerson: Partial<Record<PersonId, Record<RecordType, boolean>>>;
  /** Papers hidden one by one, from everyone but the patient. */
  hiddenPaperIds: PaperId[];
  /** Medicines hidden one by one, by ingredient, from everyone but the patient. */
  hiddenIngredients: string[];
};

/** A medicine in someone's list. The source is null when its paper is not shared with them. */
export type ListedMedicine = Omit<Medicine, "source"> & { source: SourceRef | null };

/** Counts for the coverage line. Only papers the viewer can see are counted. */
export type Coverage = { papersRead: number; unreadableParts: number };

/** Why a mismatch is kept from one person. */
export type WithheldReason = "hidden-paper" | "hidden-medicine";

/** For the patient only: a mismatch that someone in the space cannot see. */
export type PrivateNote = {
  mismatch: Mismatch;
  hiddenFrom: { personId: PersonId; reason: WithheldReason }[];
};

export type View = {
  viewerId: PersonId;
  isOwner: boolean;
  papers: Paper[];
  medicines: ListedMedicine[];
  mismatches: Mismatch[];
  coverage: Coverage;
  /** What the family said. An item about a medicine hidden from the viewer is left out. */
  familyItems: FamilyReportedItem[];
  /** Always empty unless the viewer is the patient. */
  privateNotes: PrivateNote[];
};
