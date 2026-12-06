// The explain panel's copy, in one place. Keyed by the first part of the
// route. Each entry is one short sentence, plus the decisions behind the
// screen. The reason for each decision lives in decisions.ts.
// A screen inside a tab can have its own entry, keyed "tab/screen".

export type ExplainEntry = { title: string; text: string; decisions: string[] };

export const EXPLAIN: Record<string, ExplainEntry> = {
  intro: {
    title: "Intro",
    text: "Two sentences and a 3-minute tour, for a reviewer with no one to explain the idea.",
    decisions: ["D25"],
  },
  start: {
    title: "Start a space",
    text: "Either side can start a space, and the patient owns it once she accepts.",
    decisions: ["D27"],
  },
  home: {
    title: "The summary",
    text: "One living summary that leads with what changed and what to ask, with the paper behind every line.",
    decisions: ["D25", "D12", "D32"],
  },
  "home/source": {
    title: "Source view",
    text: "A chip opens the paper itself at the exact line, and only papers shared with this person open.",
    decisions: ["D25", "D22", "D30"],
  },
  "home/disagree": {
    title: "Questions for the next visit",
    text: "Fixed rules find where two papers differ, and each one becomes a question for the doctor, with no ranking and no advice.",
    decisions: ["D11", "D18", "D29"],
  },
  "home/up-to-speed": {
    title: "Get someone up to speed",
    text: "The same facts in large type for whoever is reading, shown on a phone and sent nowhere.",
    decisions: ["D25", "D28", "D6"],
  },
  chats: {
    title: "Chats",
    text: "Preset questions lead, and answers point back to the papers and the doctor.",
    decisions: ["D10", "D18"],
  },
  records: {
    title: "Records",
    text: "Four ways to add a paper, and a person confirms every medicine name the AI read.",
    decisions: ["D19", "D21"],
  },
  accounts: {
    title: "Accounts",
    text: "Only the patient connects an account, one of four ways a paper gets in.",
    decisions: ["D19"],
  },
  people: {
    title: "People",
    text: "The patient owns the space and chooses what each person sees.",
    decisions: ["D22", "D31"],
  },
  "people/sharing": {
    title: "Who sees what",
    text: "One calm choice per person, and hiding a medicine is always a knowing choice.",
    decisions: ["D22", "D30"],
  },
  "people/two-views": {
    title: "Two views",
    text: "A hidden paper leaves no trace in the helper's view, and its medicines stay in the list unless the patient hides them too.",
    decisions: ["D22", "D30"],
  },
  "people/invite": {
    title: "Invite and accept",
    text: "One link by text with both names filled in, and the patient owns the space on accepting.",
    decisions: ["D31", "D27"],
  },
  preview: {
    title: "Components",
    text: "A review page of the shared parts, not part of the story.",
    decisions: [],
  },
};

const FALLBACK: ExplainEntry = { title: "This screen", text: "No note for this screen yet.", decisions: [] };

/**
 * The entry for a path such as "/home" or "/home/source/3". A screen inside a
 * tab can have its own entry, keyed by two parts, such as "people/invite".
 */
export function explainFor(pathname: string): ExplainEntry {
  const [, tab = "", screen] = pathname.split("/");
  return (screen ? EXPLAIN[`${tab}/${screen}`] : undefined) ?? EXPLAIN[tab] ?? FALLBACK;
}
