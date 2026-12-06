# Design review: shared health space prototype

Reviewed 6 Dec 2026. Stage: final polish before submission. Method: the design-critique framework (first impression, usability, hierarchy, consistency, accessibility), ux-copy principles (clear, concise, consistent, useful, human, CTAs start with a verb) and the frontend-design guidance on restraint, type and motion. Every built screen was screenshotted at 390x844 and 1440x900 and looked at: intro, start (both choices), invite as Clara (before and after sending), accept as Stevie, home (Clara, Stevie, invite pending, each section open), space switcher, chip picker, source view, questions page (all three cards), up to speed (chooser and each reader's first card), recap, explain on and off, the menu, and every tap of the tour.

Readers kept in mind: a worried adult child, an older patient reading about herself, and a reviewer with five minutes (D36).

Priorities: **P1** fix now. **P2** fix if cheap. **P3** note only.

## First impression

- **What draws the eye first:** on home, the black "See the questions" pill inside "At a glance". That is correct: it is the one thing to do (D36).
- **Emotional reaction:** calm. Warm off-white, one teal, three soft person colours, no red or green anywhere. It reads as ChatGPT-like without passing as the product.
- **Is the purpose clear:** yes on home and on the questions page. Less so on the tour, which was the weakest part: the bar pointed at one thing while a second black button asked to be tapped, and the hint went stale.
- **Biggest opportunity:** reading load. Several screens showed more than the fact they were about: whole medicine lists inside each question card, the whole two-page paper behind a single cited line, and sentences that repeated a button's own label.

## Findings by screen

### Guided tour (all steps)

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| T1 | Step 6 needed six "Next card" taps to reach the recap. The reviewer taps the same button over and over with no new idea | P1 | Fixed. Step 6 is now three taps: pick the caregiver, "Finish tour", "Explore the rest". "Finish tour" goes to the recap from any card. The other cards stay reachable with "Next card" |
| T2 | Step 2 took five taps, two of them only to get back to where the story continues | P1 | Fixed. Four taps: send, switch to Stevie's phone, accept, switch back. On the tour, switching back to Clara's phone moves on to the summary. The accepted status is still on the invite screen |
| T3 | Two black buttons at once. The bar's "Next" was black on every step, beside the black button the ring pointed at. On step 6 there were three: "Next card", "Finish" and the ring | P1 | Fixed. While the screen has its own thing to tap, the bar's button is an outline and Back is plain text. It turns black, with the ring, only when it is the next move. On step 6 "Next card" is an outline too |
| T4 | The hint did not change within a step. On step 6 it still said "Pick a new caregiver" on card 5. On step 2 it said "Send the link, then accept on Stevie's phone" for all five taps | P1 | Fixed. Each thing the tour points at carries its own few words: "Send the link to Stevie", "Now open it on Stevie's phone", "Accept, as Stevie", "Open Prescribed medicines", "Copied. Tap Next" and so on |
| T5 | "Finish" ended the tour silently on whatever screen was showing. No recap, no next step | P1 | Fixed. It is named "Finish tour", lands on the recap, and from the recap goes to the summary |
| T6 | Step 4's hint "This is the exact line the summary read" sat under "Try this:" but asked for nothing | P2 | Fixed: "This is the line the summary read. Tap Next" |
| T7 | On Stevie's "This space is yours now", "Go to my summary" is black while the ring is on the outline button below it | P3 | Left. Both are valid ways on, and the hint names the one the tour follows |

Tour length: 21 taps before, 15 after (2, 4, 3, 1, 2, 3).

### Home summary

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| H1 | In "At a glance" the helper avatars overlapped so far that Clara read "C" | P1 | Fixed. The overlap is 4 px, and the row sits on the same left edge as the icon rows. The same overlap is used in the space switcher |
| H2 | "AT A GLANCE" and other labels in tracked capitals. Capitals read louder than the content they sit over, and are harder for older eyes | P2 | Fixed everywhere. Labels are sentence case, medium weight, muted |
| H3 | The lead card looked the same as the four folded sections under it | P2 | Fixed. "At a glance" has a faint lift and a little more room. Sections stay flat, so the lead card is the one that stands off the page |
| H4 | Section headers gave no response to a pointer, and opened with a jump | P2 | Fixed. Soft hover, the chevron turns over 200 ms, and the body slides in 4 px. No fade, so text keeps full contrast from the first frame |
| H5 | "What changed since you last looked" wrapped to two lines in a list of one-line actions | P2 | Fixed: "What changed" |
| H6 | "Updated from 6 papers" in the header and "6 papers read" in the coverage line say nearly the same thing | P3 | Left. The coverage line is word for word by design (D12, D30) and the header carries the date |
| H7 | A single-paper chip shows the paper's name ("1 paper · Family doctor's list"), so medicine rows vary in length | P3 | Left on the summary: the name saves a tap. Removed on the large-type cards (see below) |

What works: the order (what changed, what to ask, who is helping), one chip per line, folded sections with counts, the "Said by" and "No paper" tags looking nothing like a source chip.

### Questions for the next visit

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| Q1 | Each paper excerpt listed every medicine on the paper. A card about metoprolol also showed apixaban, atorvastatin and aspirin, seven lines for a two-line difference | P1 | Fixed. Each excerpt shows only the line that differs, or "Not on this list". The connector, the paper's name, place and date, and "See the whole paper" all stay |
| Q2 | "See the whole paper" opened the source view, which now folds to one line. It would have needed a second tap | P1 | Fixed. That chip opens the paper unfolded |
| Q3 | The question, the point of the card, had the same weight as the paper lines above it | P2 | Fixed. The question is medium weight. The label above it is sentence case |
| Q4 | On a laptop the two papers sit side by side inside a phone-width frame, so titles wrap | P3 | Left. Side by side is a spec decision, and with one line per paper the pair now fits in view with its question |

What works: no ranking, no colour that reads as a result, the dashed neutral "Not on this list", one Copy per question.

### Source view

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| S1 | A chip for one fact opened two pages of paper. The cited line was highlighted, but the reader still met eleven other lines | P1 | Fixed. The paper opens folded to its header and the cited line, with its page number. "See the whole paper" and "8 more lines" sit under it |
| S2 | "The summary read the highlighted line." is about the system, not the reader | P2 | Fixed: "The highlighted line, as written on the paper." |

### Get someone up to speed, and the recap

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| U1 | In large type, a chip with a paper name ("1 paper · Family doctor's list") broke onto its own line under most facts | P2 | Fixed. Chips on the cards show the count only. The name is still spoken, and in the list the chip opens |
| U2 | The recap's five lines ran to two lines each | P2 | Fixed. Five short lines, with a small neutral tick in place of a bullet |
| U3 | Card and recap looked like every other card | P2 | Fixed. The same faint lift as "At a glance", since each is the one thing on its screen |
| U4 | "Shown on your phone. Nothing is sent." repeats under every card, beside the coverage line | P3 | Left. It is the promise of the screen (D6) and tests hold it on every card |

### Intro, start, invite and accept

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| I1 | Intro: "Take the 3-minute tour, then explore." sat right under a button that says "Take the 3-minute tour" | P2 | Fixed. One line: "Explain mode shows why each screen is built this way." |
| I2 | Accept: the paragraph and the two ticked lines said the same thing twice (you own it, you choose what people see) | P2 | Fixed. The paragraph is "Clara started a health space for you. If you accept, you own it." The two ticked lines carry the rest |
| I3 | Invite status: "Not yet" under both waiting steps, which the empty circles already say | P2 | Fixed. A waiting step has no note |
| I4 | Start: the disabled "Continue" is a mid grey that can look pressable | P3 | Left. It turns black the moment a choice is made, and the tour ring points at the choice first |
| I5 | The space switcher's pastel pill had no edge on the white bar | P2 | Fixed. A hairline in the owner's own colour |

### Explain panel (laptop)

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| E1 | "FOR REVIEWERS" in capitals | P2 | Fixed with H2 |
| E2 | One sentence per screen, tags fold the reasons. Nothing to cut | P3 | None needed |

### Across the app

| # | Finding | Priority | What was done |
| --- | --- | --- | --- |
| X1 | Buttons had no press feedback | P2 | Fixed. A 2% press-in on every pill button, off for disabled ones. Reduced motion already zeroes it |
| X2 | Paper cards had a single flat 1 px shadow, so a page did not read as lying on a card | P2 | Fixed. A tight contact shadow plus a short soft one |
| X3 | Screens 4, 5 to 7 and 12 to 14 are placeholders | P3 | Out of scope for this pass |

## Reading load

The rule applied: each screen shows the one thing it is about, and the rest is one tap away. Counts are words in the app's main area at 390 px, including the few spoken-only labels.

| Screen | Before | After | What was cut |
| --- | --- | --- | --- |
| Questions page, three cards | 411 | 333 | Every medicine line that is not the difference. The excerpts alone went from 106 words to 28 |
| Source view, discharge summary | 84 | 44 | Eleven lines of the paper, now behind "See the whole paper" |
| Recap | 77 | 67 | Five lines shortened, 40 words to 30 |
| Intro | 78 | 67 | The line repeating the button |
| Accept, as Stevie | 64 | 53 | The half of the paragraph the ticked lines already say |
| Invite, after sending | 79 | 75 | "Not yet", twice |
| Home | 113 | 109 | "since you last looked" |
| Up to speed, caregiver card 1 | 8 fewer visible words | | Paper names on three chips. Still spoken, still in the picker |
| Tour | 21 taps | 15 taps | Six repeated taps. Hints are now 2 to 9 words, one per tap |

Not cut, on purpose: the coverage line (D12), "The patient may keep some papers private" (D30), "Prescribed, as written on the papers" (D32), and "Nothing is shared in her name" on the invite (D27). Calm never means hiding (D36).

## Consistency

| Element | Issue | Fix |
| --- | --- | --- |
| Labels | Capitals in seven places, sentence case elsewhere | One style: sentence case, medium, muted |
| Avatar stacks | Three different overlaps | One overlap, 4 px |
| Primary action | Up to three black buttons on tour screens | One black button per screen while on the tour |
| Depth | Every card flat | Lift only on the card a screen leads with. Pages get a paper shadow |

## Accessibility

- **Contrast:** passes. axe at 390 and 1440 on every changed route and state: 0 findings of any impact (40 runs).
- **Touch targets:** unchanged. Pills are 36 or 44 px.
- **Motion:** the unfold, the press-in and the progress bar all respect reduced motion through the existing global rule. The tour ring is unchanged.
- **Screen readers:** the tour bar's hint is in the same polite live region as before, so each new hint is announced. Folding the source view keeps the cited line's "Cited passage" label.

## Emotional tone (D36)

- For the caregiver: a question card now reads as two lines that differ and one question. Nothing else on the card can be mistaken for a second problem.
- For the patient: the accept screen is shorter and leads with ownership. "Not now" still changes nothing and says so.
- Nowhere was colour, a count badge or an alarm word added. No severity, no advice, no "all clear".

## Priority recommendations, as carried out

1. **Make the tour unmissable and short.** One black button, a hint per tap, 15 taps, a named "Finish tour" that ends on the recap.
2. **Show only the difference on the questions page,** and only the cited line in the source view.
3. **Fix the clipped avatars** and give the lead cards a little depth, so the eye lands on the right card first.

## Left for later

- T7, H6, H7, Q4, U4, I4, X3 above.
- The laptop layout keeps side-by-side papers inside the phone frame. If the frame ever widens, the excerpts are ready for it.
- Usability sessions should check assumption A13: does the folded source view leave people calmer, or do they want the whole paper first?
