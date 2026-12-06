import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PAPER_IDS } from "../src/data/papers";
import { ROUTES, SIZES, VIEWERS, expectNoBlockingAxeIssues, go, open, settle } from "./helpers";

// The accessibility pass. Every route and every sheet, on a phone and on a
// laptop, as Clara and as Stevie: axe finds nothing serious or critical, and
// every control can be reached by the Tab key with a focus ring that shows.

type KeyboardReport = { missed: string[]; unseen: string[]; escaped: string[]; stops: number };

/**
 * Walks the page with the Tab key. Reports any visible control the walk never
 * lands on, and any stop with no focus ring. Radios in one group share a stop.
 */
async function walkByKeyboard(page: Page): Promise<KeyboardReport> {
  const unseen: string[] = [];
  const escaped: string[] = [];
  let stops = 0;
  let offPage = 0;
  await page.evaluate(() => {
    // In a sheet the walk starts where focus already is, so it shows whether focus stays inside.
    if (!document.querySelector('[role="dialog"][aria-modal="true"]')) (document.activeElement as HTMLElement | null)?.blur();
    document.querySelectorAll("[data-kb]").forEach((node) => node.removeAttribute("data-kb"));
  });
  for (let press = 0; press < 200; press += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return { kind: "off" as const };
      if (el.hasAttribute("data-kb")) return { kind: "again" as const };
      el.setAttribute("data-kb", "1");
      const dialogs = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')];
      const top = dialogs[dialogs.length - 1];
      const outside = top !== undefined && !top.contains(el);
      const ring = (node: Element | null) => {
        if (!node) return false;
        const style = getComputedStyle(node);
        return style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 1;
      };
      // A hidden radio or switch input shows its ring on the drawn control beside it.
      const shown = ring(el) || ring(el.nextElementSibling) || ring(el.closest("label"));
      const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
      return { kind: "stop" as const, shown, outside, name: `${el.tagName.toLowerCase()} "${name}"` };
    });
    if (stop.kind === "again") break;
    if (stop.kind === "off") {
      offPage += 1;
      if (offPage > 2) break;
      continue;
    }
    stops += 1;
    if (!stop.shown) unseen.push(stop.name);
    if (stop.outside) escaped.push(stop.name);
  }
  const missed = await page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')];
    const scope = dialogs[dialogs.length - 1] ?? document;
    const controls = [
      ...scope.querySelectorAll<HTMLElement>(
        'a[href], button, input:not([type="hidden"]), textarea, select, summary, [role="button"], [role="link"], [role="switch"], [tabindex]:not([tabindex="-1"])',
      ),
    ];
    const reachedGroups = new Set(
      controls.filter((el) => el.hasAttribute("data-kb") && el instanceof HTMLInputElement && el.type === "radio").map((el) => (el as HTMLInputElement).name),
    );
    return controls
      .filter((el) => {
        if (el.hasAttribute("data-kb")) return false;
        if ((el as HTMLButtonElement).disabled) return false;
        if (el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
        if (el.getClientRects().length === 0 || getComputedStyle(el).visibility === "hidden") return false;
        if (el instanceof HTMLInputElement && el.type === "radio" && reachedGroups.has(el.name)) return false;
        return true;
      })
      .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60)}"`);
  });
  return { missed, unseen, escaped, stops };
}

async function expectKeyboardReach(page: Page, where: string) {
  const report = await walkByKeyboard(page);
  expect(report.stops, `${where}: tab stops`).toBeGreaterThan(0);
  expect(report.missed, `${where}: controls the Tab key never reaches`).toEqual([]);
  expect(report.unseen, `${where}: stops with no focus ring`).toEqual([]);
  expect(report.escaped, `${where}: stops outside the open sheet`).toEqual([]);
}

async function check(page: Page, where: string) {
  await expectNoBlockingAxeIssues(page, where);
  await expectKeyboardReach(page, where);
}

for (const size of SIZES) {
  for (const viewer of VIEWERS) {
    test.describe(`as ${viewer.name} at ${size.name} px`, () => {
      test.use({ viewport: size.viewport });
      const tag = `${viewer.name} at ${size.name}`;

      test("every route passes axe and works by keyboard", async ({ page }) => {
        test.setTimeout(180_000);
        await open(page, "/intro", viewer.story);
        for (const route of ROUTES) {
          await go(page, route);
          await check(page, `${route}, ${tag}`);
        }
        if (viewer.name === "Stevie") {
          await go(page, `/records/${PAPER_IDS.therapyNote}`);
          await check(page, `the therapy note, ${tag}`);
        }
      });

      test("the summary with each section open in turn", async ({ page }) => {
        await open(page, "/home", viewer.story);
        const folds = page.getByRole("main").locator("button[aria-expanded]");
        const count = await folds.count();
        expect(count).toBeGreaterThanOrEqual(3);
        for (let index = 0; index < count; index += 1) {
          const fold = folds.nth(index);
          if ((await fold.getAttribute("aria-expanded")) !== "true") await fold.click();
          await expect(fold).toHaveAttribute("aria-expanded", "true");
          await settle(page);
          await check(page, `/home with section ${index + 1} open, ${tag}`);
          await fold.click();
        }
      });

      test("a follow-up with a reply open, and the sheet that asks what was wrong", async ({ page }) => {
        await open(page, "/chats", viewer.story);
        const main = page.getByRole("main");
        await main.getByRole("list", { name: "Questions to pick" }).getByRole("button").first().click();
        await expect(main.locator("[data-reply]")).toBeVisible();
        await settle(page);
        await check(page, `/chats with a reply, ${tag}`);
        await main.getByRole("button", { name: "Bad response" }).first().click();
        await expect(page.getByRole("dialog", { name: "What was wrong?" })).toBeVisible();
        await settle(page);
        await check(page, `What was wrong, ${tag}`);
      });

      test("the list of records behind a fact", async ({ page }) => {
        await open(page, "/home", viewer.story);
        const main = page.getByRole("main");
        await main.getByRole("button", { name: /^Prescribed medicines/ }).click();
        const chip = main.getByRole("button", { name: /^Sources for .*: \d records$/ }).first();
        await chip.scrollIntoViewIfNeeded();
        await chip.focus();
        await page.keyboard.press("Enter");
        await expect(page.getByRole("dialog", { name: /records say this/ })).toBeVisible();
        await settle(page);
        await check(page, `the source picker, ${tag}`);
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(chip).toBeFocused();
      });

      test("the menu, with the reason behind the screen", async ({ page }) => {
        await open(page, "/home", viewer.story);
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        const menu = page.getByRole("dialog", { name: "Menu" });
        await expect(menu).toBeVisible();
        if (size.viewport.width < 900) await expect(menu.getByText("Why this screen")).toBeVisible();
        await settle(page);
        await check(page, `the menu on /home, ${tag}`);
        await page.keyboard.press("Escape");
        await expect(menu).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeFocused();
      });
    });
  }

  test.describe(`the patient's sheets at ${size.name} px`, () => {
    test.use({ viewport: size.viewport });
    const stevie = VIEWERS[1].story;

    test("who sees what: the choices for a person, removing them, and hiding a medicine", async ({ page }) => {
      await open(page, "/people/sharing", stevie);
      const main = page.getByRole("main");
      await main.getByRole("button", { name: /^Clara/ }).click();
      const choices = page.getByRole("dialog", { name: "What Clara sees" });
      await expect(choices).toBeVisible();
      await settle(page);
      await check(page, `What Clara sees at ${size.name}`);
      await choices.getByRole("radio", { name: "Choose myself" }).check({ force: true });
      await settle(page);
      await check(page, `What Clara sees, choosing, at ${size.name}`);
      await choices.getByRole("button", { name: "Remove Clara" }).click();
      await expect(page.getByRole("dialog", { name: "Remove Clara?" })).toBeVisible();
      await settle(page);
      await check(page, `Remove Clara at ${size.name}`);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      for (const fold of [/^Hide one record/, /^Hide one medicine/]) await main.getByRole("button", { name: fold }).click();
      await settle(page);
      await check(page, `/people/sharing with both lists open at ${size.name}`);
      await main.getByRole("button", { name: "Hide metoprolol" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await settle(page);
      await check(page, `Hide metoprolol at ${size.name}`);
    });

    test("two views: hiding a medicine asks first", async ({ page }) => {
      await open(page, "/people/two-views", stevie);
      const main = page.getByRole("main");
      await main.getByRole("button", { name: "Hide sertraline from Clara and Sam" }).click();
      await expect(page.getByRole("dialog", { name: "Hide sertraline from others?" })).toBeVisible();
      await settle(page);
      await check(page, `Hide sertraline at ${size.name}`);
      await page.getByRole("dialog").getByRole("button", { name: "Hide it" }).click();
      await settle(page);
      await check(page, `/people/two-views with sertraline hidden at ${size.name}`);
    });
  });
}
