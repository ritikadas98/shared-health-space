import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PAPER_IDS, getPaper } from "../src/data/papers";
import { PEOPLE, SPACE_OWNER_ID } from "../src/data/people";
import { defaultSharing } from "../src/lib/visibility";

// The Records tab, the one record view, and adding a record (screens 5 to 7).
// The flow walks the handwritten prescription that is already in the space.
// Screenshots for review go to test-results/shots/task9.

const SHOTS = "test-results/shots/task9";
const STORY_KEY = "shared-health-space.story.v1";
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];
const ALARM = /!|\b(urgent\w*|warning\w*|danger\w*|risk\w*|problem\w*|errors?|disagree\w*)\b/i;
const DECISION_NUMBER = /\bD\d{1,2}\b/;

const rx = getPaper(PAPER_IDS.handwrittenPrescription);
const therapy = getPaper(PAPER_IDS.therapyNote);
const RX_ROUTE = `/records/${rx.id}`;
const NEW_ROUTES = ["/records", "/records/add", "/records/read", "/records/explained", RX_ROUTE];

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

/** Every axe finding is printed. Any finding at all fails, whatever its impact. */
async function expectNoAxeIssues(page: Page, where: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const found = results.violations.map((v) => `${v.impact}: ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  console.log(`axe ${where}: ${results.violations.length} violations ${JSON.stringify(found)}`);
  expect(found).toEqual([]);
}

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("add a record: photo, the flagged line, confirm both names, the explanation, and the record view", async ({ page }) => {
      // Nothing is uploaded and nothing is fetched from anywhere but the app itself.
      const origin = new URL(test.info().project.use.baseURL ?? "http://localhost").origin;
      const elsewhere: string[] = [];
      page.on("request", (request) => {
        if (!request.url().startsWith(origin) && !request.url().startsWith("data:")) elsewhere.push(request.url());
      });

      await open(page, "/records");
      const main = page.getByRole("main");
      const tab = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Records" });
      const rows = main.getByRole("list", { name: "Records" }).getByRole("link");
      await expect(rows).toHaveCount(6);
      await expect(main.getByText("6 records read. The patient may keep some records private.")).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/records-${size.name}.png` });

      // Screen 5: four ways in.
      await main.getByRole("button", { name: "Add a record" }).click();
      await expect(page).toHaveURL(/#\/records\/add$/);
      await expect(tab).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("list", { name: "Ways to add a record" }).getByRole("listitem")).toHaveCount(4);
      await expect(main.getByRole("link", { name: /^Connected records/ })).toContainText("Only Stevie connects them.");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/add-${size.name}.png` });

      // File has no walk-through of its own. It says so and offers the photo example.
      await main.getByRole("button", { name: /^File/ }).click();
      const note = page.getByRole("dialog", { name: "This prototype walks one example" });
      await expect(note).toBeVisible();
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/add-file-note-${size.name}.png` });
      await page.keyboard.press("Escape");
      await expect(note).toHaveCount(0);
      await expect(main.getByRole("button", { name: /^File/ })).toBeFocused();

      // Screen 6: what I read, under the photo.
      await main.getByRole("link", { name: /^Photo/ }).click();
      await expect(page).toHaveURL(/#\/records\/read$/);
      await expect(tab).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("heading", { level: 1, name: "What I read" })).toBeVisible();
      const image = main.getByRole("img", { name: "Image of the handwritten prescription" });
      await expect(image).toBeVisible();
      // The pad is drawn in the handwriting font, from a local file.
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.fonts.check("20px Caveat"))).toBe(true);
      expect(await image.locator(".font-hand").first().evaluate((node) => getComputedStyle(node).fontFamily)).toContain("Caveat");
      expect(await main.getByRole("heading", { level: 1 }).evaluate((node) => getComputedStyle(node).fontFamily)).not.toContain("Caveat");

      const lines = main.getByRole("list", { name: "Lines read from the photo" }).getByRole("listitem");
      await expect(lines).toHaveCount(3);
      const flagged = lines.nth(2);
      await expect(flagged).toContainText("Line 3 could not be read. Nothing was guessed.");
      await expect(flagged).toContainText("Ask the clinic what it says, or check the label on the bottle.");
      await expect(flagged.getByRole("button")).toHaveCount(0);
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/read-${size.name}.png` });

      for (const name of ["apixaban", "metoprolol succinate"]) {
        const confirm = main.getByRole("button", { name: `Confirm the name ${name}` });
        expect((await confirm.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
        await confirm.click();
        await expect(main.getByRole("button", { name: `Confirmed the name ${name}` })).toHaveAttribute("aria-pressed", "true");
      }
      await expect(main.getByText("2 of 2 names confirmed")).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/read-confirmed-${size.name}.png` });
      // Confirmed names are kept for the session.
      await page.reload();
      await expect(main.getByText("2 of 2 names confirmed")).toBeVisible();

      // Screen 7: the record in plain words.
      await main.getByRole("button", { name: "Continue" }).click();
      await expect(page).toHaveURL(/#\/records\/explained$/);
      await expect(main.getByRole("heading", { level: 1, name: "What this record says" })).toBeVisible();
      await expect(main.getByRole("region", { name: "In plain words" }).getByRole("listitem")).toHaveText([
        "Apixaban, a blood thinner5 mg, twice a day",
        "Metoprolol succinate25 mg, once a day",
        "Line 3 could not be read. Nothing was guessed.",
      ]);
      const changed = main.getByRole("region", { name: "Since the last record" });
      await expect(changed.getByRole("listitem")).toHaveText([
        "ApixabanSame as the hospital: 5 mg, twice a day. Not on the family doctor's list.",
        "Metoprolol succinateSame as the hospital: 25 mg, once a day. The family doctor's list says 50 mg, once a day.",
      ]);
      await expect(changed).toContainText("Compared with the discharge summary, 24 Nov 2026.");
      await expect(main.getByRole("region", { name: "Already a question for the next visit" }).getByRole("link")).toHaveText([
        "Which dose should Stevie take now: 25 mg or 50 mg?",
        "Does the family doctor know about apixaban?",
      ]);
      await main.getByRole("button", { name: "Good response" }).click();
      await expect(main.getByRole("button", { name: "Good response" })).toHaveAttribute("aria-pressed", "true");
      await expect(main.getByText("Thanks. Nothing in the space changed.")).toBeVisible();
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/explained-${size.name}.png` });

      // Done ends on the record view.
      await main.getByRole("button", { name: "Done" }).click();
      await expect(page).toHaveURL(new RegExp(`#/records/${rx.id}$`));
      await expect(tab).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("heading", { level: 1, name: rx.title })).toBeVisible();
      await expect(main.getByRole("img", { name: "Image of the handwritten prescription" })).toBeVisible();
      await expect(main.getByText("Name confirmed")).toHaveCount(2);
      await expect(main.getByRole("region", { name: "Details" })).toContainText("Shared with you. Stevie chooses who sees it.");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/record-${size.name}.png` });

      // No record was added, and no count or question changed.
      await main.getByRole("link", { name: "Records" }).click();
      await expect(rows).toHaveCount(6);
      await expect(main.getByText("6 records read. The patient may keep some records private.")).toBeVisible();
      await page.goto("./#/home/disagree");
      await expect(main.locator("[data-question]")).toHaveCount(3);
      expect(elsewhere).toEqual([]);
    });

    test("a source chip opens the same record view, with the cited line highlighted", async ({ page }) => {
      await open(page, "/home");
      const main = page.getByRole("main");
      await main.getByRole("button", { name: /^Prescribed medicines/ }).click();
      await main.getByRole("button", { name: "Sources for apixaban 5 mg twice daily: 3 records" }).click();
      await page.getByRole("dialog", { name: /^3 records say this/ }).locator(`[data-paper="${rx.id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#/home/source/${rx.id}/rx-line-1$`));
      await expect(main.getByRole("heading", { level: 1, name: "Where this came from" })).toBeVisible();

      // Folded to the cited line: no drawing, no other line.
      const record = main.getByRole("article", { name: rx.title });
      await expect(record.locator("mark")).toHaveCount(1);
      await expect(record.locator("mark")).toContainText("Apixaban 5 mg, twice daily");
      await expect(record.getByRole("img")).toHaveCount(0);
      await expect(record.getByText("Metoprolol succ. 25 mg, once daily")).toHaveCount(0);

      // Whole: the same view as the Records tab, the line still highlighted and in view.
      await main.getByRole("button", { name: "See the whole record" }).click();
      await expect(record.getByRole("img", { name: "Image of the handwritten prescription" })).toBeVisible();
      await expect(record.getByRole("region", { name: "What I read" }).getByRole("listitem")).toHaveCount(3);
      await expect(record.getByRole("region", { name: "Details" })).toBeVisible();
      await expect(record.locator("mark")).toHaveCount(1);
      await expect(record.locator('[data-cited="true"]')).toContainText("Apixaban 5 mg, twice daily");
      await expect(record.locator("mark")).toBeInViewport();
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/source-whole-${size.name}.png` });

      await main.getByRole("button", { name: "Back" }).click();
      await expect(page).toHaveURL(/#\/home$/);
    });

    test("a hidden record never shows in Clara's list, and cannot be opened by its address", async ({ page }) => {
      // Stevie shares mental health with Clara, so the therapy note is in Clara's list.
      const base = defaultSharing(PEOPLE, SPACE_OWNER_ID);
      const shared = { ...base, byPerson: { ...base.byPerson, clara: { ...base.byPerson.clara, "mental-health": true } } };
      await open(page, "/records", { accepted: true, sharing: shared });
      const main = page.getByRole("main");
      const rows = main.getByRole("list", { name: "Records" }).getByRole("link");
      await expect(rows).toHaveCount(7);
      await expect(main.getByText(therapy.title)).toBeVisible();

      // Then she hides that one record. It is gone from the list, and the counts no longer hold it.
      await page.evaluate(
        ([key, value]) => window.sessionStorage.setItem(key, value),
        [STORY_KEY, JSON.stringify({ accepted: true, sharing: { ...shared, hiddenPaperIds: [therapy.id] } })] as const,
      );
      await page.reload();
      await settle(page);
      await expect(rows).toHaveCount(6);
      const text = ((await main.evaluate((node) => node.textContent)) ?? "").toLowerCase();
      for (const trace of [therapy.title, therapy.source, "therapy", "counseling"]) expect(text).not.toContain(trace.toLowerCase());
      await expect(main.getByText("6 records read.")).toBeVisible();

      await page.goto(`./#/records/${therapy.id}`);
      await expect(main.getByText("This record is not shared with you")).toBeVisible();
      await expect(main.getByRole("article")).toHaveCount(0);
      expect(await main.innerText()).not.toContain(therapy.title);

      // Stevie still sees it, and is told who else can.
      await page.evaluate(
        ([key, value]) => window.sessionStorage.setItem(key, value),
        [STORY_KEY, JSON.stringify({ accepted: true, viewerId: "stevie", sharing: { ...shared, hiddenPaperIds: [therapy.id] } })] as const,
      );
      await page.reload();
      await settle(page);
      await expect(main.getByRole("heading", { level: 1, name: therapy.title })).toBeVisible();
      await expect(main.getByRole("region", { name: "Details" })).toContainText("Hidden. Its medicines stay in the medicine list.");
      await page.screenshot({ path: `${SHOTS}/record-printed-stevie-${size.name}.png` });
    });

    test("calm copy, no decision number, and nothing for axe on the new screens", async ({ page }) => {
      for (const route of NEW_ROUTES) {
        await open(page, route);
        const text = await page.getByRole("main").innerText();
        expect(text, route).not.toMatch(ALARM);
        expect(text, route).not.toContain("\u2014");
        expect(await page.locator("body").innerText(), route).not.toMatch(DECISION_NUMBER);
        await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Records" })).toHaveAttribute("aria-current", "page");
        await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveCount(1);
        await expectNoAxeIssues(page, `${route} at ${size.name}`);
      }
      await page.goto(`./#/records/${PAPER_IDS.dischargeSummary}`);
      await settle(page);
      await expectNoAxeIssues(page, `a printed record at ${size.name}`);
      await page.screenshot({ path: `${SHOTS}/record-printed-${size.name}.png` });

      await page.goto("./#/records/add");
      await settle(page);
      await page.getByRole("main").getByRole("button", { name: /^Forwarded PDF/ }).click();
      await settle(page);
      await expectNoAxeIssues(page, `/records/add with the note open at ${size.name}`);
    });
  });
}

test.describe("explain panel on a laptop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("names each new screen and the decisions behind it, by name", async ({ page }) => {
    const panel = page.getByRole("complementary", { name: "For reviewers" });
    for (const [route, title, tags] of [
      ["/records", "Records", ["Easy to add a record", "The patient chooses", "Privacy wins"]],
      [RX_ROUTE, "A record", ["The page behind every fact", "A person confirms names", "The patient chooses"]],
      ["/records/add", "Add a record", ["Easy to add a record"]],
      ["/records/read", "What I read", ["A person confirms names", "Says what it read"]],
      ["/records/explained", "Record explained", ["Good and bad response", "No severity, no advice"]],
    ] as const) {
      await open(page, route);
      await expect(panel.getByRole("heading", { name: title, exact: true })).toBeVisible();
      await expect(panel.getByRole("list", { name: "Decisions behind this screen" }).getByRole("button")).toHaveText(tags.map((tag) => `Why: ${tag}`));
      await expect(page).toHaveTitle(`${title} · Shared health space`);
    }
  });
});
