import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { FAMILY_ITEMS } from "../src/data/family";
import { PAPERS, PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import { PAPER_SHORT_NAMES } from "../src/content/words";
import { buildGlance } from "../src/lib/glance";
import { HEADER_PASSAGE_ID, buildSummary, chipLines } from "../src/lib/summary";
import type { SharingChoices, SourceRef } from "../src/lib/types";
import { defaultSharing, getView } from "../src/lib/visibility";

// The summary and the source view. What each chip should open is worked out
// from the data, through the same rules the app uses.

const SHOTS = "test-results/shots/task5";
const STORY_KEY = "shared-health-space.story.v1";
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];

const sharing = defaultSharing(PEOPLE, SPACE_OWNER_ID);
const claraView = getView({ papers: PAPERS, sharing, viewerId: "clara", ownerId: SPACE_OWNER_ID, familyItems: FAMILY_ITEMS });
const claraSummary = buildSummary(claraView);
const therapy = getPaper(PAPER_IDS.therapyNote);
/** Every chip on the summary, in reading order: the one in "At a glance", then one per line. */
const claraChips = [buildGlance(claraView).changed?.cites ?? [], ...chipLines(claraSummary).map((line) => line.cites)].filter(
  (group) => group.length > 0,
);
const CHIP = /^Sources? for /;

function citedText(source: SourceRef): string {
  const paper = getPaper(source.paperId);
  if (source.passageId === HEADER_PASSAGE_ID) return paper.source;
  return paper.passages.find((passage) => passage.id === source.passageId)?.text ?? "";
}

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

/** The four section headers, in reading order. Only one section is open at a time. */
const SECTIONS = [/^Conditions/, /^Prescribed medicines/, /^Recent events/, /^Care team and places/] as const;
const MEDICINES = SECTIONS[1];

/** Opens one section, which folds the others. Leaves it alone when it is already open. */
async function openSection(page: Page, name: RegExp) {
  const header = page.getByRole("main").getByRole("button", { name });
  if ((await header.getAttribute("aria-expanded")) !== "true") await header.click();
  await expect(header).toHaveAttribute("aria-expanded", "true");
}

type ChipPlace = { section: RegExp | null; local: number };

/**
 * Where each chip sits, in reading order: the one in "At a glance" (no
 * section), then each section's chips. Opens the sections one at a time.
 * `local` is the chip's place among the chips on screen while its section is open.
 */
async function chipPlaces(page: Page): Promise<ChipPlace[]> {
  const main = page.getByRole("main");
  const glance = await main.getByRole("region", { name: "At a glance" }).getByRole("button", { name: CHIP }).count();
  const places: ChipPlace[] = Array.from({ length: glance }, (_, local) => ({ section: null, local }));
  for (const section of SECTIONS) {
    await openSection(page, section);
    const shown = await main.getByRole("button", { name: CHIP }).count();
    for (let local = glance; local < shown; local += 1) places.push({ section, local });
  }
  return places;
}

async function scrollMainTo(page: Page, top: number) {
  await page.getByRole("main").evaluate((main, y) => main.scrollTo(0, y), top);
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

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("as Clara, every chip opens its paper at the cited passage, and back returns", async ({ page }) => {
      await open(page, "/home");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeVisible();
      await expect(main.getByText(`Updated from ${claraView.papers.length} records.`, { exact: false })).toBeVisible();
      // Calm by design: at a glance first, and every section folded until tapped.
      const glance = main.getByRole("region", { name: "At a glance" });
      await expect(glance.getByRole("listitem")).toHaveCount(3);
      await expect(glance).toContainText("Back from hospital on 24 Nov. The hospital started a new blood thinner.");
      await expect(glance).toContainText("Clara and Sam are helping");
      for (const name of [/^Conditions/, /^Prescribed medicines/, /^Recent events/, /^Care team and places/]) {
        await expect(main.getByRole("button", { name })).toHaveAttribute("aria-expanded", "false");
      }

      // The entry to the questions: a count from the rules, and no colour or word of severity.
      expect(claraView.mismatches).toHaveLength(3);
      await expect(glance.getByText("3 questions for Stevie's next visit")).toBeVisible();
      await expect(glance.getByText("Two records say different things")).toBeVisible();
      await expect(main.getByRole("link", { name: "See the questions" })).toHaveAttribute("href", "#/home/disagree");

      // One section at a time: opening a second folds the first.
      await openSection(page, SECTIONS[0]);
      await openSection(page, MEDICINES);
      await expect(main.getByRole("button", { name: SECTIONS[0] })).toHaveAttribute("aria-expanded", "false");
      await expect(main.locator('h2 > button[aria-expanded="true"]')).toHaveCount(1);

      // Section by section, every line's chip is found while its section is open.
      const places = await chipPlaces(page);
      expect(places).toHaveLength(claraChips.length);
      const chips = main.getByRole("button", { name: CHIP });
      // Every cite of the summary sits behind one of the chips.
      const cites = claraChips.flatMap((group, index) => group.map((cite, place) => ({ cite, index, place, of: group.length })));
      expect(cites).toHaveLength(claraSummary.cites.length + 1);

      for (const { cite, index, place, of } of cites) {
        const at = places[index];
        if (!at) throw new Error(`No chip ${index}`);
        if (at.section) await openSection(page, at.section);
        const shown = await chips.count();
        const chip = chips.nth(at.local);
        await expect(chip).toContainText(of === 1 ? "1 record" : `${of} records`);
        await chip.scrollIntoViewIfNeeded();
        const before = await main.evaluate((el) => el.scrollTop);
        await chip.click();
        if (of > 1) {
          // Several papers behind the line: pick this one from the short list.
          const picker = page.getByRole("dialog");
          await expect(picker.getByRole("listitem")).toHaveCount(of);
          const option = picker.getByRole("listitem").nth(place).getByRole("button");
          await expect(option).toContainText(PAPER_SHORT_NAMES[cite.source.paperId] ?? cite.paperTitle);
          await option.click();
        }

        await expect(page).toHaveURL(new RegExp(`#/home/source/${cite.source.paperId}/${cite.source.passageId}$`));
        await expect(main.getByRole("heading", { level: 1, name: "Where this came from" })).toBeVisible();
        const paper = main.getByRole("article", { name: getPaper(cite.source.paperId).title });
        await expect(paper.locator("mark")).toHaveCount(1);
        await expect(paper.locator("mark")).toContainText(citedText(cite.source));
        await expect(paper.locator("mark")).toBeInViewport();

        await main.getByRole("button", { name: "Back" }).click();
        await expect(page).toHaveURL(/#\/home$/);
        await expect(main.getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeAttached();
        // The same place: the section still open, and the scroll where it was.
        await expect(chips).toHaveCount(shown);
        await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBe(before);
      }
    });

    test("as Clara, family items are tagged apart and the hidden therapy note leaves no trace", async ({ page }) => {
      await open(page, "/home");
      const main = page.getByRole("main");
      await openSection(page, MEDICINES);
      await expect(main.getByText("Stopped, says Clara")).toBeVisible();
      await expect(main.getByText("Not in a record", { exact: true })).toBeVisible();
      await expect(main.getByText("Taken from the drugstore, says Clara")).toBeVisible();
      await expect(main.getByText("The patient may keep some records private.")).toBeVisible();

      // Text that is in the page but folded away counts too.
      const text = (await main.evaluate((node) => node.textContent)) ?? "";
      for (const trace of [therapy.title, therapy.source]) expect(text).not.toContain(trace);
      const sertraline = main.getByRole("listitem").filter({ hasText: "Sertraline" });
      await expect(sertraline).toContainText("50 mg, once daily");
      await expect(sertraline.getByRole("button")).toHaveCount(0);

      // Typing the paper's address gives the same plain line, with no title.
      await page.goto(`./#/home/source/${PAPER_IDS.therapyNote}/th-sertraline`);
      await expect(main.getByText("This record is not shared with you")).toBeVisible();
      expect(await main.innerText()).not.toContain(therapy.title);
    });

    test("summary actions lead somewhere and back", async ({ page }) => {
      await open(page, "/home");
      const main = page.getByRole("main");
      for (const [label, url] of [
        ["See the questions", /#\/home\/disagree$/],
        ["Get someone up to date", /#\/home\/up-to-speed$/],
        ["What changed", /#\/home\/changes$/],
      ] as const) {
        await main.getByRole("link", { name: new RegExp(`^${label}`) }).click();
        await expect(page).toHaveURL(url);
        await main.getByRole("link", { name: "Back to the summary" }).click();
        await expect(page).toHaveURL(/#\/home$/);
      }
      await main.getByRole("link", { name: /^Ask about this/ }).click();
      await expect(page).toHaveURL(/#\/chats$/);
      await page.goBack();
      await main.getByRole("button", { name: "Good response" }).click();
      await expect(main.getByRole("button", { name: "Good response" })).toHaveAttribute("aria-pressed", "true");
    });

    test("the tour reaches the summary at step 3 and the metoprolol source at step 4", async ({ page }) => {
      await open(page, "/home", { accepted: true, tourStep: 3 });
      const tour = page.getByRole("region", { name: "Guided tour" });
      await expect(tour).toContainText("Step 3 of 6");
      await tour.getByRole("button", { name: "Next" }).click();
      await expect(tour).toContainText("Step 4 of 6");
      await expect(page).toHaveURL(new RegExp(`#/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol$`));
      await expect(page.getByRole("main").locator("mark")).toContainText(
        citedText({ paperId: PAPER_IDS.dischargeSummary, passageId: "ds-metoprolol" }),
      );
      await tour.getByRole("button", { name: "Back" }).click();
      await expect(page).toHaveURL(/#\/home$/);
    });

    test("the space switcher shows who is really in the space", async ({ page }) => {
      await open(page, "/home", { accepted: false });
      const switcher = page.getByRole("button", { name: /Stevie's health/ });
      await expect(switcher).toContainText("In this space: Clara");
      await expect(switcher).toContainText("Invite pending");
      await page.screenshot({ path: `${SHOTS}/switcher-pending-${size.name}.png` });
      await page.evaluate((key) => window.sessionStorage.setItem(key, JSON.stringify({ accepted: true })), STORY_KEY);
      await page.reload();
      await expect(switcher).toContainText("In this space: Stevie, Clara, Sam");
      await expect(switcher).not.toContainText("Invite pending");
    });

    test("axe finds no serious or critical issues on the summary and a source", async ({ page }) => {
      await open(page, "/home");
      for (const section of SECTIONS) {
        await openSection(page, section);
        await expectNoBlockingAxeIssues(page, `/home at ${size.name}, ${section.source.slice(1)} open`);
      }
      await page.goto(`./#/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol`);
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/home/source at ${size.name}`);
    });

    test("screenshots: home as Clara, home as Stevie, source view", async ({ page }) => {
      await open(page, "/home");
      await page.screenshot({ path: `${SHOTS}/home-clara-${size.name}.png` });
      await scrollMainTo(page, 520);
      await page.screenshot({ path: `${SHOTS}/home-clara-medicines-${size.name}.png` });
      await scrollMainTo(page, 5000);
      await page.screenshot({ path: `${SHOTS}/home-clara-end-${size.name}.png` });
      await openSection(page, MEDICINES);
      await scrollMainTo(page, 5000);
      await page.screenshot({ path: `${SHOTS}/home-clara-medicines-open-end-${size.name}.png` });

      await page.goto(`./#/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol`);
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/source-${size.name}.png` });
      await page.goto(`./#/home/source/${PAPER_IDS.heartDoctorNote}/${HEADER_PASSAGE_ID}`);
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/source-issuer-${size.name}.png` });
    });

    test("screenshots: home as Stevie, with a private note", async ({ page }) => {
      const hidden: SharingChoices = { ...sharing, hiddenPaperIds: [PAPER_IDS.familyDoctorList] };
      await open(page, "/home", { viewerId: "stevie", accepted: true, sharing: hidden });
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1, name: "Your summary" })).toBeVisible();
      await expect(main.getByRole("region", { name: "Only you can see this" })).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/home-stevie-private-note-${size.name}.png` });

      await page.evaluate(
        (key) => window.sessionStorage.setItem(key, JSON.stringify({ viewerId: "stevie", accepted: true })),
        STORY_KEY,
      );
      await page.reload();
      await settle(page);
      await expect(main.getByRole("region", { name: "Only you can see this" })).toHaveCount(0);
      await page.screenshot({ path: `${SHOTS}/home-stevie-${size.name}.png` });
      await scrollMainTo(page, 520);
      await page.screenshot({ path: `${SHOTS}/home-stevie-medicines-${size.name}.png` });
    });
  });
}
