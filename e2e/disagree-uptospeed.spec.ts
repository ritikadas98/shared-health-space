import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID, getPerson } from "../src/data/people";
import { buildDisagreements } from "../src/lib/disagree";
import { READERS, buildUpToSpeed } from "../src/lib/upToSpeed";
import type { Reader } from "../src/lib/upToSpeed";
import { defaultSharing, getView } from "../src/lib/visibility";

// Screens 10 and 11, and the whole guided tour. What each screen should show
// is worked out from the data, through the same rules the app uses.

const SHOTS = "test-results/shots/task6-7";
const STORY_KEY = "shared-health-space.story.v1";
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];

const sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID);
const claraView = getView({ papers: PAPERS, sharing, viewerId: "clara", ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
const disagreements = buildDisagreements(claraView, "Stevie");
const cardsFor = (reader: Reader) =>
  buildUpToSpeed(claraView, reader, { patientName: "Stevie", nameOf: (id) => getPerson(id).firstName });
const discharge = getPaper(PAPER_IDS.dischargeSummary);

const QUESTIONS = {
  "Metoprolol succinate":
    "The hospital discharge lists metoprolol succinate 25 mg once daily, and the family doctor's list says 50 mg. Which dose should Stevie take now?",
  Aspirin:
    "The discharge summary says aspirin was stopped, and the family doctor's list lists aspirin 81 mg. Should Stevie still take aspirin?",
  Apixaban:
    "The discharge summary lists apixaban 5 mg twice daily, a new blood thinner, but the family doctor's list does not. Does the family doctor know about it?",
} as const;

/** The question as the card shows it. Copy gives the full one above. */
const SHORT = {
  "Metoprolol succinate": "Which dose should Stevie take now: 25 mg or 50 mg?",
  Aspirin: "Should Stevie still take aspirin?",
  Apixaban: "Does the family doctor know about apixaban?",
} as const;

/** What each paper says, discharge summary first. */
const SAYS = {
  "Metoprolol succinate": ["25 mg, once daily", "50 mg, once daily"],
  Apixaban: ["5 mg, twice daily", "Not on this list"],
  Aspirin: ["Stopped", "81 mg, once daily"],
} as const;

const SEVERITY = /\b(severe|severity|urgent|critical|warning|danger\w*|safe\w*|unsafe|normal|abnormal|risk\w*|recommend\w*|all clear|priority)\b/i;
const READER_LINKS: Record<Reader, RegExp> = {
  doctor: /^A new doctor/,
  caregiver: /^A new caregiver \(Sam, visiting\)/,
  family: /^Family catching up/,
};

async function settle(page: Page) {
  // Let the short entry fade finish, so screenshots and axe see the settled page.
  await page.waitForTimeout(400);
}

/** Opens a route with the story already at a given point, as if saved in this session. */
async function open(page: Page, hash: string, story: Record<string, unknown> = { accepted: true }) {
  await page.addInitScript(
    ([key, value]) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    [STORY_KEY, JSON.stringify(story)] as const,
  );
  await page.goto(`./#${hash}`);
  await settle(page);
}

async function expectNoBlockingAxeIssues(page: Page, where: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const found = results.violations.map((v) => `${v.impact}: ${v.id} (${v.nodes.length})`);
  console.log(`axe ${where}: ${results.violations.length} violations ${JSON.stringify(found)}`);
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

/** Scrolls only the app's own scroll area, so the phone frame stays put. */
async function scrollMainToCard(page: Page, name: string) {
  const main = page.getByRole("main");
  const top = await main.getByRole("region", { name, exact: true }).evaluate((node) => {
    const scroller = node.closest("main");
    if (!scroller) return 0;
    return node.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 12;
  });
  await main.evaluate((node, y) => node.scrollTo(0, y), top);
}

const cardNav = (page: Page) => page.getByRole("navigation", { name: "Cards" });

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("questions for the next visit: three cards, each with two papers and one question", async ({ page }) => {
      await open(page, "/home/disagree");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1, name: "Questions for the next visit" })).toBeVisible();
      // The heading is the only line above the cards. Nothing under it repeats them.
      await expect(main.locator("header")).toHaveText("Questions for the next visit");
      await expect(main.getByText(`${claraView.coverage.papersRead} records read.`)).toBeVisible();
      await expect(main.getByText("The patient may keep some records private.")).toBeVisible();

      expect(disagreements).toHaveLength(3);
      const cards = main.locator("section:has([data-question])");
      await expect(cards).toHaveCount(3);
      expect(disagreements.map((item) => item.medicine).sort()).toEqual(Object.keys(QUESTIONS).sort());

      for (const item of disagreements) {
        const name = item.medicine as keyof typeof QUESTIONS;
        const card = main.getByRole("region", { name: item.medicine, exact: true });
        await expect(card.getByRole("heading", { level: 2, name: item.medicine })).toBeVisible();
        // One short row per paper: what it says, which paper, and a tap to the whole paper.
        const sides = card.locator("[data-side]");
        await expect(sides).toHaveCount(2);
        // The short names, shown whole.
        await expect(sides.nth(0)).toContainText("Hospital discharge · 24 Nov 2026");
        await expect(sides.nth(1)).toContainText("Family doctor's list · 12 Nov 2026");
        for (const side of await sides.all()) {
          expect(await side.evaluate((node) => [...node.querySelectorAll("span")].every((span) => span.scrollWidth <= span.clientWidth + 1))).toBe(true);
        }
        await expect(card.locator("[data-says]")).toHaveText([...SAYS[name]]);
        // Exactly one question, short on the card. The full one is what Copy gives.
        await expect(card.locator("[data-question]")).toHaveCount(1);
        await expect(card.locator("[data-question]")).toHaveText(SHORT[name]);
        expect(item.question).toBe(QUESTIONS[name]);
        await expect(card.getByRole("button", { name: /^Copy/ })).toHaveCount(1);
        await expect(card.getByRole("button", { name: /^Share/ })).toHaveCount(1);
      }

      // Side by side on a laptop, stacked on a phone.
      const boxes = await cards.first().locator("[data-side]").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
      if (size.viewport.width >= 900) expect(Math.abs((boxes[0] ?? 0) - (boxes[1] ?? 0))).toBeLessThan(2);
      else expect(boxes[1] ?? 0).toBeGreaterThan((boxes[0] ?? 0) + 30);

      // No severity, no ranking, no advice, and no colour that reads as a result.
      const text = await main.innerText();
      expect(text).not.toMatch(SEVERITY);
      expect(text).not.toContain("\u2014");
      await expect(main.locator("ol")).toHaveCount(0);

      // "See the whole record" opens the paper at the differing line, and back returns.
      const apixaban = main.getByRole("region", { name: "Apixaban", exact: true });
      await apixaban.locator(`[data-side="${discharge.id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#/home/source/${discharge.id}/ds-apixaban$`));
      await expect(main.locator('[data-cited="true"]')).toContainText("Apixaban 5 mg, twice daily.");
      await main.getByRole("button", { name: "Back" }).click();
      await expect(page).toHaveURL(/#\/home\/disagree$/);

      // Good and bad response.
      await main.getByRole("button", { name: "Good response" }).click();
      await expect(main.getByRole("button", { name: "Good response" })).toHaveAttribute("aria-pressed", "true");
      await expect(main.getByText("Thanks. Nothing in the space changed.")).toBeVisible();
    });

    test("copy puts the question on the clipboard and says Copied", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await open(page, "/home/disagree");
      const main = page.getByRole("main");
      const card = main.getByRole("region", { name: "Apixaban", exact: true });
      const button = card.getByRole("button", { name: "Copy the question about apixaban" });
      // By keyboard, like any other control.
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(card.getByRole("button", { name: /^Copied/ })).toBeVisible();
      await expect(card.getByRole("status")).toHaveText("Copied");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(QUESTIONS.Apixaban);
      // It settles back, ready to copy again.
      await expect(card.getByRole("button", { name: "Copy the question about apixaban" })).toBeVisible({ timeout: 5000 });
    });

    test("copy still works where the clipboard is not offered", async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
      });
      await open(page, "/home/disagree");
      const card = page.getByRole("main").getByRole("region", { name: "Aspirin", exact: true });
      await card.getByRole("button", { name: /^Copy/ }).click();
      await expect(card.getByRole("status")).toHaveText(/^(Copied|Could not copy)$/);
    });

    for (const reader of READERS) {
      test(`up to speed: the ${reader} reaches the recap`, async ({ page }) => {
        await open(page, "/home/up-to-speed");
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 1, name: "Who are you bringing up to date?" })).toBeVisible();
        await expect(main.getByRole("link")).toHaveCount(4);
        await expect(main.getByText("Shown on your phone. Nothing is sent.")).toBeVisible();
        await main.getByRole("link", { name: READER_LINKS[reader] }).click();

        const cards = cardsFor(reader);
        for (const [index, card] of cards.entries()) {
          await expect(main.getByRole("heading", { level: 1, name: card.title })).toBeVisible();
          await expect(cardNav(page)).toContainText(`${index + 1} of ${cards.length + 1}`);
          for (const item of card.items) {
            if (item.heading) await expect(main.getByText(item.heading, { exact: true })).toBeVisible();
            for (const line of item.lines) await expect(main.getByText(line.text, { exact: false }).first()).toBeVisible();
          }
          // Chips and the coverage line stay. What the family said has no chip, by design.
          const chips = main.getByRole("button", { name: /^Sources? for / });
          if (card.id === "family") await expect(chips).toHaveCount(0);
          else expect(await chips.count()).toBeGreaterThan(0);
          await expect(main.getByText("The patient may keep some records private.")).toBeVisible();
          await expect(main.getByText("Shown on your phone. Nothing is sent.")).toBeVisible();
          expect(await main.innerText()).not.toMatch(SEVERITY);
          if (reader === "caregiver") expect(await main.innerText()).not.toMatch(/\btaken\b/i);
          // Alternate the two ways forward: the button and the arrow key.
          if (index % 2 === 0) await cardNav(page).getByRole("button", { name: "Next card" }).click();
          else await page.keyboard.press("ArrowRight");
        }

        await expect(main.getByRole("heading", { level: 1, name: "Tour recap" })).toBeVisible();
        await expect(main.getByRole("listitem")).toHaveCount(5);
        await expect(cardNav(page).getByRole("button", { name: "Next card" })).toBeDisabled();
        await expect(cardNav(page).getByRole("button", { name: "Previous card" })).toBeEnabled();

        // Back one card and forward again, then leave by the recap.
        await page.keyboard.press("ArrowLeft");
        await expect(main.getByRole("heading", { level: 1, name: cards[cards.length - 1]?.title ?? "" })).toBeVisible();
        await cardNav(page).getByRole("button", { name: "Next card" }).click();
        await main.getByRole("button", { name: "Explore the rest" }).click();
        await expect(page).toHaveURL(/#\/home$/);
      });
    }

    test("up to speed: a chip opens its paper and back returns to the same card", async ({ page }) => {
      await open(page, "/home/up-to-speed?reader=doctor&card=1");
      const main = page.getByRole("main");
      await main.getByRole("button", { name: /^Source for / }).first().click();
      await expect(page).toHaveURL(/#\/home\/source\//);
      await main.getByRole("button", { name: "Back" }).click();
      await expect(main.getByRole("heading", { level: 1, name: "Prescribed medicines and doses" })).toBeVisible();
      await main.getByRole("link", { name: "Change reader" }).click();
      await expect(main.getByRole("heading", { level: 1, name: "Who are you bringing up to date?" })).toBeVisible();
    });

    test("the guided tour runs from the intro through step 6 to the recap, with no dead end", async ({ page }) => {
      await open(page, "/intro", {});
      await page.getByRole("button", { name: "Take the 3-minute tour" }).click();
      const tour = page.getByRole("region", { name: "Guided tour" });
      const main = page.getByRole("main");

      // 1. Start a space
      await expect(tour).toContainText("Step 1 of 6");
      await page.getByRole("radio", { name: /For someone I help/ }).check({ force: true });
      await page.getByRole("button", { name: "Continue" }).click();

      // 2. Invite and accept
      await expect(tour).toContainText("Step 2 of 6");
      await page.getByRole("button", { name: "Send the link to Stevie" }).click();
      await page.getByRole("button", { name: "Switch to Stevie's phone" }).click();
      await page.getByRole("button", { name: "Accept", exact: true }).click();
      // On the tour, going back to Clara's phone moves on to the summary.
      await page.getByRole("button", { name: "Switch back to Clara's phone" }).click();

      // 3. The summary
      await expect(tour).toContainText("Step 3 of 6");
      await expect(main.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeVisible();
      await tour.getByRole("button", { name: "Next" }).click();

      // 4. A source chip
      await expect(tour).toContainText("Step 4 of 6");
      await expect(main.locator("mark")).toContainText("Metoprolol succinate 25 mg, once daily.");
      await tour.getByRole("button", { name: "Next" }).click();

      // 5. Papers that disagree
      await expect(tour).toContainText("Step 5 of 6");
      await expect(page).toHaveURL(/#\/home\/disagree$/);
      await expect(main.locator("[data-question]")).toHaveCount(3);
      if (size.viewport.width >= 900) {
        const panel = page.getByRole("complementary", { name: "For reviewers" });
        await expect(panel.getByRole("heading", { name: "Questions for the next visit" })).toBeVisible();
        for (const decision of ["AI reads, rules compare", "No severity, no advice", "Compares the records"]) await expect(panel).toContainText(decision);
      }
      await tour.getByRole("button", { name: "Next" }).click();

      // 6. Get someone up to date
      await expect(tour).toContainText("Step 6 of 6");
      await expect(page).toHaveURL(/#\/home\/up-to-speed$/);
      if (size.viewport.width >= 900) {
        const panel = page.getByRole("complementary", { name: "For reviewers" });
        for (const decision of ["The page behind every fact", "Shown on your phone", "Nothing is sent"]) await expect(panel).toContainText(decision);
      }
      await main.getByRole("link", { name: READER_LINKS.caregiver }).click();
      const cards = cardsFor("caregiver");
      // The first card is enough for the tour. The other cards stay reachable, one at a time.
      await expect(main.getByRole("heading", { level: 1, name: cards[0]?.title ?? "" })).toBeVisible();
      await cardNav(page).getByRole("button", { name: "Next card" }).click();
      await expect(main.getByRole("heading", { level: 1, name: cards[1]?.title ?? "" })).toBeVisible();
      await expect(tour).toContainText("Tap Finish tour");
      await tour.getByRole("button", { name: "Finish tour" }).click();

      // The recap ends the tour.
      await expect(main.getByRole("heading", { level: 1, name: "Tour recap" })).toBeVisible();
      await expect(tour).toContainText("Step 6 of 6");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/tour-recap-${size.name}.png` });
      await main.getByRole("button", { name: "Explore the rest" }).click();
      await expect(page).toHaveURL(/#\/home$/);
      await expect(tour).toHaveCount(0);
      await expect(main.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeVisible();

      // And the story can start again from the recap.
      await page.goto(`./#/home/up-to-speed?reader=family&card=${cardsFor("family").length + 1}`);
      await main.getByRole("button", { name: "Restart story" }).click();
      await expect(page).toHaveURL(/#\/intro$/);
      await expect(page.getByRole("button", { name: "Take the 3-minute tour" })).toBeVisible();
    });

    test("the tour's own Back and Finish work on the last two steps", async ({ page }) => {
      await open(page, "/home/up-to-speed", { accepted: true, tourStep: 6 });
      const tour = page.getByRole("region", { name: "Guided tour" });
      await tour.getByRole("button", { name: "Back" }).click();
      await expect(tour).toContainText("Step 5 of 6");
      await expect(page).toHaveURL(/#\/home\/disagree$/);
      await tour.getByRole("button", { name: "Next" }).click();
      // Finish tour shows the recap first, so the tour never just vanishes. A second tap ends it on the summary.
      await tour.getByRole("button", { name: "Finish tour" }).click();
      await expect(page.getByRole("main").getByRole("heading", { level: 1, name: "Tour recap" })).toBeVisible();
      await expect(tour).toContainText("Step 6 of 6");
      await tour.getByRole("button", { name: "Finish tour" }).click();
      await expect(tour).toHaveCount(0);
      await expect(page).toHaveURL(/#\/home$/);
    });

    test("axe finds no serious or critical issues on the two new routes", async ({ page }) => {
      await open(page, "/home/disagree");
      await expectNoBlockingAxeIssues(page, `/home/disagree at ${size.name}`);
      await page.goto("./#/home/up-to-speed");
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/home/up-to-speed (chooser) at ${size.name}`);
      for (const reader of READERS) {
        const total = cardsFor(reader).length + 1;
        for (let card = 1; card <= total; card += 1) {
          await page.goto(`./#/home/up-to-speed?reader=${reader}&card=${card}`);
          await settle(page);
          await expectNoBlockingAxeIssues(page, `/home/up-to-speed ${reader} card ${card} at ${size.name}`);
        }
      }
    });

    test("screenshots: disagree and up to speed", async ({ page }) => {
      await open(page, "/home/disagree");
      await page.screenshot({ path: `${SHOTS}/disagree-top-${size.name}.png` });
      await scrollMainToCard(page, "Apixaban");
      await page.screenshot({ path: `${SHOTS}/disagree-apixaban-${size.name}.png` });
      await scrollMainToCard(page, "Aspirin");
      await page.screenshot({ path: `${SHOTS}/disagree-aspirin-${size.name}.png` });

      await page.goto("./#/home/up-to-speed");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/up-to-speed-chooser-${size.name}.png` });
      await page.goto("./#/home/up-to-speed?reader=doctor&card=1");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/up-to-speed-doctor-${size.name}.png` });
      await page.goto("./#/home/up-to-speed?reader=doctor&card=5");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/up-to-speed-doctor-questions-${size.name}.png` });
      await page.goto("./#/home/up-to-speed?reader=caregiver&card=1");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/up-to-speed-caregiver-${size.name}.png` });
      await page.goto("./#/home/up-to-speed?reader=family&card=3");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/up-to-speed-family-${size.name}.png` });
      await page.goto(`./#/home/up-to-speed?reader=caregiver&card=${cardsFor("caregiver").length + 1}`);
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/up-to-speed-recap-${size.name}.png` });
    });
  });
}
