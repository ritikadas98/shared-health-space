# Spec: Shared health space prototype, V1

Status: approved, 6 Dec 2026

## Assumptions I'm making

Correct any of these before the plan is written.

1. **It's a web app, built mobile-first.** The person who helps uses a phone. On a laptop it shows inside a phone frame, with a side panel explaining each design choice for the reviewer.
2. **There's no backend and no real AI.** Every screen runs on fixed, made-up sample data. "AI" outputs are pre-written. Nothing is sent anywhere.
3. **The stack is Vite, React, TypeScript and Tailwind CSS,** deployed to GitHub Pages with a GitHub Action. Hash routing, so deep links work on Pages.
4. **The sample patient is made up and US-based,** because v1 launches in the US. One handwritten prescription photo is included to show the design is built for India's harder case (D23).
5. **It isn't an OpenAI product, but it follows ChatGPT's design language.** It reads as "a concept for ChatGPT Health": the same calm, neutral feel and familiar patterns, with a few elements of its own. No OpenAI logo, wordmark, proprietary fonts or brand assets, and a clear "Concept prototype. Not an OpenAI product" label.
6. **English only.** Copy follows the submission's style: plain words, short sentences, no em dashes.
7. **Modern browsers only:** recent Chrome, Safari, Firefox and Edge, plus mobile Safari and Chrome.

## Objective

A clickable prototype of the shared health space (solution S2), good enough to:

- show reviewers at Needl how the feature works, in a few minutes, with no explanation needed
- run the usability tests in `Appendix_mvp.md`: the handover test (A3), invite and accept (A1, A8), and whether people use the page links (A12)

**Users of the prototype:** a reviewer clicking through on a laptop, and a test participant on a phone.

**The story it tells:** Clara looks after her mother, Stevie, 72. Stevie sees a heart doctor and a family doctor, and was recently in hospital. Clara starts a space for her, Stevie accepts, papers go in, and the summary shows her picture with the page behind every fact. A medicine mismatch appears between her discharge summary and her family doctor's list. Clara then gets her brother Sam, visiting, up to speed in a minute. *(First names only. The surname, Marsh, is made up, and so are all papers and details. No real person is meant.)*

### Screens and what each must do

| # | Screen | Must show | Decision |
| --- | --- | --- | --- |
| 1 | **Intro** | What the concept is, in two sentences. A "Concept prototype. Not an OpenAI product" label. Start button | |
| 2 | **Start a space** | Two choices: "For myself" or "For someone I help" | D27 |
| 3 | **Invite and accept** | Clara sends Stevie one link by text message, with both names filled in. Clara sees its status: sent, opened, accepted, with resend. Switch to Stevie's view: the link opens straight to "Accept Clara's space for you", she accepts and becomes the owner. No rewards anywhere | D27, D31 |
| 4 | **Who sees what** (patient view) | Each person, each type of record, on or off. Mental health and sexual health start hidden. Medicines are their own type. Hiding a paper says its medicines stay visible. Hiding a medicine shows a plain warning first. Remove a person | D22, D30 |
| 5 | **Add a paper** | Four ways in: automatic records, photo, file, a forwarded PDF (email, text or WhatsApp) | D19 |
| 6 | **What I read** | The text the AI pulled out, next to the paper. Every medicine name to confirm. An unreadable part flagged, not guessed | D21 |
| 7 | **Paper explained** | Plain words. What changed since the last paper. Good and bad response buttons (D35) | |
| 8 | **The summary** (core screen) | Conditions, "Prescribed medicines" and doses, recent events, care team and places. A source chip on every fact. The coverage line. Good and bad response buttons. One medicine marked "stopped" by the family, shown as what the family said, and one drugstore painkiller with a "No paper" tag | D25, D12, D32 |
| 9 | **Source view** | The paper with the exact passage highlighted, opened from any source chip | |
| 10 | **Papers that disagree** | Both pages side by side, the differing lines highlighted, one question for the doctor or pharmacist, copyable. No severity, no advice | D11, D18, D29 |
| 11 | **Get someone up to speed** | Pick who's reading: a new doctor, a new caregiver, or family catching up. A large-type view of the summary for showing on a phone | D25, D28 |
| 12 | **What changed** | Changes since you last looked | O5 |
| 13 | **Ask a follow-up** | Preset questions, including "So which dose is right?", with a reply that points back to the doctor. Tapping bad response opens "What was wrong?": doesn't match the paper, something's missing, hard to understand, sounded like medical advice, plus a text box. A thank-you note confirms nothing in the space changed | D10, D18 |
| 14 | **Two views** | A switch between Clara and Stevie. Stevie hides her therapy note: Clara's coverage line says the patient may keep some papers private, no flag reveals the note, but the medicine listed on it still shows in Clara's medicine list. If Stevie hides that medicine too, she sees the warning first. Stevie gets a private note about a flag involving anything hidden | D22, D30 |

### Design direction

**Borrowed from ChatGPT's design language** (patterns, not brand assets):

- Mostly white and near-black, with light grey surfaces and thin borders. Very little colour.
- A plain sans-serif system font. Medium weight for headings, no decorative type.
- On laptops, a light grey left sidebar with "Health" selected. On phones, a top bar and a slide-out menu.
- A rounded, pill-shaped message box at the bottom of Chats, with suggested prompts above it as soft chips.
- Black, fully rounded primary buttons. Generous white space. Soft rounded cards.
- Health's tab pattern: Home, Chats, Records, Accounts.

**Our own elements** (what makes the concept stand out):

- **The space switcher** at the top: "My health" and "Stevie's health", with small round avatars for who's in the space.
- **The People tab**, the only new tab.
- **Source chips:** small, rounded, numbered markers after every fact, in one quiet accent colour (a muted teal), the only colour on most screens.
- **Paper cards** drawn like real documents: a slightly off-white page, a header, and the cited passage highlighted when opened.
- **The coverage line:** a thin bar under the summary saying what was read and what wasn't.
- **"Said by family" and "No paper" tags,** visibly different from what the AI read.
- **The mismatch card:** two pages side by side, joined by a thin line between the differing lines, ending in a question.

**Colour (revised 6 Dec, after the Task 3 review):** pure white felt clinical, so colour is added where it means something:

- **A colour per person:** Stevie soft peach, Clara sage green, Sam lavender. On avatars, the space switcher, "Said by" tags and the People tab.
- **Warm off-white** behind the phone and under cards, instead of bright white.
- **Soft tinted icon tiles** for each summary section (conditions, prescribed medicines, recent events, care team and places).
- Teal stays reserved for source chips.
- **Never red, amber or green on anything medical.** They read as severity (D18) or "all clear" (D12). The mismatch card stays neutral.

**Calm by design (D36, 6 Dec):** less text, detail folded, one clear action per screen, no alarm. The home screen leads with "At a glance" (what changed, what to ask, who's helping). The mismatch entry reads "3 questions for Stevie's next visit". One source chip per line with a paper count. Explain cards are one line with tappable decision tags. Each tour step has one "try this" hint and a soft pulse on the thing to tap. Question cards show only the conflicting line from each paper; the whole paper is one tap away. The same rule holds everywhere: the one fact that matters up front, the rest behind a tap. A reviewer finishes the tour in about 3 minutes and the whole review in 5.

**Layout (confirmed 6 Dec):** on laptops, the phone frame and the reviewer panel, centred together. No ChatGPT-style left sidebar, because the reviewer panel carries the explain notes.

**Never:** the OpenAI logo or wordmark, OpenAI's own fonts, ChatGPT's exact icons or illustrations, or anything that could pass as the real product. The "not an OpenAI product" label stays on every screen.

### How the screens sit in the tabs

| Tab | Screens |
| --- | --- |
| **Home** | 8 The summary (with the mismatch card and "Get someone up to speed"), 9 Source view, 10 Papers that disagree, 11 Get someone up to speed, 12 What changed |
| **Chats** | 13 Ask a follow-up |
| **Records** | 5 Add a paper, 6 What I read, 7 Paper explained, and the list of all papers |
| **Accounts** | Automatic records, connected from Stevie's side only |
| **People** (new) | 3 Invite and accept, 4 Who sees what, 14 Two views |

Screens 1 and 2 (intro and start a space) sit before the tabs.

### Explain mode (for reviewers)

On a laptop, a side panel explains the current screen in two or three lines: the user problem it solves and the decision behind it (for example, "No severity ranking: the reader isn't a clinician. D18"). It can be turned off for test participants.

### Sample data (all made up)

| Paper | Type | Purpose in the story |
| --- | --- | --- |
| Hospital discharge summary | PDF, 2 pages | Lists metoprolol succinate 25 mg once daily. Stops aspirin |
| Family doctor's medicine list | Portal record | Lists metoprolol succinate 50 mg once daily, and aspirin 81 mg. Dated before the hospital stay, so it doesn't list apixaban. Creates three mismatches: a different dose (metoprolol), a medicine stopped on one paper but listed on the other (aspirin), and a new blood thinner missing from the family doctor's list (apixaban) |
| Heart doctor's note | Photo | Mentions apixaban (a blood thinner) and Lipitor. Shows Lipitor matched to atorvastatin by what's inside |
| Pharmacy label | Photo | Atorvastatin 40 mg. Confirms the match |
| Lab report | PDF forwarded by email | Kidney function. Shows "what changed" |
| Handwritten prescription | Photo | One line unreadable and flagged, not guessed |
| Family-reported items | Entered by Clara | Mom stopped the aspirin last week, says Clara. Stevie takes a drugstore painkiller (acetaminophen) that's on no paper. Tests D32 |
| Therapy note | File | Hidden by Stevie. Lists an antidepressant, which stays visible in the medicine list unless she hides it knowingly. Tests D22 and D30 |

## Tech stack

- Node 20
- Vite 5, React 18, TypeScript 5
- Tailwind CSS 3
- React Router 6 (hash router)
- Framer Motion, for transitions
- Lucide icons
- Vitest and Testing Library for unit tests. Playwright (pre-installed) for end-to-end tests
- @axe-core/playwright for the accessibility check (test only, approved 6 Dec)

## Commands

```
Install:     npm ci
Dev:         npm run dev
Build:       npm run build
Preview:     npm run preview
Unit tests:  npm test
End to end:  npm run e2e -- --trace off
Lint:        npm run lint
Typecheck:   npm run typecheck
Deploy:      push to main; .github/workflows/deploy.yml builds and publishes to GitHub Pages
```

## Project structure

```
prototype/
  SPEC.md                 this file
  index.html
  src/
    main.tsx              entry, router
    screens/              one file per screen (Intro.tsx, Summary.tsx, ...)
    components/           shared parts (SourceChip, CoverageLine, PhoneFrame, ExplainPanel, ...)
    data/                 the made-up patient, papers and people (patient.ts, papers.ts)
    lib/
      mismatch.ts         the fixed comparison rules: matches by ingredient, reports different dose or missing on one side
      visibility.ts       what each person can see, given the patient's choices
    styles/
  public/papers/          images of the made-up papers
  tests/                  unit tests for lib/
  e2e/                    Playwright flows
  .github/workflows/deploy.yml
```

## Code style

TypeScript strict. Function components. Data and rules kept out of screens, so the rules can be unit-tested.

```ts
// lib/mismatch.ts
export type Medicine = { ingredient: string; strengthMg: number; frequency: string; source: SourceRef };

export type Mismatch =
  | { kind: "different-dose"; a: Medicine; b: Medicine }
  | { kind: "missing-on-one"; present: Medicine; missingFrom: PaperId };

// Fixed rules compare. The model never decides what counts as a mismatch (D11).
export function findMismatches(listA: Medicine[], listB: Medicine[]): Mismatch[] {
  // Match by ingredient, never by brand name (D21)
  ...
}
```

- File names: PascalCase for components, camelCase for lib.
- Copy lives next to the screen that uses it, in plain strings. No em dashes. Never the words "all clear", "safe" or "dangerous" about a medicine.

## Testing strategy

| Level | What | Where |
| --- | --- | --- |
| Unit | `findMismatches` (Lipitor matches atorvastatin; metoprolol succinate 25 vs 50 is a different dose; aspirin on one list only is missing-on-one; tartrate and succinate never merge). `visibility` (a hidden paper never reaches Clara's view, flags or coverage count; the medicines on a hidden paper still reach her medicine list; a hidden medicine doesn't) | `tests/` |
| End to end | The full story clicks through with no dead ends. Source chips open the right page. The follow-up reply never picks a dose | `e2e/` |
| Copy check | A test that fails if any screen text contains "all clear" or an em dash | `tests/copy.test.ts` |
| Visual | Screenshots of each screen at 390 px (phone) and 1440 px (laptop), for the submission | `e2e/` |

## Boundaries

- **Always:** run the unit tests and the build before each push. Keep all data made up. Keep the "not an OpenAI product" label on the intro and in the footer.
- **Ask first:** adding a dependency not listed above. Changing the story or the sample data. Changing the hosting.
- **Never:** use OpenAI's logo, wordmark, fonts or other brand assets. Use real patient data or real people's names. Add analytics, tracking or network calls. Show a severity ranking or a recommended action. Say "all clear".

## Success criteria

1. All 14 screens are reachable and the story clicks through from intro to "get someone up to speed" with no dead ends.
2. Every fact on the summary has a source chip that opens the right paper with the passage highlighted.
3. The mismatch screen shows both pages side by side and ends in a question, with no severity or advice.
4. With the therapy note hidden, Clara's view shows no sign of the note except the standard line "The patient may keep some papers private." The antidepressant on it still appears in her medicine list. Hiding the medicine itself shows Stevie a warning first.
5. Works at 390 px wide and at 1440 px. On a laptop, the phone frame and explain panel show side by side.
6. Accessibility: Lighthouse accessibility score of 90 or more. Every control works by keyboard. Text contrast meets WCAG AA.
7. First load under 2 seconds on a normal connection. Build under 500 KB of JavaScript.
8. Unit tests, the copy check and end-to-end tests pass.
9. Deployed at a public GitHub Pages URL.

## Out of scope (deferred)

- A real AI or backend: the prototype tests the experience, not the model.
- Voice notes: a "could have" in MoSCoW.
- Sharing outside ChatGPT with a time-limited link: needs its own privacy design.
- Logging the doctor's answer: a "should have". Add if time allows.
- Notifications.
- Hired caregiver, care record, discussion (v2), under-13s and guardians (v2), emergency lock screen (v2 idea), languages beyond English.

## Decisions (were open questions, approved 6 Dec 2026)

1. **Repository:** `shared-health-space` under ritikadas98. Address: ritikadas98.github.io/shared-health-space.
2. **Story:** Clara and her mother Stevie (surname Marsh, made up), in the US, with one handwritten prescription to show the India design.
3. **Explain mode:** on by default, with a switch to turn it off.
4. **Look and feel (revised 6 Dec):** close to ChatGPT's design language, with some elements of our own. See "Design direction" below.
7. **Structure (revised 6 Dec):** mirrors ChatGPT Health's tabs. A space switcher ("My health" / "Stevie's health") and five tabs: Home, Chats, Records, Accounts, People.
5. **Build:** built in this session. The folder is handed over to push to GitHub.
6. **Guided path:** the intro offers a 3-minute guided path (start, invite, summary, a source chip, the mismatch, get someone up to speed). Every other screen stays reachable from the summary.
