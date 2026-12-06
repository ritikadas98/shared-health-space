import { defineConfig, devices } from "@playwright/test";

// Tests run against the built app, served by `vite preview` under the same
// base path as GitHub Pages. Run with: npm run e2e -- --trace off
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4173/shared-health-space/",
    trace: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm run preview",
    url: "http://localhost:4173/shared-health-space/",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
