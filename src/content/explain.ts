// The explain panel's copy, in one place. Keyed by the first part of the
// route. Each entry is one short sentence, plus the decisions behind the
// screen. The reason for each decision lives in decisions.ts.
// A screen inside a tab can have its own entry, keyed "tab/screen". A screen
// that is one item of many, such as one record, is keyed "tab/:id".

export type ExplainEntry = { title: string; text: string; decisions: string[] };

export const EXPLAIN: Record<string, ExplainEntry> = {
  intro: {
    title: "Intro",
    text: "Two sentences and a 3-minute tour, for a reviewer with no one to explain the idea.",
    decisions: ["page-behind-every-fact"],
  },
  start: {
    title: "Start a space",
    text: "Either side can start a space, and the patient owns it once she accepts.",
    decisions: ["either-side-starts"],
  },
  home: {
    title: "The summary",
    text: "One summary that leads with what changed and what to ask, with the record behind every line.",
    decisions: ["page-behind-every-fact", "says-what-it-read", "prescribed-vs-taken"],
  },
  "home/source": {
    title: "Source view",
    text: "A chip opens the record at the cited line, and only records shared with this person open.",
    decisions: ["page-behind-every-fact", "patient-chooses", "privacy-wins"],
  },
  "home/disagree": {
    title: "Questions for the next visit",
    text: "Fixed rules find where two records differ and write one question for the doctor about each, with no ranking and no advice.",
    decisions: ["ai-reads-rules-compare", "no-severity-no-advice", "compares-records"],
  },
  "home/up-to-speed": {
    title: "Get someone up to date",
    text: "The same facts in large type for whoever is reading, shown on a phone and sent nowhere.",
    decisions: ["page-behind-every-fact", "shown-on-your-phone", "nothing-sent"],
  },
  "home/changes": {
    title: "What changed",
    text: "What the newest records say against the earlier ones, as the numbers and dates on the record and nothing more.",
    decisions: ["page-behind-every-fact", "no-severity-no-advice"],
  },
  chats: {
    title: "Ask a follow-up",
    text: "Preset questions only, and each reply says what each record says and points back to the doctor.",
    decisions: ["consistency-check", "no-severity-no-advice", "good-bad-response"],
  },
  records: {
    title: "Records",
    text: "Every record this person may see in one list, with one button to add another.",
    decisions: ["easy-to-add", "patient-chooses", "privacy-wins"],
  },
  "records/:id": {
    title: "A record",
    text: "One record view everywhere: how it looks, what was read from it, and who can see it.",
    decisions: ["page-behind-every-fact", "person-confirms-names", "patient-chooses"],
  },
  "records/add": {
    title: "Add a record",
    text: "Four ways in, since records have gaps, and connected records come from the patient's side only.",
    decisions: ["easy-to-add"],
  },
  "records/read": {
    title: "What I read",
    text: "The record sits above what the AI read, a person confirms each medicine name, and an unreadable line is never guessed.",
    decisions: ["person-confirms-names", "says-what-it-read"],
  },
  "records/explained": {
    title: "Record explained",
    text: "Plain words on what the record says and what changed since the last one, with a good or bad response.",
    decisions: ["good-bad-response", "no-severity-no-advice"],
  },
  accounts: {
    title: "Accounts",
    text: "Only the patient connects an account, one of four ways a record gets in.",
    decisions: ["easy-to-add"],
  },
  people: {
    title: "People",
    text: "The patient owns the space and chooses what each person sees.",
    decisions: ["patient-chooses", "one-link-no-rewards"],
  },
  "people/sharing": {
    title: "Who sees what",
    text: "One choice per person, and the patient confirms before hiding a medicine.",
    decisions: ["patient-chooses", "privacy-wins"],
  },
  "people/two-views": {
    title: "Two views",
    text: "A hidden record leaves no trace in the helper's view, and its medicines stay in the list unless the patient hides them too.",
    decisions: ["patient-chooses", "privacy-wins"],
  },
  "people/invite": {
    title: "Invite and accept",
    text: "One link by text with both names filled in, and the patient owns the space on accepting.",
    decisions: ["one-link-no-rewards", "either-side-starts"],
  },
  preview: {
    title: "Components",
    text: "A review page of the shared parts, outside the story.",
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
  return (screen ? (EXPLAIN[`${tab}/${screen}`] ?? EXPLAIN[`${tab}/:id`]) : undefined) ?? EXPLAIN[tab] ?? FALLBACK;
}
