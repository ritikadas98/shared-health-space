# Implementation plan: shared health space prototype

Source spec: `../SPEC.md` (approved 6 Dec 2026)

## Overview

A front-end-only, clickable prototype of the shared health space for ChatGPT Health. Made-up data, no real AI, no network calls. It tells one story: Clara looks after her mother Stevie, 72. 14 screens, a 3-minute guided path, and an explain panel for reviewers. Deployed to GitHub Pages at ritikadas98.github.io/shared-health-space.

## Who builds it

Built with **Fable**. Each task below runs as one Fable build agent, in order. The agent gets this plan, `../SPEC.md` and the task's section of `todo.md`. Claude reviews each task's result against its acceptance criteria before the next one starts. The user checks in at every checkpoint.

## Skills each task uses

| Skill | Where |
| --- | --- |
| incremental-implementation | Every task: thin slices, the build stays green |
| test-driven-development | Task 2: mismatch and visibility rules are written test first |
| frontend-ui-engineering | Tasks 3 to 10: components, layout, states, responsive |
| accessibility-engineering | Task 11: keyboard, contrast, screen reader labels, axe check |
| performance-optimization | Task 11: bundle under 500 KB, first load under 2 s |
| ci-cd-and-automation | Task 1 and 12: GitHub Pages workflow |
| code-review-and-quality | Final checkpoint |
| Lenny ai-native-ux (already applied in the spec) | Preset questions, not an empty box. People's entries shown apart from AI reading. People decide, the AI reads |

Not used: browser-testing-with-devtools (needs a Chrome DevTools connection this session doesn't have; Playwright covers it). Figma (the spec is enough for a prototype this size).

## Architecture decisions

- **Vite 5, React 18, TypeScript strict, Tailwind 3, React Router 6 with hash routing.** Hash routing so deep links work on GitHub Pages. `base: "/shared-health-space/"` in the Vite config.
- **Papers are drawn in code, not images.** Each made-up paper is structured data rendered as a styled document. This keeps them sharp at any size, lets the source view highlight an exact passage by id, and keeps the bundle small. The handwritten prescription uses a script font stack with a slight tilt, and one line deliberately smudged.
- **No web fonts.** System font stack for text, the system serif for headings. No font downloads means no network calls and a faster first load.
- **One story state, in React context.** Who is viewing (Clara or Stevie), whether Stevie accepted, sharing choices, hidden items, confirmed names, family-reported status, feedback given, explain mode on or off. Kept in sessionStorage so a refresh doesn't lose the place. A "Restart story" button resets it.
- **Rules live in `src/lib`, not in screens.** `mismatch.ts` (fixed comparison, by ingredient) and `visibility.ts` (what each person sees) are pure functions with unit tests. Screens only display their results (D11).
- **Copy lives next to each screen.** A test fails on any em dash, "all clear", "safe" or "dangerous" about a medicine.
- **Look:** follows ChatGPT's design language (white and near-black, light grey surfaces, system sans-serif, pill message box, black rounded buttons), with our own elements: the space switcher, the People tab, teal source chips, paper cards, the coverage line, family tags and the mismatch card. See the spec's "Design direction". Motion: short fades and slides with Framer Motion, off when the user prefers reduced motion.
- **Layout and structure:** a space switcher and five tabs (Home, Chats, Records, Accounts, People), mirroring ChatGPT Health. Under 900 px wide, the app fills the screen. On a laptop, the phone frame and the explain panel sit side by side, centred together, with the panel on the right.

## Task list

See `todo.md` for each task's acceptance criteria, verification and files.

### Phase 1: Foundation
- [x] Task 1: Scaffold, tooling and deploy workflow
- [x] Task 2: Data and rules, test first
- [x] Task 3: App shell: phone frame, explain panel, story state, navigation

### Checkpoint 1: Foundation
- [ ] Tests, typecheck, lint and build pass
- [ ] Shell renders at 390 px and 1440 px
- [ ] User reviews the look before screens are built

### Phase 2: The guided path (the core, built first)
- [x] Task 4: Intro, start a space, invite and accept (screens 1 to 3)
- [x] Task 5: The summary and source view (screens 8 and 9)
- [x] Task 6: Papers that disagree (screen 10)
- [x] Task 7: Get someone up to speed (screen 11)

### Checkpoint 2: Guided path
- [ ] The 3-minute path clicks through end to end with no dead ends
- [ ] An end-to-end test covers it
- [ ] User clicks through it

### Phase 3: The rest of the story
- [x] Task 8: Who sees what, and two views (screens 4 and 14)
- [ ] Task 9: Add a paper, what I read, paper explained (screens 5 to 7)
- [ ] Task 10: What changed, ask a follow-up, good and bad response (screens 12 and 13)

### Checkpoint 3: All screens
- [ ] All 14 screens reachable
- [ ] Spec success criteria 1 to 5 met

### Phase 4: Polish and ship
- [ ] Task 11: Accessibility, performance and motion pass
- [ ] Task 12: Full end-to-end tests, screenshots, README and hand-off

### Checkpoint 4: Complete
- [ ] All 9 spec success criteria met
- [ ] Code review done
- [ ] Folder handed to the user to push

## Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Pages base path breaks links or assets | High | Hash router, Vite `base`, and a preview test under the base path in Task 1 |
| The summary screen gets crowded on a phone | High | Built first in Phase 2. Sections collapse. User checks at Checkpoint 2 |
| Privacy logic leaks a hidden item into some view | High | All views read through `visibility.ts`. Unit tests in Task 2, end-to-end check in Task 8 |
| Bundle over 500 KB | Medium | No web fonts, papers in code, only Framer Motion and Lucide (imported icon by icon). Checked in Task 11 |
| Lighthouse can't run in this container | Low | Use axe in Playwright for accessibility, and the build size report. Run Lighthouse once on the live Pages URL |
| Fable and Claude style drift between tasks | Medium | Shared components and design tokens set in Task 3. Each task reviewed before the next |

## Open questions

1. Settled: `@axe-core/playwright` approved as a test-only dependency.
2. Repository `ritikadas98/shared-health-space` created by the user. This session's GitHub isn't linked yet, so either the user links GitHub in claude.ai connectors, or pushes the folder at hand-off.
