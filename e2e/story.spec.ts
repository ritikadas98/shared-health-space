import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { PAPER_IDS } from "../src/data/papers";
import { SIZES, settle } from "./helpers";

// The whole story in one walk, by the taps a person would make: the page is
// opened once and never jumped to again. Every screen has a way on. Each
// screen is photographed on the way into screenshots/final.

const SHOTS = "screenshots/final";
mkdirSync(SHOTS, { recursive: true });

for (const size of SIZES) {
  test.describe(`at ${size.name} px`, () => {
    test.use({ viewport: size.viewport, deviceScaleFactor: 2 });

    test("the story from the intro to an explained record, with no dead ends", async ({ page, context }) => {
      test.setTimeout(180_000);
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      const main = page.getByRole("main");
      const tabs = page.getByRole("navigation", { name: "Main" });
      const tour = page.getByRole("region", { name: "Guided tour" });
      const target = page.locator("[data-tour-target]");
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      let shots = 0;

      /** A screen is never a dead end: something on it leads on. Then it is photographed. */
      const screen = async (name: string, url: RegExp) => {
        await expect(page).toHaveURL(url);
        await settle(page);
        const waysOn = await page.locator("main a[href]:visible, main button:enabled:visible, nav[aria-label='Main'] a:visible, [role='dialog'] button:enabled:visible").count();
        expect(waysOn, `${name}: ways on`).toBeGreaterThan(0);
        shots += 1;
        await page.screenshot({ path: `${SHOTS}/${String(shots).padStart(2, "0")}-${name}-${size.name}.png` });
      };
      const heading = (name: string | RegExp) => main.getByRole("heading", { level: 1, name });
      /** The one thing the tour points at. */
      const tapTarget = async (name: string | RegExp) => {
        await expect(target).toHaveCount(1);
        await expect(target).toHaveAccessibleName(name);
        await target.click();
      };

      // Intro
      await page.goto("./");
      await expect(heading("Shared health space")).toBeVisible();
      await expect(page.getByText("Concept prototype. Not an OpenAI product").first()).toBeVisible();
      await screen("intro", /#\/intro$/);

      // Start a space
      await page.getByRole("button", { name: "Take the 3-minute tour" }).click();
      await expect(heading("Who is this space for?")).toBeVisible();
      await main.getByText("For someone I help", { exact: true }).click();
      await screen("start", /#\/start$/);
      await page.getByRole("button", { name: "Continue" }).click();

      // Invite, on Clara's phone
      await expect(heading("Invite Stevie")).toBeVisible();
      await screen("invite", /#\/people\/invite$/);
      await page.getByRole("button", { name: "Send the link to Stevie" }).click();
      await expect(page.getByText("Links expire after 7 days.")).toBeVisible();
      await screen("invite-sent", /#\/people\/invite$/);

      // Accept, on Stevie's phone
      await page.getByRole("button", { name: "Switch to Stevie's phone" }).click();
      await expect(heading("Accept Clara's space for you")).toBeVisible();
      await screen("accept-as-stevie", /#\/people\/invite$/);
      await page.getByRole("button", { name: "Accept", exact: true }).click();
      await expect(heading("This space is yours now")).toBeVisible();
      await screen("accepted-as-stevie", /#\/people\/invite$/);

      // Who sees what, still as Stevie
      await tabs.getByRole("link", { name: /^People/ }).click();
      await expect(heading("People")).toBeVisible();
      await screen("people-as-stevie", /#\/people$/);
      await main.getByRole("link", { name: /^Who sees what/ }).click();
      await expect(heading("Who sees what")).toBeVisible();
      await screen("who-sees-what", /#\/people\/sharing$/);
      await main.getByRole("button", { name: /^Clara/ }).click();
      const choices = page.getByRole("dialog", { name: "What Clara sees" });
      await expect(choices).toBeVisible();
      await screen("who-sees-what-clara", /#\/people\/sharing$/);
      await choices.getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await main.getByRole("link", { name: "People" }).click();
      await main.getByRole("link", { name: /^Two views/ }).click();
      await expect(heading("Two views")).toBeVisible();
      await screen("two-views-as-stevie", /#\/people\/two-views$/);
      await main.getByRole("button", { name: "Hide sertraline from Clara and Sam" }).click();
      await expect(page.getByRole("dialog", { name: "Hide sertraline from others?" })).toBeVisible();
      await screen("two-views-hide-sheet", /#\/people\/two-views$/);
      await page.getByRole("dialog").getByRole("button", { name: "Keep it shared" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      // The tour's Next goes back to Clara's phone and on to the summary
      await expect(tour).toContainText("Step 2 of 6");
      await tour.getByRole("button", { name: "Next" }).click();
      await expect(tour).toContainText("Step 3 of 6");
      await expect(heading("Stevie's summary")).toBeVisible();
      await screen("summary", /#\/home$/);
      await tapTarget(/^Prescribed medicines/);
      await expect(main.getByRole("button", { name: /^Prescribed medicines/ })).toHaveAttribute("aria-expanded", "true");
      await screen("summary-medicines", /#\/home$/);

      // A source
      await tapTarget("Sources for metoprolol succinate 25 mg once daily: 2 records");
      await expect(page.getByRole("dialog", { name: /^2 records say this/ })).toBeVisible();
      await screen("source-picker", /#\/home$/);
      await tapTarget(/Hospital discharge/);
      await expect(heading("Where this came from")).toBeVisible();
      await expect(main.locator("mark")).toContainText("Metoprolol succinate 25 mg");
      await expect(tour).toContainText("Step 4 of 6");
      await screen("source", new RegExp(`#/home/source/${PAPER_IDS.dischargeSummary}/ds-metoprolol$`));

      // Questions for the visit
      await tapTarget("Next");
      await expect(tour).toContainText("Step 5 of 6");
      await expect(heading(/./)).toBeVisible();
      await screen("questions", /#\/home\/disagree$/);
      await tapTarget("Copy the question about metoprolol succinate");
      await expect(tour).toContainText("Copied. Tap Next");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Which dose should Stevie take now?");

      // Get someone up to date
      await tapTarget("Next");
      await expect(tour).toContainText("Step 6 of 6");
      await expect(heading("Who are you bringing up to date?")).toBeVisible();
      await screen("up-to-date", /#\/home\/up-to-speed$/);
      await tapTarget(/^A new caregiver/);
      await screen("up-to-date-card", /#\/home\/up-to-speed\?reader=caregiver/);
      await tapTarget("Finish tour");
      await expect(page.locator("[data-tour-recap]")).toBeVisible();
      await screen("tour-recap", /card=recap$/);
      await tapTarget("Explore the rest");
      await expect(tour).toHaveCount(0);
      await expect(heading("Stevie's summary")).toBeVisible();

      // What changed
      await main.getByRole("navigation", { name: "More from this summary" }).getByRole("link", { name: "What changed" }).click();
      await expect(heading("What changed")).toBeVisible();
      await screen("what-changed", /#\/home\/changes$/);
      await main.getByRole("link", { name: "Back to the summary" }).click();
      await expect(heading("Stevie's summary")).toBeVisible();

      // Ask a follow-up
      await main.getByRole("navigation", { name: "More from this summary" }).getByRole("link", { name: "Ask about this" }).click();
      await expect(heading("Ask a follow-up")).toBeVisible();
      await screen("ask", /#\/chats$/);
      await main.getByRole("list", { name: "Questions to pick" }).getByRole("button").first().click();
      await expect(main.locator("[data-reply]")).toBeVisible();
      await screen("ask-reply", /#\/chats/);
      await main.getByRole("button", { name: "Bad response" }).first().click();
      const wrong = page.getByRole("dialog", { name: "What was wrong?" });
      await expect(wrong).toBeVisible();
      await screen("what-was-wrong", /#\/chats/);
      await wrong.getByText("Hard to understand").click();
      await wrong.getByRole("button", { name: "Send" }).click();
      await expect(wrong).toHaveCount(0);

      // Records
      await tabs.getByRole("link", { name: "Records" }).click();
      await expect(heading("Records")).toBeVisible();
      await screen("records", /#\/records$/);

      // Add a record
      await main.getByRole("button", { name: "Add a record" }).click();
      await expect(heading("Add a record")).toBeVisible();
      await screen("add-a-record", /#\/records\/add$/);

      // What I read
      await main.getByRole("link", { name: /^Photo/ }).click();
      await expect(heading("What I read")).toBeVisible();
      await screen("what-i-read", /#\/records\/read$/);
      await main.getByRole("button", { name: /^Confirm/ }).first().click();
      await expect(main.getByRole("button", { name: /^Confirmed/ })).toHaveCount(1);

      // Explained
      await main.getByRole("button", { name: "Continue" }).click();
      await expect(heading(/./)).toBeVisible();
      await screen("explained", /#\/records\/explained$/);
      await main.getByRole("button", { name: "Done" }).click();
      await expect(heading("Record")).toBeVisible();
      await screen("record", new RegExp(`#/records/${PAPER_IDS.handwrittenPrescription}$`));

      // The rest: accounts, the People tab as Clara, and the menu or the side panel
      await tabs.getByRole("link", { name: "Accounts" }).click();
      await screen("accounts", /#\/accounts$/);
      await tabs.getByRole("link", { name: /^People/ }).click();
      await screen("people", /#\/people$/);
      await main.getByRole("link", { name: /^Two views/ }).click();
      await expect(heading("Two views")).toBeVisible();
      await screen("two-views", /#\/people\/two-views$/);
      if (size.viewport.width < 900) {
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        const menu = page.getByRole("dialog", { name: "Menu" });
        await expect(menu.getByText("Why this screen")).toBeVisible();
        await screen("menu-why-this-screen", /#\/people\/two-views$/);
        await menu.getByRole("button", { name: "Close menu" }).click();
        await expect(menu).toHaveCount(0);
      } else {
        const panel = page.getByRole("complementary", { name: "For reviewers" });
        await panel.getByRole("switch", { name: /Explain mode/ }).click();
        await screen("explain-mode-off", /#\/people\/two-views$/);
        await panel.getByRole("switch", { name: /Explain mode/ }).click();
      }

      // And home again
      await tabs.getByRole("link", { name: "Home" }).click();
      await expect(heading("Stevie's summary")).toBeVisible();
      await expect(page).toHaveURL(/#\/home$/);
      expect(errors).toEqual([]);
    });
  });
}
