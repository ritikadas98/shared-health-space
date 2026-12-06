// One short line per decision the explain panel names. The keys are short slugs,
// for the code only: the screen shows the short name, never the key. A tag in the panel opens its line.

export const DECISIONS: Record<string, string> = {
  "nothing-sent": "Nothing is sent to a doctor. The family shows the summary themselves.",
  "consistency-check": "A consistency check between records. Answers point back to the records and the doctor.",
  "ai-reads-rules-compare": "The AI reads each record. Fixed rules compare them, so the same records give the same flags.",
  "says-what-it-read": "It says which records it read and makes no claim about the rest.",
  "no-severity-no-advice": "No severity and no advice: the reader is family.",
  "easy-to-add": "Records have gaps, so adding a record is easy and the screen says what it read.",
  "person-confirms-names": "The AI shows what it read. A person confirms every medicine name.",
  "patient-chooses": "The patient chooses what each person sees.",
  "page-behind-every-fact": "Understand the medical picture and pass it on, with the page behind every fact.",
  "either-side-starts": "Either side can start the space. It belongs to the patient once they accept.",
  "shown-on-your-phone": "Anyone invited can show the summary on their own phone, in an emergency too.",
  "compares-records": "The space compares the records, which a shared folder leaves to the family.",
  "privacy-wins": "Hiding is a knowing choice, and nothing points at what is hidden.",
  "one-link-no-rewards": "One link with both names filled in. No rewards for joining.",
  "prescribed-vs-taken": "A record says what was prescribed. The family says what is taken.",
  "good-bad-response": "Every AI-written answer can be rated good or bad. A rating changes nothing in the space.",
};

/** The words on each tag. Short, plain, and no decision number. */
export const DECISION_NAMES: Record<string, string> = {
  "nothing-sent": "Nothing is sent",
  "consistency-check": "A consistency check",
  "ai-reads-rules-compare": "AI reads, rules compare",
  "says-what-it-read": "Says what it read",
  "no-severity-no-advice": "No severity, no advice",
  "easy-to-add": "Easy to add a record",
  "person-confirms-names": "A person confirms names",
  "patient-chooses": "The patient chooses",
  "page-behind-every-fact": "The page behind every fact",
  "either-side-starts": "Either side can start",
  "shown-on-your-phone": "Shown on your phone",
  "compares-records": "Compares the records",
  "privacy-wins": "Privacy wins",
  "one-link-no-rewards": "One link, no rewards",
  "prescribed-vs-taken": "Prescribed isn't always taken",
  "good-bad-response": "Good and bad response",
};

/** The tag's words for a decision key. Never the key itself. */
export function decisionName(key: string): string {
  return DECISION_NAMES[key] ?? "Why";
}
