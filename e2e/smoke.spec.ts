import { expect, test } from "@playwright/test";

test("placeholder loads under the Pages base path", async ({ page }) => {
  // "./" resolves against baseURL, so this opens /shared-health-space/.
  await page.goto("./");
  await expect(page).toHaveURL(/\/shared-health-space\//);
  await expect(page).toHaveTitle("Shared health space");
  await expect(page.getByRole("heading", { name: "Shared health space" })).toBeVisible();
  await expect(page.getByText("Concept prototype. Not an OpenAI product")).toBeVisible();
});
