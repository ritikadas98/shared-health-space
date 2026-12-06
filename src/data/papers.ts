import type { Paper, PaperId } from "../lib/types";

// The seven papers in the story. All made up: the places, the dates and the
// numbers. Every extracted fact points at one passage by id, so the source
// view can highlight the exact line.

export const PAPER_IDS = {
  dischargeSummary: "discharge-summary",
  familyDoctorList: "family-doctor-list",
  heartDoctorNote: "heart-doctor-note",
  pharmacyLabel: "pharmacy-label",
  labReport: "lab-report",
  handwrittenPrescription: "handwritten-prescription",
  therapyNote: "therapy-note",
} as const;

const ID = PAPER_IDS;

const dischargeSummary: Paper = {
  id: ID.dischargeSummary,
  title: "Hospital discharge summary",
  type: "PDF",
  typeDetail: "2 pages",
  recordType: "visits",
  source: "Tolliver Bay Hospital",
  date: "2026-11-24",
  listsAllMedicines: true,
  passages: [
    { id: "ds-patient", page: 1, text: "Patient: Stevie Marsh, age 72." },
    {
      id: "ds-admission",
      page: 1,
      text: "Admitted 20 Nov 2026 with a fast heart rate. Discharged 24 Nov 2026.",
    },
    { id: "ds-diagnosis", page: 1, text: "Diagnosis: atrial fibrillation." },
    { id: "ds-list-heading", page: 2, text: "Medicines at discharge" },
    { id: "ds-metoprolol", page: 2, text: "Metoprolol succinate 25 mg, once daily." },
    { id: "ds-apixaban", page: 2, text: "Apixaban 5 mg, twice daily." },
    { id: "ds-atorvastatin", page: 2, text: "Atorvastatin 40 mg, once daily." },
    { id: "ds-aspirin-stopped", page: 2, text: "Stopped: aspirin." },
    { id: "ds-follow-up", page: 2, text: "Follow up with the heart doctor within two weeks." },
  ],
  medicines: [
    {
      ingredient: "metoprolol",
      saltForm: "succinate",
      strengthMg: 25,
      frequency: "once daily",
      source: { paperId: ID.dischargeSummary, passageId: "ds-metoprolol" },
    },
    {
      ingredient: "apixaban",
      strengthMg: 5,
      frequency: "twice daily",
      source: { paperId: ID.dischargeSummary, passageId: "ds-apixaban" },
    },
    {
      ingredient: "atorvastatin",
      strengthMg: 40,
      frequency: "once daily",
      source: { paperId: ID.dischargeSummary, passageId: "ds-atorvastatin" },
    },
  ],
  stoppedMedicines: [
    { ingredient: "aspirin", source: { paperId: ID.dischargeSummary, passageId: "ds-aspirin-stopped" } },
  ],
  conditions: [
    { name: "Atrial fibrillation", source: { paperId: ID.dischargeSummary, passageId: "ds-diagnosis" } },
  ],
  events: [
    {
      description: "Hospital stay for a fast heart rate, 20 to 24 Nov 2026",
      date: "2026-11-20",
      source: { paperId: ID.dischargeSummary, passageId: "ds-admission" },
    },
    {
      description: "Follow up with the heart doctor within two weeks",
      source: { paperId: ID.dischargeSummary, passageId: "ds-follow-up" },
    },
  ],
  labs: [],
};

const familyDoctorList: Paper = {
  id: ID.familyDoctorList,
  title: "Family doctor's medicine list",
  type: "portal record",
  typeDetail: "From the patient portal",
  recordType: "medicines",
  source: "Wren Hollow Family Practice",
  date: "2026-11-12",
  listsAllMedicines: true,
  passages: [
    { id: "fd-heading", text: "Medicine list for Stevie Marsh, as of 12 Nov 2026" },
    { id: "fd-metoprolol", text: "Metoprolol succinate 50 mg, once daily" },
    { id: "fd-aspirin", text: "Aspirin 81 mg, once daily" },
    { id: "fd-atorvastatin", text: "Atorvastatin 40 mg, once daily" },
    { id: "fd-blood-pressure", text: "Problem list: high blood pressure" },
    { id: "fd-cholesterol", text: "Problem list: high cholesterol" },
  ],
  medicines: [
    {
      ingredient: "metoprolol",
      saltForm: "succinate",
      strengthMg: 50,
      frequency: "once daily",
      source: { paperId: ID.familyDoctorList, passageId: "fd-metoprolol" },
    },
    {
      ingredient: "aspirin",
      strengthMg: 81,
      frequency: "once daily",
      source: { paperId: ID.familyDoctorList, passageId: "fd-aspirin" },
    },
    {
      ingredient: "atorvastatin",
      strengthMg: 40,
      frequency: "once daily",
      source: { paperId: ID.familyDoctorList, passageId: "fd-atorvastatin" },
    },
  ],
  stoppedMedicines: [],
  conditions: [
    { name: "High blood pressure", source: { paperId: ID.familyDoctorList, passageId: "fd-blood-pressure" } },
    { name: "High cholesterol", source: { paperId: ID.familyDoctorList, passageId: "fd-cholesterol" } },
  ],
  events: [],
  labs: [],
};

const heartDoctorNote: Paper = {
  id: ID.heartDoctorNote,
  title: "Heart doctor's note",
  type: "photo",
  recordType: "visits",
  source: "Tolliver Bay Heart Clinic",
  date: "2026-12-01",
  listsAllMedicines: false,
  passages: [
    { id: "hd-visit", text: "Visit on 1 Dec 2026, after the hospital stay." },
    { id: "hd-condition", text: "Atrial fibrillation." },
    { id: "hd-apixaban", text: "Continue apixaban 5 mg twice daily." },
    { id: "hd-lipitor", text: "Continue Lipitor 40 mg once daily." },
    { id: "hd-lab-ordered", text: "Kidney blood test ordered." },
  ],
  medicines: [
    {
      ingredient: "apixaban",
      strengthMg: 5,
      frequency: "twice daily",
      source: { paperId: ID.heartDoctorNote, passageId: "hd-apixaban" },
    },
    {
      brandName: "Lipitor",
      ingredient: "atorvastatin",
      strengthMg: 40,
      frequency: "once daily",
      source: { paperId: ID.heartDoctorNote, passageId: "hd-lipitor" },
    },
  ],
  stoppedMedicines: [],
  conditions: [
    { name: "Atrial fibrillation", source: { paperId: ID.heartDoctorNote, passageId: "hd-condition" } },
  ],
  events: [
    {
      description: "Heart doctor visit after the hospital stay",
      date: "2026-12-01",
      source: { paperId: ID.heartDoctorNote, passageId: "hd-visit" },
    },
  ],
  labs: [],
};

const pharmacyLabel: Paper = {
  id: ID.pharmacyLabel,
  title: "Pharmacy label",
  type: "photo",
  recordType: "medicines",
  source: "Corner Oak Pharmacy",
  date: "2026-11-26",
  listsAllMedicines: false,
  passages: [
    { id: "ph-name", text: "Stevie Marsh" },
    { id: "ph-atorvastatin", text: "Atorvastatin 40 mg tablets. Take one tablet by mouth once daily." },
    { id: "ph-filled", text: "Filled 26 Nov 2026. Quantity 30." },
  ],
  medicines: [
    {
      ingredient: "atorvastatin",
      strengthMg: 40,
      frequency: "once daily",
      source: { paperId: ID.pharmacyLabel, passageId: "ph-atorvastatin" },
    },
  ],
  stoppedMedicines: [],
  conditions: [],
  events: [],
  labs: [],
};

const labReport: Paper = {
  id: ID.labReport,
  title: "Lab report: kidney function",
  type: "PDF",
  typeDetail: "Forwarded by email",
  recordType: "labs",
  source: "Brightwater Labs",
  date: "2026-12-02",
  listsAllMedicines: false,
  passages: [
    { id: "lab-heading", text: "Kidney function. Blood taken 2 Dec 2026." },
    { id: "lab-creatinine", text: "Creatinine: 1.3 mg/dL. Earlier result, 3 Jun 2026: 1.1 mg/dL." },
    { id: "lab-egfr", text: "eGFR: 44 mL/min/1.73 m2. Earlier result, 3 Jun 2026: 53 mL/min/1.73 m2." },
  ],
  medicines: [],
  stoppedMedicines: [],
  conditions: [],
  events: [],
  labs: [
    {
      name: "Creatinine",
      value: 1.3,
      unit: "mg/dL",
      takenOn: "2026-12-02",
      previous: { value: 1.1, takenOn: "2026-06-03" },
      source: { paperId: ID.labReport, passageId: "lab-creatinine" },
    },
    {
      name: "eGFR",
      value: 44,
      unit: "mL/min/1.73 m2",
      takenOn: "2026-12-02",
      previous: { value: 53, takenOn: "2026-06-03" },
      source: { paperId: ID.labReport, passageId: "lab-egfr" },
    },
  ],
};

const handwrittenPrescription: Paper = {
  id: ID.handwrittenPrescription,
  title: "Handwritten prescription",
  type: "photo",
  recordType: "medicines",
  source: "Tolliver Bay Heart Clinic",
  date: "2026-12-01",
  listsAllMedicines: false,
  passages: [
    { id: "rx-line-1", text: "Apixaban 5 mg, twice daily" },
    { id: "rx-line-2", text: "Metoprolol succ. 25 mg, once daily" },
    // The third line could not be read. Nothing is guessed for it.
    { id: "rx-line-3", text: "", unreadable: true },
  ],
  medicines: [
    {
      ingredient: "apixaban",
      strengthMg: 5,
      frequency: "twice daily",
      source: { paperId: ID.handwrittenPrescription, passageId: "rx-line-1" },
    },
    {
      ingredient: "metoprolol",
      saltForm: "succinate",
      strengthMg: 25,
      frequency: "once daily",
      source: { paperId: ID.handwrittenPrescription, passageId: "rx-line-2" },
    },
  ],
  stoppedMedicines: [],
  conditions: [],
  events: [],
  labs: [],
};

const therapyNote: Paper = {
  id: ID.therapyNote,
  title: "Therapy note",
  type: "file",
  recordType: "mental-health",
  source: "Quiet Harbor Counseling",
  date: "2026-11-10",
  listsAllMedicines: false,
  passages: [
    { id: "th-heading", text: "Session note for Stevie Marsh, 10 Nov 2026." },
    { id: "th-sertraline", text: "Current medicine: sertraline 50 mg, once daily." },
    { id: "th-next", text: "Next session in four weeks." },
  ],
  medicines: [
    {
      ingredient: "sertraline",
      strengthMg: 50,
      frequency: "once daily",
      source: { paperId: ID.therapyNote, passageId: "th-sertraline" },
    },
  ],
  stoppedMedicines: [],
  conditions: [],
  events: [],
  labs: [],
};

export const PAPERS: Paper[] = [
  dischargeSummary,
  familyDoctorList,
  heartDoctorNote,
  pharmacyLabel,
  labReport,
  handwrittenPrescription,
  therapyNote,
];

export function getPaper(id: PaperId): Paper {
  const paper = PAPERS.find((p) => p.id === id);
  if (!paper) throw new Error(`No paper with id ${id}`);
  return paper;
}
