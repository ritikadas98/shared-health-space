import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { TOUR_STEPS } from "../src/content/tour";
import { PAPER_IDS } from "../src/data/papers";

// Calm by design: the guided tour can be walked by tapping only what it
// points at, the chip's list of papers works by keyboard, and the leaner
// screens pass axe. Screenshots for review go to test-results/shots/calm.

const SHOTS = "test-results/shots/calm";
const STORY_KEY = "shared-health-space.story.v1";
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];
const ALARM = /!|\b(urgent\w*|warning\w*|danger\w*|risk\w*|problem\w*|errors?|disagree\w*)\b/i;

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

/** Puts the story at a given point on a page that is already open, then shows a route. */
async function reopen(page: Page, hash: string, story: Record<string, unknown>) {
  await page.evaluate(([key, value]) => window.sessionStorage.setItem(key, value), [STORY_KEY, JSON.stringify(story)] as const);
  await page.goto(`./#${hash}`);
  await page.reload();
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

async function openPicker(page: Page) {
  const main = page.getByRole("main");
  await main.getByRole("button", { name: /^Prescribed medicines/ }).click();
  const chip = main.getByRole("button", { name: "Sources for apixaban 5 mg twice daily: 3 records" });
  await chip.scrollIntoViewIfNeeded();
  await chip.focus();
  await page.keyboard.press("Enter");
  const picker = page.getByRole("dialog", { name: /^3 records say this/ });
  await expect(picker).toBeVisible();
  await settle(page);
  return { chip, picker };
}

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("a reload mid-tour lands on the intro with no stale tour bar", async ({ page }) => {
      await open(page, "/intro", {});
      await page.getByRole("button", { name: "Take the 3-minute tour" }).click();
      const tour = page.getByRole("region", { name: "Guided tour" });
      await expect(tour).toContainText("Step 1 of");
      // The artifact viewer drops the address on reload, so the app opens at the intro with the story still saved.
      await page.goto("./");
      await expect(page.getByRole("button", { name: "Take the 3-minute tour" })).toBeVisible();
      await expect(tour).toHaveCount(0);
      await expect(page.getByText(/^Try this:/)).toHaveCount(0);
      // And the tour starts cleanly again.
      await page.getByRole("button", { name: "Take the 3-minute tour" }).click();
      await expect(tour).toContainText("Step 1 of");
    });

    test("the guided tour completes by tapping only what it points at", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await open(page, "/intro", {});
      await expect(page.getByText(/^(Explain mode|The menu) gives the reason behind each screen\.$/).filter({ visible: true })).toBeVisible();
      await page.getByRole("button", { name: "Take the 3-minute tour" }).click();

      const tour = page.getByRole("region", { name: "Guided tour" });
      const target = page.locator("[data-tour-target]");
      // The bar appears once the tour has left the intro.
      await expect(tour).toBeVisible();
      const seen: number[] = [];
      const tapped: string[] = [];

      while (tapped.length < 30) {
        // The recap's own button ends the tour, and the bar goes with it.
        if ((await tour.count()) === 0) break;
        // Exactly one thing is pointed at, and it carries the number of the step the bar shows.
        // The bar hands over to the screen's own target a frame after the screen draws, so the read waits for that to settle.
        let step = 0;
        await expect(async () => {
          await expect(target).toHaveCount(1);
          step = Number(await target.getAttribute("data-tour-target", { timeout: 1000 }));
        }).toPass({ timeout: 5000 });
        await expect(tour).toContainText(`Step ${step} of ${TOUR_STEPS.length}`);
        // The bar names the thing it points at: the screen's own words for it, or the step's.
        const tourStep = TOUR_STEPS[step - 1];
        const onBar = (await target.getAttribute("data-tour-next")) !== null;
        const hint = onBar ? (tourStep?.nextHint ?? tourStep?.hint) : ((await target.getAttribute("data-tour-hint")) ?? tourStep?.hint);
        await expect(tour).toContainText(`Try this: ${hint}`);
        // Only one black button asks to be tapped: while the screen has the target, the bar's own button is quiet.
        if (!onBar) await expect(tour.locator("[data-tour-next]")).not.toHaveClass(/bg-ink/);
        if (seen[seen.length - 1] !== step) seen.push(step);
        // An icon button has no visible words, so it is named by its spoken label.
        const words = (await target.innerText()).replace(/\s+/g, " ").trim() || ((await target.getAttribute("aria-label")) ?? "");
        tapped.push(`${step}: ${words}`);
        await target.click();
        await page.waitForTimeout(150);
      }

      console.log(`tour at ${size.name}: ${tapped.length} taps ${JSON.stringify(tapped)}`);
      // Every step, in order, and then the tour is over with the reviewer on the summary.
      expect(seen).toEqual([1, 2, 3, 4, 5, 6]);
      await expect(tour).toHaveCount(0);
      await expect(target).toHaveCount(0);
      await expect(page).toHaveURL(/#\/home$/);
      await expect(page.getByRole("main").getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeVisible();
      // Short enough for three minutes: nothing is tapped twice, and no step asks for the same tap over and over.
      expect(tapped.length).toBeLessThanOrEqual(16);
      expect(new Set(tapped).size).toBe(tapped.length);
      expect(tapped.filter((tap) => tap.startsWith("2:"))).toEqual([
        "2: Send the link to Stevie",
        "2: Switch to Stevie's phone",
        "2: Accept",
        "2: Switch back to Clara's phone",
      ]);
      // Step 3 is a section, a source, and the paper to open. That paper is step 4's line.
      expect(tapped.filter((tap) => tap.startsWith("3:"))).toHaveLength(3);
      expect(tapped.filter((tap) => tap.startsWith("4:"))).toEqual(["4: Next"]);
      expect(tapped.filter((tap) => tap.startsWith("5:"))).toEqual(["5: Copy the question about metoprolol succinate", "5: Next"]);
      // Step 6 is one reader, one card, and the recap. No run of "Next card" taps.
      expect(tapped.filter((tap) => tap.startsWith("6:"))).toEqual([
        "6: A new caregiver (Sam, visiting) Each day, in plain words",
        "6: Finish tour",
        "6: Explore the rest",
      ]);
    });

    test("tapping the pointed-at source on step 3 lands on step 4's line", async ({ page }) => {
      await open(page, "/home", { accepted: true, tourStep: 3 });
      const tour = page.getByRole("region", { name: "Guided tour" });
      const target = page.locator("[data-tour-target]");
      await expect(target).toHaveCount(1);
      await expect(target).toHaveAccessibleName(/^Prescribed medicines/);
      await target.click();
      await expect(target).toHaveCount(1);
      await expect(target).toHaveAccessibleName("Sources for metoprolol succinate 25 mg once daily: 2 records");
      await target.click();
      // Two papers give this dose. The list opens, and the ring moves to the paper step 4 is about.
      await expect(target).toHaveCount(1);
      await expect(target).toContainText("Hospital discharge");
      await target.click();
      await expect(tour).toContainText("Step 4 of 6");
      await expect(page).toHaveURL(new RegExp(`#${TOUR_STEPS[3]?.route}$`));
      await expect(page).toHaveURL(new RegExp(`#/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol$`));
      // Nothing to tap on the paper itself, so the ring moves to Next.
      await expect(target).toHaveCount(1);
      await expect(target).toHaveText("Next");
    });

    test("the list of papers behind a line works by keyboard", async ({ page }) => {
      await open(page, "/home");
      const { chip, picker } = await openPicker(page);
      const options = picker.getByRole("listitem").getByRole("button");
      await expect(options).toHaveCount(3);
      await expect(options.nth(0)).toBeFocused();
      await expect(options.nth(0)).toContainText("Hospital discharge");
      await expect(options.nth(0)).toContainText("24 Nov 2026");

      // Focus stays inside: Tab goes round, and Shift+Tab goes back.
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(options.nth(2)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(picker.getByRole("button", { name: "Close" })).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(options.nth(2)).toBeFocused();

      // Escape closes it and focus returns to the chip.
      await page.keyboard.press("Escape");
      await expect(picker).toBeHidden();
      await expect(chip).toBeFocused();

      // Open again and pick the second paper by keyboard: its own line is highlighted.
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`#/home/source/${PAPER_IDS.heartDoctorNote}/hd-apixaban$`));
      await expect(page.getByRole("main").locator("mark")).toHaveCount(1);
      await page.getByRole("main").getByRole("button", { name: "Back" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });

    test("calm copy: no alarm word and no exclamation mark on the built screens", async ({ page }) => {
      for (const route of ["/intro", "/start", "/people/invite", "/home", "/home/disagree", "/home/up-to-speed"]) {
        await open(page, route);
        const text = await page.getByRole("main").innerText();
        expect(text, route).not.toMatch(ALARM);
        expect(text, route).not.toContain("\u2014");
      }
      // Card navigation no longer shares names with the tour bar.
      await reopen(page, "/home/up-to-speed?reader=caregiver&card=2", { accepted: true, tourStep: 6 });
      await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveCount(1);
      await expect(page.getByRole("button", { name: "Next", exact: true })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Cards" }).getByRole("button")).toHaveText(["Previous card", "Next card"]);
    });

    test("axe finds nothing on the calm screens, with the list of papers open too", async ({ page }) => {
      for (const route of ["/intro", "/home", "/home/disagree", "/home/up-to-speed"]) {
        await open(page, route);
        await expectNoAxeIssues(page, `${route} at ${size.name}`);
      }
      await reopen(page, "/home", { accepted: true, tourStep: 3 });
      await expectNoAxeIssues(page, `/home on tour step 3 at ${size.name}`);
      await reopen(page, "/home", { accepted: true });
      await openPicker(page);
      await expectNoAxeIssues(page, `/home with the chip picker open at ${size.name}`);
    });
  });
}

test.describe("reduced motion", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

  test("the tour's ring is a still outline", async ({ page }) => {
    await open(page, "/home", { accepted: true, tourStep: 3 });
    const target = page.locator("[data-tour-target]");
    await expect(target).toHaveCount(1);
    const style = await target.evaluate((node) => {
      const computed = getComputedStyle(node);
      return { animation: computed.animationName, outline: computed.outlineStyle, width: computed.outlineWidth };
    });
    expect(style).toEqual({ animation: "none", outline: "solid", width: "2px" });
  });
});

test.describe("with motion", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the tour's ring pulses slowly", async ({ page }) => {
    await open(page, "/home", { accepted: true, tourStep: 3 });
    const style = await page.locator("[data-tour-target]").evaluate((node) => {
      const computed = getComputedStyle(node);
      return { animation: computed.animationName, seconds: Number.parseFloat(computed.animationDuration) };
    });
    expect(style.animation).toBe("tour-pulse");
    expect(style.seconds).toBeGreaterThanOrEqual(2);
  });
});

test.describe("screenshots for review", () => {
  test.use({ deviceScaleFactor: 2 });

  test("phone, 390 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/intro", {});
    await page.screenshot({ path: `${SHOTS}/intro-390.png` });

    await reopen(page, "/home", { accepted: true });
    await page.screenshot({ path: `${SHOTS}/home-390.png` });

    await openPicker(page);
    await page.screenshot({ path: `${SHOTS}/chip-picker-390.png` });
    await page.keyboard.press("Escape");

    await page.goto("./#/home/disagree");
    await page.mouse.move(2, 2);
    await settle(page);
    await page.screenshot({ path: `${SHOTS}/disagree-390.png` });
  });

  test("laptop, 1440 px", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/home");
    const panel = page.getByRole("complementary", { name: "For reviewers" });
    await panel.getByRole("button", { name: "Why: Says what it read" }).click();
    await settle(page);
    await page.screenshot({ path: `${SHOTS}/home-1440-explain-on.png` });

    await panel.getByRole("switch", { name: "Explain mode" }).click();
    await settle(page);
    await page.screenshot({ path: `${SHOTS}/home-1440-explain-off.png` });
    await panel.getByRole("switch", { name: "Explain mode" }).click();

    // Tour step 3: the hint in the bar, and the ring on the one thing to tap.
    await reopen(page, "/home", { accepted: true, tourStep: 3 });
    const target = page.locator("[data-tour-target]");
    await expect(target).toHaveCount(1);
    // Hold the pulse part-way, so the ring shows in a still picture.
    await target.evaluate((node) => {
      for (const animation of node.getAnimations()) {
        animation.pause();
        animation.currentTime = 900;
      }
    });
    await settle(page);
    await page.screenshot({ path: `${SHOTS}/tour-step-3-1440.png` });
  });
});
