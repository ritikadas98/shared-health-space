// One short line per decision the explain panel names. The keys match the
// decision log, for the code only: the screen shows the short name, never the
// number. A tag in the panel opens its line.

export const DECISIONS: Record<string, string> = {
  D6: "Nothing is sent to a doctor. The family shows the summary themselves.",
  D10: "A consistency check, not a diagnosis. Answers point back to the papers and the doctor.",
  D11: "The AI reads each paper. Fixed rules compare them, so every flag can be repeated.",
  D12: "It says what was read. It never says nothing is wrong.",
  D18: "No severity and no advice. The reader is family, not a clinician.",
  D19: "Records are never complete, so adding one is easy and the gaps are shown.",
  D21: "The AI shows what it read. A person confirms every medicine name.",
  D22: "The patient chooses what each person sees.",
  D25: "The main job: understand the medical picture and pass it on, with the page behind every fact.",
  D27: "Either side can start the space. It belongs to the patient once they accept.",
  D28: "Anyone invited can show the summary on their own phone, in an emergency too.",
  D29: "Checking papers against each other makes this more than a shared folder.",
  D30: "Privacy wins. Hiding is a knowing choice, and nothing points at what is hidden.",
  D31: "One link with both names filled in. No rewards for joining.",
  D32: "Prescribed is not the same as taken. What the family says is tagged apart.",
};

/** The words on each tag. Short, plain, and no decision number. */
export const DECISION_NAMES: Record<string, string> = {
  D6: "Nothing is sent",
  D10: "A check, not a diagnosis",
  D11: "AI reads, rules compare",
  D12: "Says what was read",
  D18: "No severity, no advice",
  D19: "Gaps are shown",
  D21: "A person confirms names",
  D22: "The patient chooses",
  D25: "The page behind every fact",
  D27: "Either side can start",
  D28: "Shown on your phone",
  D29: "More than a folder",
  D30: "Privacy wins",
  D31: "One link, no rewards",
  D32: "Prescribed, not taken",
};

/** The tag's words for a decision key. Never the key itself. */
export function decisionName(key: string): string {
  return DECISION_NAMES[key] ?? "Why";
}
