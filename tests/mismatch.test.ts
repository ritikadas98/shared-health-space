import { describe, expect, it } from "vitest";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPER_IDS, getPaper } from "../src/data/papers";
import { findMismatches, medicineKey } from "../src/lib/mismatch";
import type { Medicine } from "../src/lib/types";

/** Builds a medicine on paper "a" or "b" for the rule tests. */
function med(paperId: string, fields: Partial<Medicine> & { ingredient: string }): Medicine {
  return {
    strengthMg: 40,
    frequency: "once daily",
    source: { paperId, passageId: `${paperId}-${fields.ingredient}` },
    ...fields,
  };
}

describe("findMismatches: fixed rules", () => {
  it("matches Lipitor to atorvastatin by what is inside, so there is no mismatch", () => {
    const a = [med("a", { brandName: "Lipitor", ingredient: "atorvastatin" })];
    const b = [med("b", { ingredient: "atorvastatin" })];
    expect(findMismatches(a, b)).toEqual([]);
  });

  it("never matches by brand name: the same brand label on two different ingredients does not merge", () => {
    const a = [med("a", { brandName: "Lipitor", ingredient: "atorvastatin" })];
    const b = [med("b", { brandName: "Lipitor", ingredient: "rosuvastatin" })];
    expect(findMismatches(a, b).map((m) => m.kind)).toEqual(["missing-on-one", "missing-on-one"]);
  });

  it("reports metoprolol succinate 25 mg vs 50 mg as different-dose", () => {
    const a = med("a", { ingredient: "metoprolol", saltForm: "succinate", strengthMg: 25 });
    const b = med("b", { ingredient: "metoprolol", saltForm: "succinate", strengthMg: 50 });
    expect(findMismatches([a], [b])).toEqual([{ kind: "different-dose", a, b }]);
  });

  it("reports the same strength taken a different number of times a day as different-dose", () => {
    const a = med("a", { ingredient: "apixaban", strengthMg: 5, frequency: "twice daily" });
    const b = med("b", { ingredient: "apixaban", strengthMg: 5, frequency: "once daily" });
    expect(findMismatches([a], [b])).toEqual([{ kind: "different-dose", a, b }]);
  });

  it("reports a medicine on one list only as missing-on-one, naming the paper it is missing from", () => {
    const shared = { ingredient: "atorvastatin" };
    const aspirin = med("b", { ingredient: "aspirin", strengthMg: 81 });
    expect(findMismatches([med("a", shared)], [med("b", shared), aspirin])).toEqual([
      { kind: "missing-on-one", present: aspirin, missingFrom: "a" },
    ]);
    expect(findMismatches([med("b", shared), aspirin], [med("a", shared)])).toEqual([
      { kind: "missing-on-one", present: aspirin, missingFrom: "a" },
    ]);
  });

  it("never merges metoprolol tartrate and metoprolol succinate, even at the same strength", () => {
    const tartrate = med("a", { ingredient: "metoprolol", saltForm: "tartrate", strengthMg: 25 });
    const succinate = med("b", { ingredient: "metoprolol", saltForm: "succinate", strengthMg: 25 });
    expect(medicineKey(tartrate)).not.toBe(medicineKey(succinate));
    expect(findMismatches([tartrate], [succinate])).toEqual([
      { kind: "missing-on-one", present: tartrate, missingFrom: "b" },
      { kind: "missing-on-one", present: succinate, missingFrom: "a" },
    ]);
  });

  it("gives no mismatch for the same ingredient, strength and frequency", () => {
    const a = [med("a", { ingredient: "apixaban", strengthMg: 5, frequency: "twice daily" })];
    const b = [med("b", { ingredient: "apixaban", strengthMg: 5, frequency: "twice daily" })];
    expect(findMismatches(a, b)).toEqual([]);
  });

  it("ignores letter case and stray spaces in the ingredient and salt form", () => {
    const a = [med("a", { ingredient: " Metoprolol ", saltForm: "Succinate" })];
    const b = [med("b", { ingredient: "metoprolol", saltForm: "succinate" })];
    expect(findMismatches(a, b)).toEqual([]);
  });

  it("takes the paper ids as given when a list is empty", () => {
    const only = med("a", { ingredient: "aspirin", strengthMg: 81 });
    expect(findMismatches([only], [], { a: "a", b: "b" })).toEqual([
      { kind: "missing-on-one", present: only, missingFrom: "b" },
    ]);
    expect(findMismatches([], [])).toEqual([]);
  });

  it("does not change the lists it is given", () => {
    const a = [med("a", { ingredient: "aspirin", strengthMg: 81 })];
    const b = [med("b", { ingredient: "aspirin", strengthMg: 325 })];
    const before = JSON.stringify([a, b]);
    findMismatches(a, b);
    expect(JSON.stringify([a, b])).toBe(before);
  });
});

describe("findMismatches: the story papers", () => {
  const discharge = getPaper(PAPER_IDS.dischargeSummary);
  const familyDoctor = getPaper(PAPER_IDS.familyDoctorList);

  it("gives exactly three mismatches for discharge summary vs family doctor's list: metoprolol dose, aspirin, and the new apixaban", () => {
    const found = findMismatches(discharge.medicines, familyDoctor.medicines, {
      a: discharge.id,
      b: familyDoctor.id,
    });
    expect(found).toHaveLength(3);

    const dose = found.find((m) => m.kind === "different-dose");
    const missing = found.find((m) => m.kind === "missing-on-one" && m.present.ingredient === "aspirin");
    const newBloodThinner = found.find((m) => m.kind === "missing-on-one" && m.present.ingredient === "apixaban");
    expect(dose).toMatchObject({
      kind: "different-dose",
      a: { ingredient: "metoprolol", saltForm: "succinate", strengthMg: 25 },
      b: { ingredient: "metoprolol", saltForm: "succinate", strengthMg: 50 },
    });
    expect(missing).toMatchObject({
      kind: "missing-on-one",
      present: { ingredient: "aspirin", strengthMg: 81 },
      missingFrom: PAPER_IDS.dischargeSummary,
    });
    expect(newBloodThinner).toMatchObject({
      kind: "missing-on-one",
      present: { ingredient: "apixaban", strengthMg: 5 },
      missingFrom: PAPER_IDS.familyDoctorList,
    });
  });

  it("matches the heart doctor's Lipitor to the pharmacy label's atorvastatin", () => {
    const lipitor = getPaper(PAPER_IDS.heartDoctorNote).medicines.filter((m) => m.brandName === "Lipitor");
    const label = getPaper(PAPER_IDS.pharmacyLabel).medicines;
    expect(lipitor).toHaveLength(1);
    expect(findMismatches(lipitor, label)).toEqual([]);
  });

  it("cannot be fed family-reported items: the types do not fit", () => {
    // @ts-expect-error A family-reported item is not a Medicine. This line must not compile.
    const call = () => findMismatches(FAMILY_ITEMS, discharge.medicines);
    expect(call).toBeTypeOf("function");
  });
});
