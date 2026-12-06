import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: "http://localhost:4177/shared-health-space/" },
  webServer: {
    command: "npx vite preview --port 4177 --strictPort --outDir /tmp/claude-0/s/873204983332/scratchpad/dist-pass",
    url: "http://localhost:4177/shared-health-space/",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
