import { defineConfig } from "@playwright/test";

const port = 4173;
const distDir = ".next-e2e";
// Fixture content (copies of the seeds plus test-only posts), compiled to its
// own dir so the `.velite` that `npm test` and `npm run dev` use is untouched.
const content = "VELITE_ROOT=test/fixtures/e2e-content VELITE_OUT=.velite-e2e";

export default defineConfig({
  testDir: "test/e2e",
  testMatch: "**/*.spec.ts",
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: "chromium" },
  // Static export with an empty base path. With `output: "export"` Next writes
  // the site into the dist dir itself, so `.next` and `out` stay untouched.
  // Pagefind indexes the export as in the published build.
  webServer: {
    command: [
      `${content} npx velite build --strict`,
      `${content} NEXT_PUBLIC_BASE_PATH= NEXT_DIST_DIR=${distDir} npx next build`,
      `npx pagefind --site ${distDir}`,
      `node test/e2e/static-server.mjs ${distDir} ${port}`,
    ].join(" && "),
    url: `http://127.0.0.1:${port}/`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
  },
});
