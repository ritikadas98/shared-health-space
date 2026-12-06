import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// Screens 1 to 3: intro, start a space, invite and accept. The story goes
// from the intro to an accepted space that Stevie owns, with no rewards.

const SHOTS = "test-results/shots/task4";
const LABEL = "Concept prototype. Not an OpenAI product";
const MESSAGE = "Clara invited you to Stevie's health space in ChatGPT. Tap to accept.";
const OWN_NOTES = "Until Stevie accepts, these are your own notes. Nothing is shared in her name.";
// Wording that would mean a reward for joining.
const REWARD = /reward|bonus|prize|gift|earn|points|credit|free month|discount|referral/i;
const SIZES = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "1440", viewport: { width: 1440, height: 900 } },
];

/** Lets the short entry fade finish, so screenshots and axe see the settled page. */
async function settle(page: Page) {
  await page.waitForTimeout(400);
}

async function open(page: Page, hash: string) {
  await page.goto(`./#${hash}`);
  await settle(page);
}

/** The text of the app itself, not the reviewer panel. */
async function appText(page: Page): Promise<string> {
  return page.getByRole("main").innerText();
}

async function statusStates(page: Page): Promise<(string | null)[]> {
  const items = page.getByRole("list", { name: "Invite status" }).getByRole("listitem");
  return items.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-state")));
}

async function expectNoBlockingAxeIssues(page: Page, where: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const summary = results.violations.map((v) => `${v.impact}: ${v.id} (${v.nodes.length})`);
  console.log(`axe ${where}: ${results.violations.length} violations ${JSON.stringify(summary)}`);
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("intro to an accepted space, with no rewards", async ({ page }) => {
      const seen: string[] = [];
      const laptop = size.viewport.width >= 900;
      const panel = page.getByRole("complementary", { name: "For reviewers" });

      // 1. Intro
      await open(page, "/intro");
      await expect(page.getByRole("heading", { level: 1, name: "Shared health space" })).toBeVisible();
      await expect(page.getByText("owned by the patient")).toBeVisible();
      await expect(page.getByText("with the page behind every fact")).toBeVisible();
      await expect(page.getByText(LABEL)).toBeVisible();
      await expect(page.getByRole("button", { name: "Explore on your own" })).toBeVisible();
      seen.push(await appText(page));
      await page.screenshot({ path: `${SHOTS}/intro-${size.name}.png` });

      // 2. The tour starts at "Start a space"
      await page.getByRole("button", { name: "Take the 3-minute tour" }).click();
      const tour = page.getByRole("region", { name: "Guided tour" });
      await expect(tour).toContainText("Step 1 of 6");
      await expect(page).toHaveURL(/#\/start$/);
      await expect(page.getByRole("heading", { level: 1, name: "Who is this space for?" })).toBeVisible();
      await expect(page.getByRole("radio", { name: /For myself/ })).toBeAttached();
      await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
      if (laptop) await expect(panel).toContainText("Either side can start");

      // Chosen by keyboard: the two choices are one radio group.
      await page.getByRole("radio", { name: /For myself/ }).focus();
      await page.keyboard.press("ArrowDown");
      await expect(page.getByRole("radio", { name: /For someone I help/ })).toBeChecked();
      await expect(page.getByLabel("Who do you help?")).toHaveValue("Stevie Marsh, my mother");
      await settle(page);
      seen.push(await appText(page));
      await page.screenshot({ path: `${SHOTS}/start-${size.name}.png` });
      await page.getByRole("button", { name: "Continue" }).click();

      // 3. Invite, as Clara
      await expect(tour).toContainText("Step 2 of 6");
      await expect(page).toHaveURL(/#\/people\/invite$/);
      await expect(page.getByRole("heading", { level: 1, name: "Invite Stevie" })).toBeVisible();
      await expect(page.getByText(MESSAGE)).toBeVisible();
      await expect(page.getByText(OWN_NOTES)).toBeVisible();
      if (laptop) {
        await expect(panel.getByRole("heading", { name: "Invite and accept" })).toBeVisible();
        await expect(panel).toContainText("Either side can start");
        await expect(panel).toContainText("One link, no rewards");
      }
      await page.getByRole("button", { name: "Send the link to Stevie" }).click();
      expect(await statusStates(page)).toEqual(["done", "waiting", "waiting"]);
      await expect(page.getByText("Links expire after 7 days.")).toBeVisible();
      await page.getByRole("button", { name: "Resend" }).click();
      await expect(page.getByRole("main").getByRole("status")).toContainText("Sent again to Stevie");
      await expect(page.getByText(OWN_NOTES)).toBeVisible();
      await settle(page);
      seen.push(await appText(page));
      await page.screenshot({ path: `${SHOTS}/invite-clara-${size.name}.png` });

      // 4. Stevie's phone: the link opens straight to the accept screen
      await page.getByRole("button", { name: "Switch to Stevie's phone" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Accept Clara's space for you" })).toBeVisible();
      await expect(page.getByText("If you accept, you own it.")).toBeVisible();
      await settle(page);
      seen.push(await appText(page));
      await page.screenshot({ path: `${SHOTS}/accept-stevie-${size.name}.png` });

      // Clara sees "opened" before Stevie accepts.
      if (laptop) {
        await panel.getByText("Clara", { exact: true }).click();
        expect(await statusStates(page)).toEqual(["done", "done", "waiting"]);
        await expect(page.getByRole("main").getByRole("status")).toContainText("Stevie opened the link");
        seen.push(await appText(page));
        await page.screenshot({ path: `${SHOTS}/invite-clara-opened-${size.name}.png` });
        await page.getByRole("button", { name: "Switch to Stevie's phone" }).click();
      }

      await page.getByRole("button", { name: "Accept", exact: true }).click();
      await expect(page.getByRole("heading", { level: 1, name: "This space is yours now" })).toBeVisible();
      await expect(page.getByText("can help, and you choose what she sees.", { exact: false })).toBeVisible();
      // She owns it: her switcher says "My health".
      await expect(page.getByRole("banner").getByText("My health")).toBeVisible();
      await settle(page);
      seen.push(await appText(page));
      await page.screenshot({ path: `${SHOTS}/accepted-stevie-${size.name}.png` });

      // 5. On the tour, going back to Clara's phone moves straight on to the summary, step 3
      await page.getByRole("button", { name: "Switch back to Clara's phone" }).click();
      await expect(page).toHaveURL(/#\/home$/);
      await expect(page.getByRole("region", { name: "Guided tour" })).toContainText("Step 3 of 6");
      await expect(page.getByRole("main").getByRole("heading", { level: 1, name: "Stevie's summary" })).toBeVisible();

      // The invite screen is still there on Clara's phone, and its status has moved to accepted
      await page.goto("./#/people/invite");
      await expect(page.getByRole("heading", { level: 1, name: "Invite Stevie" })).toBeVisible();
      expect(await statusStates(page)).toEqual(["done", "done", "done"]);
      await expect(page.getByRole("main").getByRole("status")).toContainText("Stevie accepted. She owns the space now");
      await expect(page.getByText(OWN_NOTES)).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Resend" })).toHaveCount(0);
      await settle(page);
      seen.push(await appText(page));
      await page.screenshot({ path: `${SHOTS}/invite-clara-accepted-${size.name}.png` });

      // Accepted survives a refresh.
      await page.reload();
      expect(await statusStates(page)).toEqual(["done", "done", "done"]);

      // 6. No dead end: back to the summary, still on tour step 3
      await page.getByRole("button", { name: "Go to Stevie's summary" }).click();
      await expect(page).toHaveURL(/#\/home$/);
      await expect(page.getByRole("region", { name: "Guided tour" })).toContainText("Step 3 of 6");
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/home-${size.name}.png` });

      // No reward wording on any screen of the flow.
      expect(seen).toHaveLength(laptop ? 7 : 6);
      for (const text of seen) expect(text).not.toMatch(REWARD);
    });

    test("explore freely goes home with no tour", async ({ page }) => {
      await open(page, "/intro");
      await page.getByRole("button", { name: "Explore on your own" }).click();
      await expect(page).toHaveURL(/#\/home$/);
      await expect(page.getByRole("region", { name: "Guided tour" })).toHaveCount(0);
    });

    test("for myself opens Clara's own space", async ({ page }) => {
      await open(page, "/start");
      await page.getByText("For myself").click();
      await page.getByRole("button", { name: "Open my own space" }).click();
      await expect(page).toHaveURL(/#\/home$/);
      await expect(page.getByRole("button", { name: /My health/ })).toBeVisible();
    });

    test("preview shows person colours, tags and section tiles", async ({ page }) => {
      await open(page, "/preview");
      await expect(page.getByRole("heading", { name: "Person colours" })).toBeVisible();
      await expect(page.getByText("Soft peach")).toBeVisible();
      await expect(page.getByText("Sage", { exact: true })).toBeVisible();
      await expect(page.getByText("Lavender")).toBeVisible();
      await expect(page.getByText("Said by Clara")).toBeVisible();
      await expect(page.getByText("Stopped, says Clara")).toBeVisible();
      await expect(page.getByText("Prescribed medicines")).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/preview-${size.name}.png`, fullPage: true });
    });

    test("axe finds no serious or critical issues on intro, start and invite", async ({ page }) => {
      await open(page, "/intro");
      await expectNoBlockingAxeIssues(page, `/intro at ${size.name}`);

      await open(page, "/start");
      await expectNoBlockingAxeIssues(page, `/start at ${size.name}`);
      await page.getByText("For someone I help").click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/start, chosen, at ${size.name}`);

      await open(page, "/people/invite");
      await expectNoBlockingAxeIssues(page, `/people/invite, Clara, not sent, at ${size.name}`);
      await page.getByRole("button", { name: "Send the link to Stevie" }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/invite, Clara, sent, at ${size.name}`);
      await page.getByRole("button", { name: "Switch to Stevie's phone" }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/invite, Stevie, accept, at ${size.name}`);
      await page.getByRole("button", { name: "Accept", exact: true }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/invite, Stevie, accepted, at ${size.name}`);
      await page.getByRole("button", { name: "Switch back to Clara's phone" }).click();
      await settle(page);
      await expectNoBlockingAxeIssues(page, `/people/invite, Clara, accepted, at ${size.name}`);
    });
  });
}
