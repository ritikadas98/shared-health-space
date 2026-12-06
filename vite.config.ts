import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// The app is served from ritikadas98.github.io/shared-health-space, so every
// asset path needs this base. Routing uses the hash, so deep links work too.
export default defineConfig({
  base: "/shared-health-space/",
  plugins: [react()],
  preview: { port: 4173, strictPort: true },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
