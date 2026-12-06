import { expect, test } from "@playwright/test";

const PATH = "/blog/lisboa-60-mil-milhas/";
// Test-only post from test/fixtures/e2e-content: it has a process card,
// repeated headings and an internal link.
const FIXTURE = "/blog/fixture-processo/";

test.describe("article page", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("shows the title, summary and sources", async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Lisboa com 60 mil milhas",
    );
    const summary = page.locator("section", {
      hasText: "Resumo em 30 segundos",
    });
    await expect(summary).toBeVisible();
    await expect(summary.getByRole("listitem")).toHaveCount(4);

    // The seeds are examples: no fake process card on them.
    await expect(page.getByText("Como este texto foi feito")).toHaveCount(0);

    const sources = page.locator("section", { hasText: "Fontes" });
    const external = sources.locator("a[href^='https://']");
    expect(await external.count()).toBeGreaterThanOrEqual(1);
    for (const rel of await external.evaluateAll((els) =>
      els.map((e) => e.getAttribute("rel")),
    )) {
      expect(rel).toContain("noopener");
    }
  });

  test("the process card links the issue and the pull request", async ({
    page,
  }) => {
    await page.goto(FIXTURE);
    await expect(page.getByText("Como este texto foi feito")).toBeVisible();
    await expect(page.locator("main a[href$='/issues/41']")).toHaveAttribute(
      "href",
      "https://github.com/whaletalent/letsgo/issues/41",
    );
    await expect(page.locator("main a[href$='/pull/42']")).toHaveAttribute(
      "href",
      "https://github.com/whaletalent/letsgo/pull/42",
    );
  });

  test("repeated headings get unique ids that the TOC links to", async ({
    page,
  }) => {
    await page.goto(FIXTURE);
    const hrefs = await page
      .getByRole("navigation", { name: "Índice" })
      .locator("a")
      .evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(hrefs).toEqual(["#taxas", "#taxas-2", "#fechamento"]);
    const ids = await page
      .locator("article h2[id]")
      .evaluateAll((els) => els.map((e) => `#${e.id}`));
    expect(ids).toEqual(hrefs);
  });

  test("internal MDX links are client links to site pages", async ({
    page,
  }) => {
    await page.goto(FIXTURE);
    const link = page.locator("article").getByRole("link", { name: "blog" });
    await expect(link).toHaveAttribute("href", "/blog/");
    await expect(link).not.toHaveAttribute("target", /.*/);
    await link.click();
    await expect(page).toHaveURL(/\/blog\/$/);
  });

  test("heading ids match the TOC links", async ({ page }) => {
    await page.goto(PATH);
    const hrefs = await page
      .getByRole("navigation", { name: "Índice" })
      .locator("a")
      .evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(hrefs).toHaveLength(4);
    for (const href of hrefs) {
      await expect(
        page.locator(`article h2[id='${href!.slice(1)}']`),
      ).toHaveCount(1);
    }
  });

  test("TOC marks the heading in view with aria-current", async ({ page }) => {
    await page.goto(PATH);
    const links = page.getByRole("navigation", { name: "Índice" }).locator("a");
    await page
      .locator("article h2")
      .nth(1)
      .evaluate((el) => {
        window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 100);
      });
    await expect(links.nth(1)).toHaveAttribute("aria-current", "true");
    await expect(links.nth(0)).not.toHaveAttribute("aria-current", /.*/);
    await expect(page.locator("[aria-current='true']")).toHaveCount(1);
  });

  test("progress bar scales with scroll", async ({ page }) => {
    await page.goto(PATH);
    const bar = page.getByTestId("reading-progress");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect
      .poll(() => bar.evaluate((el) => getComputedStyle(el).transform))
      .toBe("matrix(1, 0, 0, 1, 0, 0)");
  });

  test("has a canonical link and Open Graph tags", async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute(
      "href",
      "https://whaletalent.github.io/blog/lisboa-60-mil-milhas/",
    );
    await expect(page.locator("meta[property='og:title']")).toHaveCount(1);
  });
});

test.describe("article page, progress bar and motion preference", () => {
  test("is visible by default", async ({ page }) => {
    await page.goto(PATH);
    const bar = page.getByTestId("reading-progress");
    await expect(bar).toHaveCount(1);
    // At the top the bar is scaleX(0), which has no box; scroll to give it one.
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(bar).toBeVisible();
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("hides the progress bar via CSS", async ({ page }) => {
      await page.goto(PATH);
      const bar = page.getByTestId("reading-progress");
      await expect(bar).toBeAttached();
      // Scroll first: at the top the bar is scaleX(0) and has no box anyway.
      await page.evaluate(() => window.scrollTo(0, 400));
      await expect(bar).toBeHidden();
    });
  });
});
