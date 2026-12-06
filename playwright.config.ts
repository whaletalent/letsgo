import { defineConfig } from "@playwright/test";

const port = 4173;
const distDir = ".next-e2e";

export default defineConfig({
  testDir: "test/e2e",
  testMatch: "**/*.spec.ts",
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: "chromium" },
  // Static export with an empty base path. With `output: "export"` Next writes
  // the site into the dist dir itself, so `.next` and `out` stay untouched.
  webServer: {
    command: `npx velite build --strict && NEXT_PUBLIC_BASE_PATH= NEXT_DIST_DIR=${distDir} npx next build && node test/e2e/static-server.mjs ${distDir} ${port}`,
    url: `http://127.0.0.1:${port}/`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
  },
});
