import { describe, expect, it } from "vitest";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import type { SourceRef } from "../src/lib/types";

function allSourceRefs(): SourceRef[] {
  return PAPERS.flatMap((paper) => [
    ...paper.medicines.map((m) => m.source),
    ...paper.stoppedMedicines.map((m) => m.source),
    ...paper.conditions.map((c) => c.source),
    ...paper.events.map((e) => e.source),
    ...paper.labs.map((l) => l.source),
  ]);
}

describe("story data: people", () => {
  it("has Clara, Stevie and Sam, with Stevie as the patient and owner", () => {
    expect(PEOPLE.map((p) => p.id).sort()).toEqual(["clara", "sam", "stevie"]);
    expect(SPACE_OWNER_ID).toBe("stevie");
    const stevie = PEOPLE.find((p) => p.id === "stevie");
    expect(stevie?.role).toBe("patient");
    expect(stevie?.age).toBe(72);
  });
});

describe("story data: papers", () => {
  it("has the 7 records with the types from the spec", () => {
    expect(PAPERS.map((p) => [p.id, p.type])).toEqual([
      [PAPER_IDS.dischargeSummary, "PDF"],
      [PAPER_IDS.familyDoctorList, "portal record"],
      [PAPER_IDS.heartDoctorNote, "photo"],
      [PAPER_IDS.pharmacyLabel, "photo"],
      [PAPER_IDS.labReport, "PDF"],
      [PAPER_IDS.handwrittenPrescription, "photo"],
      [PAPER_IDS.therapyNote, "file"],
    ]);
  });

  it("gives every passage an id that is unique across all papers", () => {
    const ids = PAPERS.flatMap((p) => p.passages.map((x) => x.id));
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("points every extracted fact at a passage that exists on its own paper", () => {
    for (const paper of PAPERS) {
      const own = [
        ...paper.medicines,
        ...paper.stoppedMedicines,
        ...paper.conditions,
        ...paper.events,
        ...paper.labs,
      ];
      for (const fact of own) {
        expect(fact.source.paperId).toBe(paper.id);
        expect(paper.passages.map((x) => x.id)).toContain(fact.source.passageId);
      }
    }
    expect(allSourceRefs().length).toBeGreaterThan(10);
  });

  it("has exactly one unreadable passage, on the handwritten prescription, with no guessed text or medicine", () => {
    const unreadable = PAPERS.flatMap((p) =>
      p.passages.filter((x) => x.unreadable).map((x) => ({ paperId: p.id, passage: x })),
    );
    expect(unreadable).toHaveLength(1);
    expect(unreadable[0]?.paperId).toBe(PAPER_IDS.handwrittenPrescription);
    expect(unreadable[0]?.passage.text).toBe("");

    const rx = getPaper(PAPER_IDS.handwrittenPrescription);
    expect(rx.medicines).toHaveLength(2);
    const unreadableId = unreadable[0]?.passage.id;
    expect(rx.medicines.map((m) => m.source.passageId)).not.toContain(unreadableId);
  });

  it("lists sertraline 50 mg once daily on the therapy note, a mental health paper", () => {
    const note = getPaper(PAPER_IDS.therapyNote);
    expect(note.recordType).toBe("mental-health");
    expect(note.medicines).toMatchObject([
      { ingredient: "sertraline", strengthMg: 50, frequency: "once daily" },
    ]);
  });

  it("writes Lipitor on the heart doctor's note as atorvastatin inside", () => {
    const note = getPaper(PAPER_IDS.heartDoctorNote);
    expect(note.medicines).toContainEqual(
      expect.objectContaining({ brandName: "Lipitor", ingredient: "atorvastatin", strengthMg: 40 }),
    );
  });

  it("has creatinine and eGFR on the lab report, each newer than an earlier value", () => {
    const lab = getPaper(PAPER_IDS.labReport);
    expect(lab.labs.map((l) => l.name).sort()).toEqual(["Creatinine", "eGFR"]);
    for (const result of lab.labs) {
      expect(result.previous).toBeDefined();
      expect(result.takenOn > (result.previous?.takenOn ?? "")).toBe(true);
    }
  });

  it("marks only the discharge summary and the family doctor's list as full medicine lists", () => {
    expect(PAPERS.filter((p) => p.listsAllMedicines).map((p) => p.id)).toEqual([
      PAPER_IDS.dischargeSummary,
      PAPER_IDS.familyDoctorList,
    ]);
  });

  it("records aspirin as stopped on the discharge summary, not as a current medicine", () => {
    const discharge = getPaper(PAPER_IDS.dischargeSummary);
    expect(discharge.stoppedMedicines.map((m) => m.ingredient)).toEqual(["aspirin"]);
    expect(discharge.medicines.map((m) => m.ingredient)).not.toContain("aspirin");
  });
});

describe("story data: family-reported items", () => {
  it("has aspirin marked stopped by Clara and acetaminophen with no paper", () => {
    expect(FAMILY_ITEMS.map((i) => [i.ingredient, i.kind, i.reportedBy])).toEqual([
      ["aspirin", "stopped", "clara"],
      ["acetaminophen", "taken-no-paper", "clara"],
    ]);
    expect(FAMILY_ITEMS[0]?.text).toBe("Mom stopped the aspirin last week, says Clara");
  });

  it("carries no paper source, so it cannot pass as a paper fact", () => {
    for (const item of FAMILY_ITEMS) {
      expect(item).not.toHaveProperty("source");
      expect(item).not.toHaveProperty("strengthMg");
    }
    const paperIngredients = PAPERS.flatMap((p) => p.medicines.map((m) => m.ingredient));
    expect(paperIngredients).not.toContain("acetaminophen");
  });
});

describe("story data: wording", () => {
  const text = JSON.stringify({ PAPERS, PEOPLE, FAMILY_ITEMS });

  it("has no em dash", () => {
    expect(text).not.toMatch(/\u2014/);
  });

  it("has no judgement words", () => {
    expect(text).not.toMatch(/\b(safe|unsafe|dangerous|normal|abnormal|all clear|high risk|low risk)\b/i);
  });
});
