import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PAPER_IDS } from "../src/data/papers";

// Shared by the accessibility pass, the motion check and the walk-through.

export const STORY_KEY = "shared-health-space.story.v1";
export const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];

/** Every route inside the app shell. */
export const ROUTES = [
  "/intro",
  "/start",
  "/home",
  `/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol`,
  `/home/source/${PAPER_IDS.labReport}/lab-egfr`,
  "/home/disagree",
  "/home/up-to-speed",
  "/home/up-to-speed?reader=doctor&card=1",
  "/home/up-to-speed?reader=caregiver&card=1",
  "/home/up-to-speed?reader=family&card=1",
  "/home/changes",
  "/chats",
  "/records",
  `/records/${PAPER_IDS.dischargeSummary}`,
  `/records/${PAPER_IDS.handwrittenPrescription}`,
  "/records/add",
  "/records/read",
  "/records/explained",
  "/accounts",
  "/people",
  "/people/invite",
  "/people/sharing",
  "/people/two-views",
];

/** The story as each person meets it once the space is accepted. */
export const VIEWERS = [
  { name: "Clara", story: { accepted: true } },
  { name: "Stevie", story: { accepted: true, invite: "opened", viewerId: "stevie" } },
] as const;

/** Lets the short entry fade finish, so screenshots and axe see the settled page. */
export async function settle(page: Page) {
  await page.waitForTimeout(400);
}

/** Opens a route with the story already at a given point, as if saved in this session. */
export async function open(page: Page, hash: string, story: Record<string, unknown> = { accepted: true }) {
  await page.addInitScript(
    ([key, value]) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    [STORY_KEY, JSON.stringify(story)] as const,
  );
  await page.goto(`./#${hash}`);
  await settle(page);
}

/** Shows another route on a page that is already open. The story is kept. */
export async function go(page: Page, hash: string) {
  await page.goto(`./#${hash}`);
  await settle(page);
}

/** Every axe finding is printed. Serious and critical ones fail. */
export async function expectNoBlockingAxeIssues(page: Page, where: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const found = results.violations.map((v) => `${v.impact}: ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  if (found.length > 0) console.log(`axe ${where}: ${JSON.stringify(found)}`);
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${where}: ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}
