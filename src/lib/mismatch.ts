import type { Medicine, Mismatch, PaperId } from "./types";

// Fixed rules compare two papers' medicine lists. The model never decides
// what counts as a mismatch (D11). The rules only report that two papers
// differ. They never say which one is right.

function tidy(text: string | undefined): string {
  return (text ?? "").trim().toLowerCase();
}

/**
 * What makes two entries the same medicine: the ingredient and the salt form.
 * The brand name is never part of it (D21). So Lipitor matches atorvastatin,
 * and metoprolol tartrate never merges with metoprolol succinate.
 */
export function medicineKey(medicine: Pick<Medicine, "ingredient" | "saltForm">): string {
  return `${tidy(medicine.ingredient)}|${tidy(medicine.saltForm)}`;
}

function sameDose(a: Medicine, b: Medicine): boolean {
  return a.strengthMg === b.strengthMg && a.frequency === b.frequency;
}

/**
 * Compares list A with list B.
 *
 * - Same medicine on both, with a different strength or a different number
 *   of times a day: "different-dose".
 * - A medicine on one list only: "missing-on-one", naming the paper it is
 *   missing from.
 *
 * The paper ids are read from the medicines' sources. Pass `paperIds` when a
 * list may be empty, since an empty list cannot say which paper it is.
 *
 * Only paper facts go in. Family-reported items are a different type and
 * must never be passed here.
 */
export function findMismatches(
  listA: Medicine[],
  listB: Medicine[],
  paperIds?: { a: PaperId; b: PaperId },
): Mismatch[] {
  const paperA = paperIds?.a ?? listA[0]?.source.paperId;
  const paperB = paperIds?.b ?? listB[0]?.source.paperId;
  const mismatches: Mismatch[] = [];

  for (const a of listA) {
    const sameMedicine = listB.filter((b) => medicineKey(b) === medicineKey(a));
    const first = sameMedicine[0];
    if (!first) {
      if (paperB !== undefined) mismatches.push({ kind: "missing-on-one", present: a, missingFrom: paperB });
    } else if (!sameMedicine.some((b) => sameDose(a, b))) {
      mismatches.push({ kind: "different-dose", a, b: first });
    }
  }

  const keysInA = new Set(listA.map(medicineKey));
  for (const b of listB) {
    if (!keysInA.has(medicineKey(b)) && paperA !== undefined) {
      mismatches.push({ kind: "missing-on-one", present: b, missingFrom: paperA });
    }
  }

  return mismatches;
}
