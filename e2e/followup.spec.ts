import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PAPER_IDS } from "../src/data/papers";

// What changed, ask a follow-up, and "What was wrong?" (screens 12 and 13).
// Screenshots for review go to test-results/shots/task10.

const SHOTS = "test-results/shots/task10";
const STORY_KEY = "shared-health-space.story.v1";
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];
const ALARM = /!|\b(urgent\w*|warning\w*|danger\w*|risk\w*|problem\w*|errors?|disagree\w*)\b/i;
const DECISION_NUMBER = /\bD\d{1,2}\b/;
/** A word that picks a dose, or reads a number. */
const PICKS = /\b(right|correct|current|take|should|use|follow|trust)\b/i;
const THANKS = "Thanks. Nothing in the space changed.";
const DOSE_QUESTION = "So which dose is right?";

async function settle(page: Page) {
  await page.waitForTimeout(400);
}

async function open(page: Page, hash: string) {
  await page.addInitScript(
    ([key, value]) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    [STORY_KEY, JSON.stringify({ accepted: true })] as const,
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

    test("what changed shows the lab and the discharge, and each opens its record", async ({ page }) => {
      await open(page, "/home");
      const main = page.getByRole("main");
      await main.getByRole("link", { name: /^What changed/ }).click();
      await expect(main.getByRole("heading", { level: 1, name: "What changed" })).toBeVisible();
      await expect(main.getByRole("heading", { level: 2, name: "Lab report: kidney function, 2 Dec 2026" })).toBeVisible();
      await expect(main.getByRole("heading", { level: 2, name: "Hospital discharge summary, 24 Nov 2026" })).toBeVisible();
      await expect(main.getByText("eGFR 44, was 53 in June", { exact: true })).toBeVisible();
      await expect(main.getByText("Creatinine 1.3, was 1.1 in June", { exact: true })).toBeVisible();
      await expect(main.getByText("Back from hospital on 24 Nov", { exact: true })).toBeVisible();
      await settle(page);
      const text = await main.innerText();
      expect(text).not.toMatch(ALARM);
      expect(text).not.toMatch(/\b(worse|better|low|high|drop\w*|fell|normal|abnormal|good|bad)\b/i);
      await expectNoAxeIssues(page, `/home/changes at ${size.name}`);
      await page.screenshot({ path: `${SHOTS}/changes-${size.name}.png` });

      await main.getByRole("button", { name: /eGFR 44, was 53 in June/ }).click();
      await expect(page).toHaveURL(new RegExp(`#/home/source/${PAPER_IDS.labReport}/lab-egfr$`));
      await expect(main.locator("mark")).toContainText("eGFR: 44");
      await page.goBack();
      await main.getByRole("button", { name: /Back from hospital on 24 Nov/ }).click();
      await expect(page).toHaveURL(new RegExp(`#/home/source/${PAPER_IDS.dischargeSummary}/ds-admission$`));
      await expect(main.locator("mark")).toContainText("Discharged 24 Nov 2026");
    });

    test("ask which dose is right: both records are quoted and no dose is chosen", async ({ page }) => {
      await open(page, "/chats");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1, name: "Ask a follow-up" })).toBeVisible();
      await expect(main.getByRole("textbox")).toHaveCount(0);
      const presets = main.getByRole("list", { name: "Questions to pick" }).getByRole("button");
      expect(await presets.count()).toBeGreaterThanOrEqual(3);
      expect(await presets.count()).toBeLessThanOrEqual(4);
      for (const preset of await presets.all()) {
        const box = await preset.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
      await expectNoAxeIssues(page, `/chats at ${size.name}`);

      await main.getByRole("button", { name: DOSE_QUESTION }).click();
      await expect(main.getByRole("heading", { level: 2, name: DOSE_QUESTION })).toBeVisible();
      const reply = main.locator("[data-reply]");
      await expect(reply).toContainText("The hospital discharge says metoprolol succinate 25 mg, once daily.");
      await expect(reply).toContainText("The family doctor's list says metoprolol succinate 50 mg, once daily.");
      await expect(reply).toContainText("doctor or pharmacist");
      // No sentence picks a dose: any sentence that names only one dose has no word that chooses it.
      // Read the reply's own words, line by line, without the source chips and the icon buttons.
      const lines = await reply.evaluate((el) =>
        [...el.querySelectorAll("p, li")].map((node) => {
          const copy = node.cloneNode(true) as HTMLElement;
          copy.querySelectorAll("button").forEach((button) => button.remove());
          return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
        }),
      );
      const text = lines.join(" ");
      expect(text).toContain("25 mg");
      expect(text).toContain("50 mg");
      const sentences = lines.flatMap((line) => line.split(/(?<=[.?])\s+/));
      expect(sentences.length).toBeGreaterThanOrEqual(5);
      for (const sentence of sentences) {
        const doses = new Set(sentence.match(/\b\d+ mg\b/g) ?? []);
        if (doses.size === 1) expect(sentence, sentence).not.toMatch(PICKS);
      }
      expect(text).not.toMatch(ALARM);
      await expect(reply.getByRole("button", { name: "Copy the question about metoprolol succinate" })).toBeVisible();
      await expect(reply.getByRole("button", { name: "Share the question about metoprolol succinate" })).toBeVisible();
      await settle(page);
      await expectNoAxeIssues(page, `/chats with a reply at ${size.name}`);
      await page.screenshot({ path: `${SHOTS}/ask-dose-${size.name}.png` });

      // A source in the reply opens the record at the cited line.
      await reply.getByRole("button", { name: /^Source for metoprolol in the hospital discharge/ }).click();
      await expect(page).toHaveURL(new RegExp(`#/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol$`));
    });

    test("rate a reply bad, pick a reason, and see the thank-you", async ({ page }) => {
      const origin = new URL(test.info().project.use.baseURL ?? "http://localhost").origin;
      const elsewhere: string[] = [];
      page.on("request", (request) => {
        if (!request.url().startsWith(origin) && !request.url().startsWith("data:")) elsewhere.push(request.url());
      });
      await open(page, "/chats");
      const main = page.getByRole("main");
      await main.getByRole("button", { name: DOSE_QUESTION }).click();
      const bad = main.getByRole("button", { name: "Bad response" });
      await bad.focus();
      await page.keyboard.press("Enter");
      const sheet = page.getByRole("dialog", { name: "What was wrong?" });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole("radio")).toHaveCount(4);
      for (const reason of ["Doesn't match the record", "Something's missing", "Hard to understand", "Sounded like medical advice"]) {
        await expect(sheet.getByRole("radio", { name: reason })).toBeAttached();
      }
      await expect(sheet.getByRole("textbox", { name: "Anything to add? (optional)" })).toBeVisible();
      await settle(page);
      await expectNoAxeIssues(page, `What was wrong at ${size.name}`);
      await page.screenshot({ path: `${SHOTS}/what-was-wrong-${size.name}.png` });

      // Escape closes it, nothing is recorded, and focus is back on the button.
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
      await expect(bad).toBeFocused();
      await expect(bad).toHaveAttribute("aria-pressed", "false");
      await expect(main.getByText(THANKS)).toHaveCount(0);

      // By keyboard: focus stays inside the sheet all the way round.
      await page.keyboard.press("Enter");
      await expect(sheet).toBeVisible();
      for (let i = 0; i < 8; i += 1) {
        await page.keyboard.press("Tab");
        expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      }
      await sheet.getByText("Sounded like medical advice").click();
      await sheet.getByRole("textbox").fill("It read as a suggestion.");
      await sheet.getByRole("button", { name: "Send" }).click();
      await expect(sheet).toHaveCount(0);
      await expect(main.getByText(THANKS)).toBeVisible();
      await expect(bad).toHaveAttribute("aria-pressed", "true");
      await page.screenshot({ path: `${SHOTS}/thank-you-${size.name}.png` });
      expect(elsewhere).toEqual([]);
    });

    test("the same sheet opens from the summary's bad response", async ({ page }) => {
      await open(page, "/home");
      const main = page.getByRole("main");
      await main.getByRole("button", { name: "Bad response" }).click();
      const sheet = page.getByRole("dialog", { name: "What was wrong?" });
      await sheet.getByText("Something's missing").click();
      await sheet.getByRole("button", { name: "Send" }).click();
      await expect(main.getByText(THANKS)).toBeVisible();
    });

    test("no decision number on the two new screens, and the right tab is marked", async ({ page }) => {
      for (const [route, tab] of [
        ["/home/changes", "Home"],
        ["/chats", "Chats"],
      ] as const) {
        await open(page, route);
        expect(await page.locator("body").innerText(), route).not.toMatch(DECISION_NUMBER);
        expect(await page.getByRole("main").innerText(), route).not.toContain("\u2014");
        await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: tab })).toHaveAttribute("aria-current", "page");
        await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveCount(1);
      }
    });
  });
}

test.describe("explain panel on a laptop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("names the two new screens and the decisions behind them, by name", async ({ page }) => {
    const panel = page.getByRole("complementary", { name: "For reviewers" });
    for (const [route, title, tags] of [
      ["/home/changes", "What changed", ["The page behind every fact", "No severity, no advice"]],
      ["/chats", "Ask a follow-up", ["A consistency check", "No severity, no advice", "Good and bad response"]],
    ] as const) {
      await open(page, route);
      await expect(panel.getByRole("heading", { name: title, exact: true })).toBeVisible();
      await expect(panel.getByRole("list", { name: "Decisions behind this screen" }).getByRole("button")).toHaveText(tags.map((tag) => `Why: ${tag}`));
    }
  });
});
