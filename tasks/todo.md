# Tasks: shared health space prototype

Plan: `plan.md`. Spec: `../SPEC.md`. Each task runs as one Fable build agent. A task is done only when every box is ticked and Claude has reviewed it.

**Definition of done for every task:** `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass. No em dashes in copy. No real names, data, network calls or OpenAI brand assets. The "Concept prototype. Not an OpenAI product" label stays visible.

---

## Task 1: Scaffold, tooling and deploy workflow

**Description:** Create the Vite, React and TypeScript project in `prototype/` with Tailwind, React Router (hash), Framer Motion, Lucide, Vitest, Testing Library, ESLint and Playwright config. Add the copy check test and the GitHub Pages workflow. One placeholder page proves the pipeline.

**Acceptance criteria:**
- [x] All commands in the spec exist and run: dev, build, preview, test, e2e, lint, typecheck
- [x] `vite.config.ts` has `base: "/shared-health-space/"`. Preview serves the app under that path
- [x] `tests/copy.test.ts` scans `src/` and fails on an em dash, "all clear", or "safe"/"dangerous" next to a medicine word
- [x] `.github/workflows/deploy.yml` builds and deploys to Pages on push to main

**Verification:** all four standard commands pass. `npm run preview` opens the placeholder at `/shared-health-space/`. Playwright smoke test passes with `--trace off`.

**Dependencies:** none

**Files:** `package.json`, `vite.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `index.html`, `src/main.tsx`, `tests/copy.test.ts`, `playwright.config.ts`, `.github/workflows/deploy.yml`

**Note:** install `@axe-core/playwright` as a dev dependency here (approved). Use the pre-installed Playwright: do not run `playwright install`. If the project pins its own @playwright/test, launch with `executablePath: '/opt/pw-browsers/chromium'`.

**Scope:** M

---

## Task 2: Data and rules, test first

**Description:** Write the types, the made-up story data and the two rule modules. Tests first, then code.

**Acceptance criteria:**
- [x] `src/data/`: people (Clara, Stevie, Sam), the 7 papers from the spec with passages that have ids, family-reported items (aspirin stopped, acetaminophen with no paper)
- [x] `src/lib/mismatch.ts`: matches by ingredient, never brand. Lipitor matches atorvastatin. Metoprolol succinate 25 vs 50 mg is "different-dose". Aspirin on one list is "missing-on-one". Tartrate and succinate never merge
- [x] `src/lib/visibility.ts`: a hidden paper never reaches Clara's view, flags or coverage counts. Medicines on a hidden paper still reach her medicine list. A hidden medicine doesn't. A mismatch involving a hidden medicine produces a private note for Stevie only

**Verification:** `npm test` shows the tests above, written before the code and now passing.

**Dependencies:** Task 1

**Files:** `src/data/people.ts`, `src/data/papers.ts`, `src/data/family.ts`, `src/lib/types.ts`, `src/lib/mismatch.ts`, `src/lib/visibility.ts`, `tests/mismatch.test.ts`, `tests/visibility.test.ts`

**Scope:** M

---

## Task 3: App shell

**Description:** The frame every screen sits in, and the shared parts.

**Acceptance criteria:**
- [x] Design tokens (colours, type scale, spacing, radius) in Tailwind config, following the spec's "Design direction": ChatGPT-like neutrals, one teal accent for source chips
- [x] Space switcher ("My health" / "Stevie's health") and five tabs: Home, Chats, Records, Accounts, People. Laptop: phone frame with reviewer panel (sidebar dropped, user confirmed 6 Dec). Phone: top bar
- [x] `PhoneFrame` on laptops, full screen on phones. `ExplainPanel` beside it, on by default, with a switch
- [x] Story state in context and sessionStorage: viewer, accepted, sharing choices, hidden items, confirmed names, family status, feedback, explain mode. A "Restart story" button
- [x] A viewer switch between Clara and Stevie. Guided path progress (step x of 6, next and back)
- [x] Shared parts: `SourceChip`, `CoverageLine`, `FeedbackButtons`, `Card`, `Button`, `PaperView` (renders a paper and highlights a passage by id)

**Verification:** a test page shows every shared part. Screenshots at 390 px and 1440 px look right. Keyboard tabbing reaches every control.

**Dependencies:** Task 2

**Files:** `tailwind.config.ts`, `src/components/*`, `src/state/story.tsx`, `src/App.tsx`

**Scope:** M

---

## Checkpoint 1: Foundation
- [ ] All tests, typecheck, lint and build pass
- [x] User reviews the look (colours, type, frame) before screens are built. Approved with colour changes, done in Task 4

---

## Task 4: Intro, start a space, invite and accept (screens 1 to 3)

**Acceptance criteria:**
- [x] Intro: two sentences on the idea, the "not an OpenAI product" label, "Take the 3-minute tour" and "Explore freely"
- [x] Start: "For myself" or "For someone I help". Clara picks the second
- [x] Invite: Clara texts Stevie one link with both names filled in. Status moves sent, opened, accepted. Resend is there. No rewards anywhere
- [x] Switch to Stevie: the link opens to "Accept Clara's space for you". She accepts and becomes the owner

**Verification:** e2e: intro to accepted. Explain panel text matches each screen's decision (D27, D31).

**Dependencies:** Task 3. **Files:** `src/screens/Intro.tsx`, `Start.tsx`, `Invite.tsx`, e2e test. **Scope:** M

---

## Task 5: The summary and source view (screens 8 and 9)

**Acceptance criteria:**
- [x] Summary sections: conditions, "Prescribed medicines" with doses, recent events, doctors. A source chip on every paper fact
- [x] Family-reported items look different: aspirin marked "stopped, says Clara". Acetaminophen with a "No paper" tag instead of a chip
- [x] Coverage line: what was read, what couldn't be read, "The patient may keep some papers private"
- [x] A mismatch banner linking to screen 10. Links to screens 11, 12 and 13
- [x] Good and bad response buttons on the summary
- [x] Source view: opens from any chip, shows the paper with the exact passage highlighted, back returns to the same place

**Verification:** a test that every chip opens the right paper and passage. Phone screenshot is readable, with sections collapsed by default where needed.

**Dependencies:** Task 4. **Files:** `src/screens/Summary.tsx`, `Source.tsx`, tests. **Scope:** M

---

## Task 6: Papers that disagree (screen 10)

**Acceptance criteria:**
- [x] Both papers side by side (stacked on phones), the differing lines highlighted
- [x] Three mismatches from `mismatch.ts`: metoprolol dose, aspirin on one list only, and apixaban (the new blood thinner) missing from the family doctor's list. The apixaban card's question: does the family doctor know about the new blood thinner?
- [x] Each ends in one question for the doctor or pharmacist, with a copy button
- [x] No severity, no colour that signals danger, no advice, never "all clear"

**Verification:** test that the flags come from `findMismatches`, not hard-coded. Copy check passes.

**Dependencies:** Task 5. **Files:** `src/screens/Disagree.tsx`, test. **Scope:** S

---

## Task 7: Get someone up to speed (screen 11)

**Acceptance criteria:**
- [x] Pick who's reading: new doctor, new caregiver, family catching up
- [x] Large type, one topic per screen, swipe or next
- [x] The same facts in each view, only order and wording change. Source chips and coverage line stay
- [x] The caregiver view says "prescribed" and shows family-reported items as such (D32)
- [x] Ends the guided tour with a short "what you just saw" recap

**Verification:** a test that all three views hold the same set of facts (E8). e2e: the full guided path, start to recap.

**Dependencies:** Task 5. **Files:** `src/screens/UpToSpeed.tsx`, tests. **Scope:** M

---

## Checkpoint 2: Guided path
- [ ] The 3-minute path works end to end, covered by an e2e test
- [ ] User clicks through it and gives feedback before Phase 3

---

## Task 8: Who sees what, and two views (screens 4 and 14)

**Acceptance criteria:**
- [x] Stevie sets each person and each type on or off. Mental health and sexual health start hidden. Medicines are their own type
- [x] Hiding a paper says its medicines stay visible. Hiding a medicine shows the plain warning first. Remove a person
- [x] Two views: Stevie hides her therapy note. Clara's view shows no sign of it except the standard coverage line. The antidepressant still shows in Clara's list. If Stevie hides it, she sees the warning. Stevie gets a private note if a hidden medicine is in a mismatch

**Verification:** e2e: hide the note, switch to Clara, assert the note's title and text appear nowhere, assert the antidepressant does appear.

**Dependencies:** Task 7. **Files:** `src/screens/Sharing.tsx`, `TwoViews.tsx`, e2e. **Scope:** M

---

## Task 9: Add a paper, what I read, paper explained (screens 5 to 7)

**Acceptance criteria:**
- [ ] Four ways in: automatic records, photo, file, forwarded PDF (email, text or WhatsApp)
- [ ] What I read: the paper beside the extracted text. Each medicine name to confirm. The handwritten prescription's unreadable line flagged, not guessed
- [ ] Paper explained: plain words, what changed since the last paper, good and bad response buttons

**Verification:** e2e: add the handwritten prescription, see the flagged line, confirm names, see the explanation.

**Dependencies:** Task 5. **Files:** `src/screens/AddPaper.tsx`, `WhatIRead.tsx`, `Explained.tsx`, e2e. **Scope:** M

---

## Task 10: What changed, ask a follow-up, good and bad response (screens 12 and 13)

**Acceptance criteria:**
- [ ] What changed since you last looked: the new kidney lab, the discharge
- [ ] Preset follow-up questions, including "So which dose is right?". The reply points back to the doctor and never picks a dose
- [ ] Bad response opens "What was wrong?": doesn't match the paper, something's missing, hard to understand, sounded like medical advice, plus a text box. A thank-you note says nothing in the space changed

**Verification:** e2e: ask "So which dose is right?", assert no dose is chosen. Rate bad, pick a reason, see the thank-you.

**Dependencies:** Task 5. **Files:** `src/screens/Changes.tsx`, `Ask.tsx`, `src/components/FeedbackSheet.tsx`, e2e. **Scope:** M

---

## Checkpoint 3: All screens
- [ ] All 14 screens reachable from the summary or the tour
- [ ] Spec success criteria 1 to 5 met

---

## Task 11: Accessibility, performance and motion pass

**Acceptance criteria:**
- [ ] axe finds no serious or critical issues on any screen. Every control works by keyboard, with visible focus. Contrast meets WCAG AA
- [ ] JavaScript under 500 KB. First load under 2 s on a normal connection
- [ ] Motion is short and calm, and off with reduced motion

**Verification:** axe in Playwright on every route. Build size report. Lighthouse once on the live URL (accessibility 90 or more).

**Dependencies:** Checkpoint 3. **Files:** across `src/`, `e2e/a11y.spec.ts`. **Scope:** M

---

## Task 12: Full end-to-end tests, screenshots, README and hand-off

**Acceptance criteria:**
- [ ] e2e covers the full story with no dead ends
- [ ] Screenshots of every screen at 390 px and 1440 px (scale 2) in `screenshots/`, for the submission
- [ ] README: what it is, the not-an-OpenAI-product label, how to run, how to deploy, the push steps for the user

**Verification:** all tests pass. Screenshots reviewed.

**Dependencies:** Task 11. **Files:** `e2e/*`, `screenshots/`, `README.md`. **Scope:** M

---

## Checkpoint 4: Complete
- [ ] All 9 spec success criteria met
- [ ] Code review (code-review-and-quality)
- [ ] Folder handed to the user, with push steps
