import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { open } from "./helpers";

// Motion is short, and off when the person asks for less of it: the menu's
// nudge dot stops pinging, and sheets, the menu and folded sections open at once.

const PHONE = { width: 390, height: 844 };

async function animationName(target: Locator): Promise<string> {
  return target.evaluate((node) => getComputedStyle(node).animationName);
}

/** True when nothing on the element is still moving or fading. */
async function atRest(target: Locator): Promise<boolean> {
  return target.evaluate((node) => {
    const style = getComputedStyle(node);
    const still = style.transform === "none" || style.transform === "matrix(1, 0, 0, 1, 0, 0)";
    return still && style.opacity === "1" && node.getAnimations().length === 0;
  });
}

test.describe("with reduced motion", () => {
  test.use({ viewport: PHONE, reducedMotion: "reduce" });

  test("the nudge dot is still, and a sheet, the menu and a section open without animation", async ({ page }) => {
    await open(page, "/home");
    const main = page.getByRole("main");
    const menuButton = page.getByRole("button", { name: "Menu", exact: true });

    // The dot stays, so the hint is not lost. Only its ping is gone.
    await expect(menuButton.locator(".animate-ping")).toBeHidden();
    await expect(menuButton.locator(".bg-accent").last()).toBeVisible();

    // A folded section: checked on the very next frame after the tap.
    const fold = main.getByRole("button", { name: /^Prescribed medicines/ });
    await fold.click();
    const body = page.locator(`[id="${await fold.getAttribute("aria-controls")}"]`);
    await expect(body).toBeVisible();
    expect(await animationName(body)).toBe("none");
    expect(await atRest(body)).toBe(true);

    // A sheet.
    await main.getByRole("button", { name: "Bad response" }).click();
    const sheet = page.getByRole("dialog", { name: "What was wrong?" });
    await expect(sheet).toBeVisible();
    expect(await animationName(sheet)).toBe("none");
    expect(await atRest(sheet)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);

    // The menu slides in from the side otherwise. Here it is simply there.
    await menuButton.click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    expect(await atRest(menu)).toBe(true);
    await expect(menu.getByText("Why this screen")).toBeVisible();
  });

  test("the explain panel on a laptop changes size at once", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/home");
    const panel = page.getByRole("complementary", { name: "For reviewers" });
    const before = (await panel.boundingBox())?.width ?? 0;
    await panel.getByRole("switch").first().click();
    // No tween: the panel is at its new width on the next frame.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const after = (await panel.boundingBox())?.width ?? 0;
    expect(after).not.toBe(before);
    await page.waitForTimeout(400);
    expect((await panel.boundingBox())?.width).toBe(after);
  });
});

test.describe("with motion allowed", () => {
  test.use({ viewport: PHONE, reducedMotion: "no-preference" });

  test("the nudge dot pings and a sheet rises", async ({ page }) => {
    await open(page, "/home");
    const main = page.getByRole("main");
    const ping = page.getByRole("button", { name: "Menu", exact: true }).locator(".animate-ping");
    await expect(ping).toBeVisible();
    expect(await animationName(ping)).toBe("ping");
    await main.getByRole("button", { name: "Bad response" }).click();
    expect(await animationName(page.getByRole("dialog", { name: "What was wrong?" }))).toBe("sheet-rise");
  });
});
