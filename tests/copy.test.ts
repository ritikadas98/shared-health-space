import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Copy check. Scans every file under src/ and fails on wording the spec bans:
//   1. an em dash (U+2014)
//   2. the phrase "all clear", in any letter case
//   3. "safe" or "dangerous" close to a medicine word
// It reads whole files, so it also catches comments. That is on purpose: it
// keeps the rule simple and the source free of the banned wording.
//
// Calm by design adds two rules for the words a person reads on screen:
//   4. no exclamation mark
//   5. no alarm word: urgent, warning, danger, risk, problem, error
// These two look only at user-facing strings: quoted strings, template
// strings and the text between JSX tags. Code such as `!==` or `new Error`
// is left alone. The reviewer's notes are held to them too. The one file
// left out of rule 5 is the sample papers: a made-up paper keeps its own
// clinical wording ("Problem list"), shown as written, never as our voice.

const SRC_DIR = join(__dirname, "..", "src");

// Written as an escape so this file holds no em dash itself.
const EM_DASH = /\u2014/;

// "all clear", allowing any white space between the two words.
const ALL_CLEAR = /\ball\s+clear\b/i;

// Words that mean a medicine. Matches plurals too (medicines, doses, ...).
const MEDICINE_WORD = "(?:medicines?|medications?|doses?|drugs?|pills?)";
// The banned words. "safe" also covers "unsafe", "safely" and "safer".
const RISK_WORD = "(?:un)?(?:safe(?:ly|r)?|dangerous(?:ly)?)";
// Up to 4 other words may sit between the two, in either order.
// Example hits: "a safe dose", "this medicine is not dangerous".
const GAP = "(?:\\W+\\w+){0,4}\\W+";
const RISK_NEAR_MEDICINE = new RegExp(
  `\\b${RISK_WORD}\\b${GAP}${MEDICINE_WORD}\\b|\\b${MEDICINE_WORD}\\b${GAP}${RISK_WORD}\\b`,
  "i",
);

const RULES: { name: string; pattern: RegExp }[] = [
  { name: "em dash", pattern: EM_DASH },
  { name: '"all clear"', pattern: ALL_CLEAR },
  { name: '"safe" or "dangerous" near a medicine word', pattern: RISK_NEAR_MEDICINE },
];

// An exclamation mark that ends a word or a sentence. Not the "!" of code.
// Inside a string, a "!" before a letter or a hyphen is a Tailwind modifier, such as "!mt-0".
const EXCLAMATION = /!(?![=\w-])/;

// Covers plurals and longer forms too: warnings, dangerous, risky, errors.
const ALARM_WORD = /\b(?:urgent\w*|warn(?:ing)?s?|danger\w*|risk\w*|problem\w*|errors?)\b/i;

const CALM_RULES: { name: string; pattern: RegExp }[] = [
  { name: "exclamation mark", pattern: EXCLAMATION },
  { name: "alarm word", pattern: ALARM_WORD },
];

/** The sample papers quote a clinic's own words, so the alarm-word rule does not apply to them. */
const PAPERS_AS_WRITTEN = [join("data", "papers.ts")];

/**
 * The words in a source file that can reach the screen: quoted strings,
 * template strings and the text between JSX tags. Comments are dropped
 * first. Rough on purpose: it may pick up a class name or an id, which is
 * harmless, because those never hold the banned words.
 */
export function userFacingStrings(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
  const found: string[] = [];
  for (const match of code.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
    found.push(match[1] ?? match[2] ?? match[3] ?? "");
  }
  // JSX text: between a tag's ">" and the next "<" or "{", with no code punctuation in it.
  for (const match of code.matchAll(/>([^<>{}]*)(?=[<{])/g)) {
    const text = (match[1] ?? "").trim();
    if (text && !/[;=]|\)\s*$|^\s*\(/.test(text)) found.push(text);
  }
  // JSX text after an expression: from "}" to the next tag.
  for (const match of code.matchAll(/\}([^<>{};=()\n]+)(?=<\/)/g)) {
    found.push((match[1] ?? "").trim());
  }
  return found.filter((text) => text.trim().length > 0);
}

/** The calm rules, on user-facing strings only. One message per broken rule per string. */
export function findCalmProblems(source: string, rules = CALM_RULES): string[] {
  const problems: string[] = [];
  for (const text of userFacingStrings(source)) {
    for (const rule of rules) {
      if (rule.pattern.test(text)) problems.push(`${rule.name}: ${text.trim().replace(/\s+/g, " ").slice(0, 120)}`);
    }
  }
  return problems;
}

/** Returns one message per broken rule per line. Empty means the text is fine. */
export function findCopyProblems(text: string): string[] {
  const problems: string[] = [];
  text.split("\n").forEach((line, index) => {
    for (const rule of RULES) {
      if (rule.pattern.test(line)) {
        problems.push(`line ${index + 1}: ${rule.name}: ${line.trim()}`);
      }
    }
  });
  return problems;
}

/** The handwriting font and its licence are someone else's files, shown as shipped. Neither holds our words. */
const THIRD_PARTY_DIR = join(SRC_DIR, "assets", "fonts");

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (path === THIRD_PARTY_DIR) return [];
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

describe("copy check rules", () => {
  it.each([
    "Stopped \u2014 last week",
    "All clear",
    "The results are ALL  CLEAR.",
    "This is a safe dose",
    "This medicine is not dangerous",
    "The pills are safe",
    "A dangerous drug",
    "Is this medication safe to take?",
  ])("flags: %s", (text) => {
    expect(findCopyProblems(text)).not.toHaveLength(0);
  });

  it.each([
    "Ask the doctor which dose is right.",
    "Prescribed medicines",
    "Keep your papers in a safe place.",
    "Clear all filters",
    "Stopped - last week",
  ])("allows: %s", (text) => {
    expect(findCopyProblems(text)).toEqual([]);
  });
});

describe("calm copy rules", () => {
  it.each([
    'const TITLE = "Welcome back!";',
    "<p>All done!</p>",
    "<p>Nice work, {name}!</p>",
    'const NOTE = "Urgent: call the doctor";',
    "<h2>A warning about this medicine</h2>",
    "const text = `This is a ${kind} problem.`;",
    "<p>There is a risk here</p>",
    "label: 'Something went wrong. Error 12',",
    '<Tag label="Danger" />',
  ])("flags: %s", (source) => {
    expect(findCalmProblems(source)).not.toHaveLength(0);
  });

  it.each([
    'if (a !== b && !done) throw new Error("No paper with that id");',
    "} catch (error) { return fallback; }",
    "// A comment may say warning or error, or even shout!",
    "/* The problem this solves */ const x = 1;",
    "const ok = !value;",
    'const className = "!mt-0 text-ink";',
    "<p>Ask the doctor which dose is right.</p>",
    'const TITLE = "Questions for the next visit";',
  ])("allows: %s", (source) => {
    expect(findCalmProblems(source)).toEqual([]);
  });

  it("reads quoted strings, template strings and the text between tags", () => {
    const found = userFacingStrings('const a = "One"; const b = `Two ${a}`;\nreturn <p className="x">Three {a} four</p>;');
    expect(found).toEqual(expect.arrayContaining(["One", "Two ${a}", "Three", "four"]));
  });
});

describe("copy in src/", () => {
  const files = listFiles(SRC_DIR);

  it("finds files to scan", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it("has no banned wording", () => {
    const problems = files.flatMap((file) =>
      findCopyProblems(readFileSync(file, "utf8")).map(
        (problem) => `${relative(SRC_DIR, file)}: ${problem}`,
      ),
    );
    expect(problems).toEqual([]);
  });

  it("has no exclamation mark and no alarm word in anything a person reads", () => {
    // Every file is held to this, the explain notes and the decision lines too.
    const problems = files.flatMap((file) => {
      const name = relative(SRC_DIR, file);
      const rules = PAPERS_AS_WRITTEN.includes(name) ? CALM_RULES.filter((rule) => rule.name !== "alarm word") : CALM_RULES;
      return findCalmProblems(readFileSync(file, "utf8"), rules).map((problem) => `${name}: ${problem}`);
    });
    expect(problems).toEqual([]);
    for (const name of ["content/explain.ts", "content/decisions.ts", "content/tour.ts"]) {
      expect(files.some((file) => relative(SRC_DIR, file) === name), name).toBe(true);
    }
  });

  it("scans the words on the built screens", () => {
    const strings = files.flatMap((file) => userFacingStrings(readFileSync(file, "utf8")));
    for (const text of ["At a glance", "Two records say different things", "See the questions", "Questions for the next visit"]) {
      expect(strings.some((found) => found.includes(text)), text).toBe(true);
    }
  });
});
