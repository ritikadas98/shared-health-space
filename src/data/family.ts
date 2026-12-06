import type { FamilyReportedItem } from "../lib/types";

// What the family said. These are not paper facts. They have no source
// passage, and they must never be passed to the mismatch rules (D32).

export const FAMILY_ITEMS: FamilyReportedItem[] = [
  {
    id: "family-aspirin-stopped",
    ingredient: "aspirin",
    kind: "stopped",
    reportedBy: "clara",
    reportedOn: "2026-12-04",
    text: "Mom stopped the aspirin last week, says Clara",
  },
  {
    id: "family-acetaminophen",
    ingredient: "acetaminophen",
    kind: "taken-no-paper",
    reportedBy: "clara",
    reportedOn: "2026-12-04",
    text: "Stevie takes acetaminophen from the drugstore, says Clara. It is on no paper.",
  },
];
