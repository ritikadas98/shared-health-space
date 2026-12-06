import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PAPER_IDS, getPaper } from "../src/data/papers";

// Screens 4 and 14: who sees what, and the two views. Stevie hides her
// therapy note, and Clara's side is searched for any trace of it. Hiding a
// medicine asks a plain question first. Screenshots go to test-results/shots/task8.

const SHOTS = "test-results/shots/task8";
const STORY_KEY = "shared-health-space.story.v1";
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];
const ALARM = /!|\b(urgent\w*|warning\w*|danger\w*|risk\w*|problem\w*|errors?|disagree\w*)\b/i;
const COVERAGE = "6 records read. The patient may keep some records private.";
const AS_STEVIE = { accepted: true, invite: "opened", viewerId: "stevie" };

const therapy = getPaper(PAPER_IDS.therapyNote);
/** Anything that would give the therapy note away: its name, who issued it, and every line on it. */
const THERAPY_TRACES = [therapy.title, therapy.source, "therapy", "counseling", ...therapy.passages.map((passage) => passage.text)];

async function settle(page: Page) {
  // Let the short entry fade finish, so screenshots and axe see the settled page.
  await page.waitForTimeout(400);
}

/** Opens a route with the story already at a given point, as if saved in this session. */
async function open(page: Page, hash: string, story: Record<string, unknown> = AS_STEVIE) {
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
  const found = results.violations.map((v) => `${v.impact}: ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  console.log(`axe ${where}: ${results.violations.length} violations ${JSON.stringify(found)}`);
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

/** The switch on the screen itself, not the reviewer's copy of it. */
async function viewAs(page: Page, name: "Clara" | "Stevie") {
  // The radio itself is one pixel, so the label is what a person taps. It is scrolled clear of the top bar first.
  const radio = page.getByRole("main").getByRole("radio", { name: new RegExp(name) });
  await page.getByRole("main").locator("label").filter({ has: page.getByRole("radio", { name: new RegExp(name) }) }).click();
  await expect(radio).toBeChecked();
  await settle(page);
}

/** Clara's whole app is read, screen by screen, for any trace of the therapy note. */
async function expectNoTraceForClara(page: Page, extra: string[] = []) {
  const main = page.getByRole("main");
  for (const route of ["/home", "/home/disagree", "/records", "/people", "/people/two-views", "/home/up-to-speed?reader=caregiver"]) {
    await page.goto(`./#${route}`);
    await settle(page);
    if (route === "/home") {
      // One section opens at a time. The read below takes folded text too, so one open section is enough.
      const medicines = main.getByRole("button", { name: /^Prescribed medicines/ });
      if ((await medicines.getAttribute("aria-expanded")) !== "true") await medicines.click();
    }
    // Text that is in the page but folded away counts too.
    const text = ((await main.evaluate((node) => node.textContent)) ?? "").toLowerCase();
    for (const trace of [...THERAPY_TRACES, ...extra]) expect(text, `${route}: ${trace}`).not.toContain(trace.toLowerCase());
  }
  // Typing the paper's address does not open it either.
  await page.goto(`./#/home/source/${therapy.id}/th-sertraline`);
  await settle(page);
  await expect(main.getByText("This record is not shared with you")).toBeVisible();
  await expect(main.locator("mark")).toHaveCount(0);
}

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("Stevie hides her therapy note: Clara sees no sign of it, and sertraline stays in her list", async ({ page }) => {
      await open(page, "/people/two-views");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1, name: "Two views" })).toBeVisible();
      await expect(main.getByRole("radio", { name: /Stevie/ })).toBeChecked();

      // Stevie's side: she sees the note on her sertraline row, with one icon beside it. No card of things to hide.
      const own = main.getByRole("region", { name: "Medicine list" }).getByRole("listitem").filter({ hasText: "Sertraline" });
      await expect(own.getByRole("link")).toHaveText("Sertraline50 mg, once dailyTherapy note · Only you");
      await expect(main.getByRole("button", { name: /^4 other medicines/ })).toHaveAttribute("aria-expanded", "false");
      await page.mouse.move(2, 2);
      await page.screenshot({ path: `${SHOTS}/two-views-stevie-${size.name}.png` });
      await expect(main.getByText("Yours to hide")).toHaveCount(0);
      await expect(own.getByRole("button")).toHaveCount(1);
      await expect(own.getByRole("button", { name: "Hide sertraline from Clara and Sam" })).toHaveAttribute("title", "Hide");
      // Hiding a whole paper lives under "Who sees what". One quiet line, no sheet.
      await page.goto("./#/people/sharing");
      await settle(page);
      await main.getByRole("button", { name: /^Hide one record/ }).click();
      await main.getByRole("button", { name: "Hide Therapy note" }).click();
      await expect(main.getByText("Hidden. Its medicines stay in the medicine list.")).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.goto("./#/people/two-views");
      await settle(page);
      await expect(main.getByText("7 records read.")).toBeVisible();

      // Clara's side: the medicine is in her list, the paper is nowhere, and the coverage line is the standard one.
      await viewAs(page, "Clara");
      const list = main.getByRole("region", { name: "Medicine list" });
      const hers = list.getByRole("listitem").filter({ hasText: "Sertraline" });
      await expect(hers).toHaveText("Sertraline50 mg, once dailyRecord not shared with you");
      await expect(hers.getByRole("link")).toHaveCount(0);
      await expect(list.getByText("Only you")).toHaveCount(0);
      // Only that row is up front. The rest reads the same in both views and stays folded.
      await expect(list.getByRole("listitem")).toHaveCount(1);
      await expect(list.getByRole("button", { name: /^4 other medicines/ })).toContainText("Same in both views");
      await expect(main.getByText(COVERAGE)).toBeVisible();
      await expect(main.getByRole("button", { name: /^(Hide|Show) / })).toHaveCount(0);
      await expect(main.getByRole("region", { name: "Only you can see this" })).toHaveCount(0);
      await page.mouse.move(2, 2);
      await page.screenshot({ path: `${SHOTS}/two-views-clara-${size.name}.png` });

      await expectNoTraceForClara(page);

      // On her summary too: sertraline is listed, with no source chip to point at the paper.
      await page.goto("./#/home");
      await settle(page);
      // The section was opened a moment ago and stays open for the session.
      await expect(main.getByRole("button", { name: /^Prescribed medicines/ })).toHaveAttribute("aria-expanded", "true");
      const row = main.getByRole("listitem").filter({ has: page.getByText("Sertraline", { exact: true }) }).last();
      await expect(row).toContainText("50 mg, once daily");
      await expect(row.getByRole("button")).toHaveCount(0);
      await expect(main.getByText(COVERAGE)).toBeVisible();

      // Back as Stevie, the note is still hers to read and to show again.
      await page.goto("./#/people/two-views");
      await viewAs(page, "Stevie");
      await expect(main.getByRole("link", { name: /^Sertraline/ })).toContainText("Therapy note");
      await page.goto("./#/people/sharing");
      await settle(page);
      await main.getByRole("button", { name: /^Hide one record/ }).click();
      await expect(main.getByRole("button", { name: "Show Therapy note again" })).toBeVisible();
    });

    test("hiding a medicine asks a plain question first", async ({ page }) => {
      await open(page, "/people/two-views");
      const main = page.getByRole("main");
      const hide = main.getByRole("button", { name: "Hide sertraline from Clara and Sam" });
      // The icon sits beside the row, not in it, so the row's own tap still opens the paper.
      const own = main.getByRole("region", { name: "Medicine list" }).getByRole("listitem").filter({ hasText: "Sertraline" });
      await expect(own.getByRole("link").getByRole("button")).toHaveCount(0);
      await hide.focus();
      await page.keyboard.press("Enter");

      const sheet = page.getByRole("dialog", { name: "Hide sertraline from others?" });
      await expect(sheet).toBeVisible();
      await expect(sheet).toContainText("Clara and Sam will no longer see it. A doctor using the summary may not know about it.");
      expect(await sheet.innerText()).not.toMatch(ALARM);
      // Focus starts on the choice that changes nothing, and stays inside.
      await expect(sheet.getByRole("button", { name: "Keep it shared" })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(sheet.getByRole("button", { name: "Hide it" })).toBeFocused();
      // Neutral: the sheet uses ink and the warm greys only. No hue.
      const colours = await sheet.evaluate((node) =>
        [node, ...node.querySelectorAll("*")].flatMap((element) => {
          const style = getComputedStyle(element);
          return [style.color, style.backgroundColor, style.borderTopColor];
        }),
      );
      for (const colour of colours) {
        const [r = 0, g = 0, b = 0] = (colour.match(/[\d.]+/g) ?? []).map(Number);
        expect(Math.max(r, g, b) - Math.min(r, g, b), colour).toBeLessThanOrEqual(20);
      }
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/hide-medicine-sheet-${size.name}.png` });

      // Escape changes nothing and returns focus.
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(hide).toBeFocused();
      await viewAs(page, "Clara");
      await expect(main.getByRole("region", { name: "Medicine list" }).getByText("Sertraline")).toBeVisible();

      // Now she hides it, knowingly. It leaves Clara's list and every other screen of hers.
      await viewAs(page, "Stevie");
      await hide.click();
      await sheet.getByRole("button", { name: "Hide it" }).click();
      await expect(sheet).toBeHidden();
      await expect(own.getByRole("link")).toHaveText("Sertraline50 mg, once dailyHidden from Clara and Sam");
      const show = own.getByRole("button", { name: "Show sertraline to Clara and Sam" });
      await expect(show).toHaveAttribute("title", "Show");
      await expect(show).toBeFocused();
      await page.mouse.move(2, 2);
      await page.screenshot({ path: `${SHOTS}/two-views-stevie-hidden-${size.name}.png` });
      await expectNoBlockingAxeIssues(page, `/people/two-views, Stevie, sertraline hidden, at ${size.name}`);
      await viewAs(page, "Clara");
      // Nothing differs for her now, so the list is one fold of what she has.
      await main.getByRole("region", { name: "Medicine list" }).getByRole("button", { name: /^4 medicines/ }).click();
      await expect(main.getByRole("region", { name: "Medicine list" }).getByRole("link", { name: /^Apixaban/ })).toBeVisible();
      await expectNoTraceForClara(page, ["sertraline", "hidden from"]);

      // The eye shows it again, with no question, and it is back in Clara's list.
      await page.goto("./#/people/two-views");
      await viewAs(page, "Stevie");
      await show.click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(own.getByRole("link")).toHaveText("Sertraline50 mg, once dailyTherapy note · Only you");
      await viewAs(page, "Clara");
      await expect(main.getByRole("region", { name: "Medicine list" }).getByText("Sertraline")).toBeVisible();
    });

    test("who sees what: one row per person, the presets one tap away, and a private note for Stevie only", async ({ page }) => {
      await open(page, "/people/sharing");
      const main = page.getByRole("main");
      const clara = main.getByRole("button", { name: /^Clara/ });
      await expect(clara.locator("[data-choice]")).toHaveText("Everything except private notes");
      await expect(main.getByRole("button", { name: /^Sam/ }).locator("[data-choice]")).toHaveText("Everything except private notes");
      await expect(main.getByRole("radio")).toHaveCount(0);
      await expect(main.getByRole("switch")).toHaveCount(0);
      if (size.name === "390") await page.screenshot({ path: `${SHOTS}/sharing-rows-390.png` });

      // By keyboard: the row opens a sheet, and the two presets are one radio group.
      await clara.focus();
      await page.keyboard.press("Enter");
      const sheet = page.getByRole("dialog", { name: "What Clara sees" });
      await expect(sheet.getByRole("radio", { name: /^Share everything except private notes \(suggested\)/ })).toBeFocused();
      await expect(sheet.getByRole("radio", { name: /^Share everything/ })).toBeChecked();
      await expect(sheet.getByRole("switch")).toHaveCount(0);
      await page.keyboard.press("ArrowDown");
      await expect(sheet.getByRole("radio", { name: "Choose myself" })).toBeChecked();
      await expect(sheet.getByRole("switch")).toHaveCount(6);
      await expect(sheet.getByRole("switch", { name: "Medicines" })).toBeChecked();
      await expect(sheet.getByRole("switch", { name: "Mental health" })).not.toBeChecked();
      await expect(sheet.getByRole("switch", { name: "Sexual health" })).not.toBeChecked();
      await expect(sheet.getByRole("button", { name: "Remove Clara" })).toBeVisible();
      await settle(page);
      await page.mouse.move(2, 2);
      if (size.name === "390") await page.screenshot({ path: `${SHOTS}/sharing-sheet-390.png` });

      // Focus stays in the sheet, both ways round.
      await page.keyboard.press("Shift+Tab");
      await expect(sheet.getByRole("button", { name: "Remove Clara" })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(sheet.getByRole("radio", { name: /^Share everything/ })).toBeFocused();

      // Her own choice shows on the row. Escape closes and returns focus.
      await sheet.getByRole("radio", { name: "Choose myself" }).check({ force: true });
      await sheet.getByRole("switch", { name: "Lab results" }).click();
      await expect(clara.locator("[data-choice]")).toHaveText("Chosen by Stevie: 3 of 6 types");
      await sheet.getByRole("switch", { name: "Lab results" }).click();
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(clara).toBeFocused();
      await expect(clara.locator("[data-choice]")).toHaveText("Everything except private notes");

      // Hiding a medicine that is in a question gives Stevie, and only Stevie, a private note.
      await main.getByRole("button", { name: /^Hide one medicine/ }).click();
      await main.getByRole("button", { name: "Hide metoprolol" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Hide it" }).click();
      const note = main.getByRole("region", { name: "Only you can see this" });
      await expect(note).toContainText("1 question involves something you hid.");
      await expect(note).toContainText("not shown to Clara and Sam");

      await page.goto("./#/people/two-views");
      await viewAs(page, "Clara");
      await expect(main.getByRole("region", { name: "Only you can see this" })).toHaveCount(0);
      await expect(main.getByRole("region", { name: "Medicine list" })).not.toContainText("Metoprolol");
      await page.goto("./#/people/sharing");
      await settle(page);
      await expect(main.getByText("Stevie chooses who sees what")).toBeVisible();
      await expect(main.getByRole("region", { name: "People in this space" })).toHaveCount(0);

      // Remove a person from their sheet, after a confirm.
      await main.getByRole("button", { name: "View as Stevie" }).click();
      await main.getByRole("button", { name: /^Sam/ }).click();
      await page.getByRole("dialog", { name: "What Sam sees" }).getByRole("button", { name: "Remove Sam" }).click();
      const confirm = page.getByRole("dialog", { name: "Remove Sam?" });
      await expect(confirm.getByRole("button", { name: "Keep Sam" })).toBeFocused();
      await confirm.getByRole("button", { name: "Remove Sam" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(main.getByRole("button", { name: /^Sam/ })).toHaveCount(0);
      await expect(clara).toBeVisible();
    });

    test("both screens are reachable from the People tab and the menu, and are not part of the tour", async ({ page }) => {
      await open(page, "/home");
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /^People/ }).click();
      const main = page.getByRole("main");
      await main.getByRole("link", { name: /^Who sees what/ }).click();
      await expect(page).toHaveURL(/#\/people\/sharing$/);
      await main.getByRole("link", { name: "People" }).click();
      await main.getByRole("link", { name: /^Two views/ }).click();
      await expect(page).toHaveURL(/#\/people\/two-views$/);
      await expect(page.getByRole("region", { name: "Guided tour" })).toHaveCount(0);

      if (size.viewport.width < 900) {
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Who sees what" }).click();
        await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
      } else {
        const panel = page.getByRole("complementary", { name: "For reviewers" });
        await expect(panel.getByRole("heading", { name: "Two views" })).toBeVisible();
        for (const tag of ["The patient chooses", "Privacy wins"]) await expect(panel.getByRole("button", { name: `Why: ${tag}` })).toBeVisible();
        await panel.getByRole("link", { name: "Who sees what" }).click();
        await expect(panel.getByRole("heading", { name: "Who sees what" })).toBeVisible();
        for (const tag of ["The patient chooses", "Privacy wins"]) await expect(panel.getByRole("button", { name: `Why: ${tag}` })).toBeVisible();
      }
      await expect(page).toHaveURL(/#\/people\/sharing$/);
    });

    test("calm copy and axe on the new screens", async ({ page }) => {
      await open(page, "/people");
      const main = page.getByRole("main");
      await expectNoBlockingAxeIssues(page, `/people, Stevie, at ${size.name}`);

      await page.goto("./#/people/sharing");
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/sharing, presets, at ${size.name}`);
      await main.getByRole("button", { name: /^Clara/ }).click();
      const choices = page.getByRole("dialog", { name: "What Clara sees" });
      await choices.getByRole("radio", { name: "Choose myself" }).check({ force: true });
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/sharing, choices sheet, at ${size.name}`);
      let sheetText = await choices.innerText();
      await choices.getByRole("button", { name: "Remove Clara" }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/sharing, remove sheet, at ${size.name}`);
      sheetText += await page.getByRole("dialog").innerText();
      expect(sheetText).not.toMatch(ALARM);
      expect(sheetText).not.toContain("\u2014");
      await page.keyboard.press("Escape");
      for (const fold of [/^Hide one record/, /^Hide one medicine/]) await main.getByRole("button", { name: fold }).click();
      await main.getByRole("button", { name: "Hide Therapy note" }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/sharing, everything open, at ${size.name}`);
      let text = await main.innerText();
      expect(text).not.toMatch(ALARM);
      expect(text).not.toContain("\u2014");

      await main.getByRole("button", { name: "Hide sertraline" }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/sharing, hide medicine sheet, at ${size.name}`);
      await page.keyboard.press("Escape");

      await page.goto("./#/people/two-views");
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/two-views, Stevie, at ${size.name}`);
      text = await main.innerText();
      await viewAs(page, "Clara");
      await main.getByRole("button", { name: /^4 other medicines/ }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/two-views, Clara, at ${size.name}`);
      text += await main.innerText();
      expect(text).not.toMatch(ALARM);
      expect(text).not.toContain("\u2014");

      await page.goto("./#/people/sharing");
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/sharing, Clara, at ${size.name}`);
    });
  });
}

test("before Stevie accepts, there is nothing to choose, and the way on is the invite", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/people/sharing", {});
  const main = page.getByRole("main");
  await expect(main.getByText("Stevie has not accepted yet")).toBeVisible();
  await expect(main.getByRole("region", { name: "People in this space" })).toHaveCount(0);
  await page.goto("./#/people/two-views");
  await expect(main.getByText("Stevie has not accepted yet")).toBeVisible();
  await main.getByRole("link", { name: "Invite and accept" }).click();
  await expect(page).toHaveURL(/#\/people\/invite$/);
});

test("explore freely starts with Stevie accepted, so the People screens are open", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/intro", {});
  await page.getByRole("button", { name: "Explore on your own" }).click();
  await expect(page).toHaveURL(/#\/home$/);
  await page.goto("./#/people/two-views");
  const main = page.getByRole("main");
  await expect(main.getByText("Stevie has not accepted yet")).toHaveCount(0);
  await expect(main.getByRole("region", { name: "Medicine list" })).toContainText("Record not shared with you");
});
