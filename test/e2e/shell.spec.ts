import { expect, test, type Page } from "@playwright/test";

const links = [
  "Blog",
  "Ferramentas",
  "Destinos",
  "Milhas",
  "Bastidores",
  "Sobre",
];

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("shows the nav links, RSS button and footer", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation");
    for (const name of links) {
      await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    }
    await expect(
      nav.getByRole("link", { name: "Seguir por RSS" }),
    ).toHaveAttribute("href", "/saindo-de/belem/#rss");
    await expect(page.getByRole("button", { name: /menu/i })).toBeHidden();
    await expect(page.locator("footer")).toContainText("projeto de portfólio");
    await expect(
      page
        .locator("footer a[href='https://github.com/whaletalent/letsgo']")
        .first(),
    ).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("menu button toggles aria-expanded and Escape closes it", async ({
    page,
  }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: /menu/i });
    await expect(
      page
        .getByRole("navigation")
        .getByRole("link", { name: "Blog", exact: true }),
    ).toBeHidden();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const panel = page.locator(
      `#${await button.getAttribute("aria-controls")}`,
    );
    await expect(
      panel.getByRole("link", { name: "Blog", exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toBeHidden();
    await expect(page.locator("footer")).toContainText("projeto de portfólio");
  });
});

const riseAnimation = (page: Page) =>
  page
    .locator(".rise")
    .first()
    .evaluate((el) => getComputedStyle(el).animationName);

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("disables the entrance animation", async ({ page }) => {
    await page.goto("/");
    expect(await riseAnimation(page)).toBe("none");
  });
});

test("entrance animation runs without reduced motion", async ({ page }) => {
  await page.goto("/");
  expect(await riseAnimation(page)).not.toBe("none");
});
