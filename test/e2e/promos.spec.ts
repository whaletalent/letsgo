import { expect, test } from "@playwright/test";

// The e2e build runs with LETSGO_TODAY=2026-12-07 and a fixture with three
// cards: A (until 12-31), B (until 12-08) and C (no end date).
const CARDS = [
  {
    title: "Transferência bonificada na Azul",
    href: "https://www.voeazul.com.br/",
  },
  { title: "Miami por 17 mil milhas", href: "https://www.smiles.com.br/" },
  {
    title: "Compre milhas com desconto",
    href: "https://www.latampass.latam.com/",
  },
];

test.describe("promo rail", () => {
  test("shows the fixture cards with safe links and an inert second copy", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-07T12:00:00"));
    await page.goto("/");
    const section = page.locator("#promocoes");
    await expect(section).toBeVisible();
    const items = section.locator("ul.promo-track > li");
    await expect(items).toHaveCount(6);
    for (const [i, card] of CARDS.entries()) {
      for (const copy of [0, 1]) {
        const li = items.nth(i + copy * 3);
        await expect(li).toContainText(card.title);
        const link = li.locator("a");
        await expect(link).toHaveAttribute("href", card.href);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute(
          "rel",
          "nofollow noopener noreferrer",
        );
        if (copy === 1) {
          await expect(li).toHaveAttribute("aria-hidden", "true");
          await expect(link).toHaveAttribute("tabindex", "-1");
        } else {
          await expect(li).not.toHaveAttribute("aria-hidden", /.*/);
        }
      }
    }
  });

  test("the whole section hides when the file is more than 7 days old on the visitor's day", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-15T12:00:00"));
    await page.goto("/");
    await expect(page.locator("#promocoes")).toBeHidden();
  });

  test("a card past its end date is removed on the visitor's day", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-10T12:00:00"));
    await page.goto("/");
    const items = page.locator("#promocoes ul.promo-track > li");
    await expect(items).toHaveCount(4);
    await expect(page.locator("#promocoes")).not.toContainText(
      "Miami por 17 mil milhas",
    );
    await expect(page.locator("#promocoes")).toContainText(CARDS[0].title);
    await expect(page.locator("#promocoes")).toContainText(CARDS[2].title);
  });

  test("no horizontal overflow at 390 px", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-07T12:00:00"));
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.locator("#promocoes")).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("with reduced motion the row does not drift", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-07T12:00:00"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const track = page.locator("#promocoes ul.promo-track");
    await expect(track).toBeVisible();
    const before = await track.evaluate(
      (el) => (el as HTMLElement).style.transform,
    );
    await page.waitForTimeout(1000);
    const after = await track.evaluate(
      (el) => (el as HTMLElement).style.transform,
    );
    expect(after).toBe(before);
  });
});

test("blog search lists matching promo cards with their link", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00"));
  await page.goto("/blog/");
  await page.getByLabel("Buscar no blog").fill("miami");
  const link = page.getByRole("link", { name: "Miami por 17 mil milhas" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "https://www.smiles.com.br/");
  await expect(link).toHaveAttribute("target", "_blank");
});
