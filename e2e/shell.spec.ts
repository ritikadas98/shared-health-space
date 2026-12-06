import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// The shell: five tabs, the concept label, keyboard reach, an axe check, and
// screenshots at phone and laptop sizes for review.

const SHOTS = "test-results/shots/task3";
const LABEL = "Concept prototype. Not an OpenAI product";
const TABS = ["Home", "Chats", "Records", "Accounts", "People"];
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];

async function open(page: Page, hash: string) {
  await page.goto(`./#${hash}`);
  // Let the short entry fade finish, so screenshots and axe see the settled page.
  await page.waitForTimeout(400);
}

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("home shows five tabs and the concept label", async ({ page }) => {
      await open(page, "/home");
      const nav = page.getByRole("navigation", { name: "Main" });
      for (const tab of TABS) {
        await expect(nav.getByRole("link", { name: new RegExp(`^${tab}`) })).toBeVisible();
      }
      await expect(nav.getByRole("link")).toHaveCount(5);
      await expect(page.getByText(LABEL)).toBeVisible();
      await expect(page.getByRole("button", { name: /Stevie's health/ })).toBeVisible();

      const panel = page.getByRole("complementary", { name: "For reviewers" });
      if (size.viewport.width >= 900) await expect(panel).toBeVisible();
      else await expect(panel).toBeHidden();

      await page.screenshot({ path: `${SHOTS}/home-${size.name}.png` });
    });

    test("preview shows every shared part and the concept label", async ({ page }) => {
      await open(page, "/preview");
      await expect(page.getByRole("heading", { level: 1, name: "Components" })).toBeVisible();
      await expect(page.getByText(LABEL)).toBeVisible();
      await expect(page.getByRole("button", { name: /^Source for / }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: /^Sources for / })).toBeVisible();
      await expect(page.getByRole("button", { name: "Good response" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Bad response" })).toBeVisible();
      await expect(page.getByText("Could not be read", { exact: true })).toBeVisible();
      await expect(page.getByText("The patient may keep some records private.")).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/preview-${size.name}.png`, fullPage: true });
    });

    test("tabs are reachable and usable by keyboard", async ({ page }) => {
      await open(page, "/home");
      const reached = new Set<string>();
      for (let presses = 0; presses < 40 && reached.size < TABS.length; presses += 1) {
        await page.keyboard.press("Tab");
        const name = await page.evaluate(() => {
          const el = document.activeElement;
          return el?.closest('nav[aria-label="Main"]') ? (el.textContent ?? "") : "";
        });
        const tab = TABS.find((label) => name.includes(label));
        if (tab) reached.add(tab);
      }
      expect([...reached].sort()).toEqual([...TABS].sort());

      // Focus ends on People, the last tab. Enter opens it.
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#\/people$/);
      await expect(page.getByRole("heading", { level: 1, name: "People" })).toBeVisible();
      await expect(page.getByRole("link", { name: /^People/ })).toHaveAttribute("aria-current", "page");
    });

    test("menu opens by keyboard, holds focus and closes with Escape", async ({ page }) => {
      await open(page, "/home");
      const menuButton = page.getByRole("button", { name: "Menu", exact: true });
      await menuButton.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Menu" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Close menu" })).toBeFocused();
      await expect(dialog.getByRole("radio", { name: /Stevie/ })).toBeAttached();
      await expect(dialog.getByRole("button", { name: "Restart story" })).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/menu-${size.name}.png` });
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(menuButton).toBeFocused();
    });

    test("guided tour shows step x of 6 and moves with Next and Back", async ({ page }) => {
      await open(page, "/intro");
      await expect(page.getByText(LABEL)).toBeVisible();
      await page.getByRole("button", { name: "Take the 3-minute tour" }).click();
      const tour = page.getByRole("region", { name: "Guided tour" });
      await expect(tour).toContainText("Step 1 of 6");
      await expect(page).toHaveURL(/#\/start$/);
      await tour.getByRole("button", { name: "Next" }).click();
      await expect(tour).toContainText("Step 2 of 6");
      await expect(page).toHaveURL(/#\/people\/invite$/);
      await tour.getByRole("button", { name: "Next" }).click();
      await expect(tour).toContainText("Step 3 of 6");
      await expect(page).toHaveURL(/#\/home$/);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${SHOTS}/home-tour-${size.name}.png` });
      await tour.getByRole("button", { name: "Back" }).click();
      await expect(tour).toContainText("Step 2 of 6");

      // The place survives a refresh, because the story is kept for the session.
      await page.reload();
      await expect(page.getByRole("region", { name: "Guided tour" })).toContainText("Step 2 of 6");
    });

    for (const route of ["/home", "/preview", "/intro"]) {
      test(`axe finds no serious or critical issues on ${route}`, async ({ page }) => {
        await open(page, route);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
          .analyze();
        const summary = results.violations.map((v) => `${v.impact}: ${v.id} (${v.nodes.length})`);
        console.log(`axe ${route} at ${size.name}: ${results.violations.length} violations ${JSON.stringify(summary)}`);
        const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  });
}

test.describe("viewer switch and explain panel on a laptop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("explain panel names the decision, can be turned off, and the viewer can change", async ({ page }) => {
    await open(page, "/records");
    const panel = page.getByRole("complementary", { name: "For reviewers" });
    await expect(panel.getByRole("heading", { name: "Records" })).toBeVisible();
    await expect(panel).toContainText("Easy to add a record");

    // Clara does not see the therapy note. Stevie does.
    const main = page.getByRole("main");
    await expect(main.getByText("Therapy note")).toHaveCount(0);
    await panel.getByText("Stevie", { exact: true }).click();
    await expect(main.getByText("Therapy note")).toBeVisible();
    await expect(page.getByText("My health")).toBeVisible();

    const explain = panel.getByRole("switch", { name: "Explain mode" });
    await expect(explain).toHaveAttribute("aria-checked", "true");
    await explain.click();
    // The panel cross-fades: the full panel's switch leaves as the strip's arrives.
    await expect(explain).toHaveCount(1);
    await expect(explain).toHaveAttribute("aria-checked", "false");
    await expect(panel.getByRole("heading", { name: "Records" })).toHaveCount(0);
    await expect(panel).not.toContainText("Easy to add a record");
    // The slim strip keeps the story controls and leaves the stage to the phone.
    await expect(panel.getByRole("radio")).toHaveCount(2);
    await expect(panel.getByRole("button", { name: "Start the tour" })).toBeVisible();
    expect((await panel.boundingBox())?.width ?? 999).toBeLessThan(260);

    await panel.getByRole("button", { name: "Restart story" }).click();
    await expect(page).toHaveURL(/#\/intro$/);
  });
});

test.describe("reduced motion", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

  test("screens appear with no movement", async ({ page }) => {
    await page.goto("./#/home");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Watch the screen wrapper on every frame while the tab changes.
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { __seen: string[] }).__seen = seen;
      const started = performance.now();
      const sample = () => {
        const el = document.querySelector("main > div");
        if (el) {
          const style = getComputedStyle(el);
          seen.push(`${style.opacity}|${style.transform}`);
        }
        if (performance.now() - started < 600) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await page.getByRole("link", { name: "Chats" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ask a follow-up" })).toBeVisible();
    await page.waitForTimeout(700);
    const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
    expect(seen.length).toBeGreaterThan(5);
    const moving = seen.filter((entry) => entry !== "1|none" && entry !== "1|matrix(1, 0, 0, 1, 0, 0)");
    expect(moving).toEqual([]);
  });
});
