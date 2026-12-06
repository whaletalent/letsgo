import { expect, test } from "@playwright/test";

test.describe("origin city", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the nav popover switches the city, persists it and retargets RSS", async ({
    page,
  }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Principal" });
    const chip = nav.getByRole("button", { name: /Saindo de Belém/ });
    await expect(chip).toHaveAttribute("aria-expanded", "false");
    await expect(
      nav.getByRole("link", { name: "Seguir por RSS" }),
    ).toHaveAttribute("href", "/saindo-de/belem/#rss");

    await chip.click();
    await expect(chip).toHaveAttribute("aria-expanded", "true");
    await nav.getByRole("button", { name: /^Manaus/ }).click();
    const manaus = nav.getByRole("button", { name: "Saindo de Manaus" });
    await expect(manaus).toBeVisible();
    await expect(manaus).toBeFocused();
    await expect(
      nav.getByRole("link", { name: "Seguir por RSS" }),
    ).toHaveAttribute("href", "/saindo-de/manaus/#rss");

    await page.reload();
    await expect(
      nav.getByRole("button", { name: "Saindo de Manaus" }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Seguir por RSS" }),
    ).toHaveAttribute("href", "/saindo-de/manaus/#rss");
  });

  test("the popover closes on Escape and outside click, returning focus", async ({
    page,
  }) => {
    await page.goto("/");
    const chip = page.getByRole("button", { name: /Saindo de/ });
    const options = page
      .getByRole("navigation")
      .getByRole("button", { name: /^São Luís/ });
    await chip.click();
    await expect(options).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(options).toBeHidden();
    await expect(chip).toBeFocused();
    await expect(chip).toHaveAttribute("aria-expanded", "false");

    await chip.click();
    await expect(options).toBeVisible();
    await page.mouse.click(5, 600);
    await expect(options).toBeHidden();
    await expect(chip).toHaveAttribute("aria-expanded", "false");
  });

  test("corrupt or unknown stored city falls back to Belém", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem("letsgo-cidade", "atlantida"),
    );
    await page.goto("/");
    await expect(
      page
        .getByRole("navigation", { name: "Principal" })
        .getByRole("button", { name: "Saindo de Belém" }),
    ).toBeVisible();
  });

  test("a city page shows the heading, IATA, feed address with copy, and posts", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/saindo-de/sao-luis/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Passagens baratas saindo de São Luís.",
    );
    await expect(page).toHaveTitle(
      "Passagens baratas saindo de São Luís · letsGo",
    );
    await expect(
      page.getByRole("main").getByText("SLZ", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Sem dados de preço ainda")).toBeVisible();

    const rss = page.locator("#rss");
    await expect(rss).toContainText("rss/sao-luis.xml");
    const copy = rss.getByRole("button", { name: "Copiar link" });
    await copy.click();
    await expect(
      rss.getByRole("button", { name: "Link copiado" }),
    ).toBeVisible();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip.endsWith("/rss/sao-luis.xml")).toBe(true);
    await expect(rss.getByRole("button", { name: "Copiar link" })).toBeVisible({
      timeout: 4000,
    });

    await expect(page.locator("main a[href^='/blog/']").first()).toBeVisible();
  });

  test("an unknown city is a 404", async ({ page }) => {
    const res = await page.goto("/saindo-de/atlantida/");
    expect(res?.status()).toBe(404);
  });
});
