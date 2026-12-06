import { expect, test, type Locator, type Page } from "@playwright/test";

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
    const color = (loc: Locator) =>
      loc.evaluate((el) => getComputedStyle(el).color);
    // Utilities must beat the base link colour (paper text on ink backgrounds).
    expect(await color(nav.getByRole("link", { name: "Seguir por RSS" }))).toBe(
      "rgb(245, 242, 236)",
    );
    expect(
      await color(page.locator("footer").getByRole("link", { name: "Blog" })),
    ).toBe("rgb(245, 242, 236)");
    await expect(page.locator("footer")).toContainText("projeto de portfólio");
    await expect(
      page
        .locator("footer a[href='https://github.com/whaletalent/letsgo']")
        .first(),
    ).toBeVisible();
    const footer = page.locator("footer");
    await expect(
      footer.getByRole("link", { name: "Feeds RSS" }),
    ).toHaveAttribute("href", "/saindo-de/belem/#rss");
    await expect(
      footer.getByRole("link", { name: "Sugerir uma pauta" }),
    ).toHaveAttribute("href", "/sobre/#relato");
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

test("blog filters: empty pillar shows the empty state and clearing restores the grid", async ({
  page,
}) => {
  await page.goto("/blog/");
  const pillars = page.getByRole("group", { name: "Filtrar por pilar" });
  const cards = page.locator("main a[href^='/blog/']");
  await expect(cards.first()).toBeVisible();
  const before = await cards.count();
  await pillars.getByRole("button", { name: "Cartões e banco" }).click();
  await expect(
    pillars.getByRole("button", { name: "Cartões e banco" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Nada por aqui com esses filtros")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByText("Nada por aqui com esses filtros")).toBeHidden();
  await expect(pillars.getByRole("button", { name: "Todos" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(cards).toHaveCount(before);
  await expect(page.locator("main a[href='/rss.xml']")).toBeVisible();
});

test("unknown paths get the pt-BR 404 page with links to the blog and RSS", async ({
  page,
}) => {
  const res = await page.goto("/nao-existe/");
  expect(res?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(
    page.getByRole("heading", { level: 1, name: /não existe/ }),
  ).toBeVisible();
  const main = page.getByRole("main");
  await expect(
    main.getByRole("link", { name: "Ir para o blog" }),
  ).toHaveAttribute("href", "/blog/");
  await expect(
    main.getByRole("link", { name: "Assinar o feed RSS" }),
  ).toHaveAttribute("href", "/rss.xml");
  await expect(page).toHaveTitle("Página não encontrada · letsGo");
});

test("each city has its feed at /rss/<cidade>.xml", async ({ request }) => {
  const res = await request.get("/rss/belem.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain('<rss version="2.0">');
  expect(xml).toContain("<title>letsGo: saindo de Belém</title>");
  expect(xml).toContain("/blog/lisboa-60-mil-milhas/");
  expect((await request.get("/rss/belem/feed.xml")).status()).toBe(404);
});
