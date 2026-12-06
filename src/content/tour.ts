// The 3-minute guided path (spec decision 6). Each step names the route it
// lands on and one thing to try there. A screen can give a shorter hint for
// each tap it asks for. The last step ends in a short recap.

import { PAPER_IDS } from "../data/papers";

export type TourStep = {
  label: string;
  route: string;
  /** What to try, when the screen gives no hint of its own for the thing it points at. */
  hint: string;
  /** Shown once the screen has nothing left to tap, and the tour bar's own button is next. */
  nextHint?: string;
};

export const TOUR_STEPS: readonly TourStep[] = [
  { label: "Start a space", route: "/start", hint: "Pick who the space is for" },
  { label: "Invite and accept", route: "/people/invite", hint: "Send the link, then accept as Stevie" },
  { label: "The summary", route: "/home", hint: "Open a section, then tap a source" },
  // The metoprolol line on the discharge summary: one of the two doses that differ.
  {
    label: "A source",
    route: `/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol`,
    hint: "This is the line the summary read. Tap Next",
  },
  { label: "Questions for the visit", route: "/home/disagree", hint: "Tap the copy icon on the first question", nextHint: "Copied. Tap Next" },
  {
    label: "Get someone up to speed",
    route: "/home/up-to-speed",
    hint: "Pick a new caregiver",
    nextHint: "This is what Sam would read. Tap Finish tour",
  },
];

export const TOUR_LENGTH = TOUR_STEPS.length;

/** The recap card, where the tour's last step ends. */
export const TOUR_RECAP_ROUTE = "/home/up-to-speed?reader=caregiver&card=recap";
