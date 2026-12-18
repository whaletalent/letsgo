import { expect, test } from "@playwright/test";
import { holidays } from "../../src/lib/calc/holidays";
import { reachable } from "../../src/lib/calc/budget";
import { getDestinations } from "../../src/lib/data";

test.use({ viewport: { width: 1440, height: 900 } });

test("hero chips change the origin city everywhere on the page", async ({
  page,
}) => {
  await page.goto("/");
  const chips = page.getByRole("group", { name: "De onde você sai?" });
  await expect(chips.getByRole("button", { name: "Belém" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await chips.getByRole("button", { name: "Manaus" }).click();
  await expect(chips.getByRole("button", { name: "Manaus" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#destinos h2")).toContainText("saindo de Manaus");
  await expect(
    page.getByRole("link", { name: "Ver a página de Manaus" }),
  ).toHaveAttribute("href", "/saindo-de/manaus/#rss");
  await expect(page.locator("#rss")).toContainText("/rss/manaus.xml");
  await expect(
    page.getByRole("navigation").getByRole("button", { name: /Manaus/ }),
  ).toBeVisible();
});

test("Compensa shows R$ 25,58 and the verdict for 1450 / 52.000 / 120", async ({
  page,
}) => {
  await page.goto("/");
  const live = page.locator("#ferramentas [aria-live='polite']");
  await expect(live).toContainText("R$ 25,58");
  await expect(live).toContainText("Compensa muito");
  await expect(
    page.getByLabel("Milhas pedidas", { exact: true }),
  ).toHaveAttribute("inputmode", "numeric");

  await page.getByLabel("Preço em dinheiro (R$)", { exact: true }).fill("1000");
  await page.getByLabel("Milhas pedidas", { exact: true }).fill("80.000");
  await page.getByLabel("Taxa de embarque (R$)", { exact: true }).fill("100");
  await expect(live).toContainText("R$ 11,25");
  await expect(live).toContainText("Pague em dinheiro");

  await page.getByLabel("Milhas pedidas", { exact: true }).fill("");
  await expect(live).toContainText("Confira os números");
  await expect(live).not.toContainText("NaN");
});

test("budget explorer count matches reachable() and labels estimates", async ({
  page,
}) => {
  const dests = [...getDestinations()];
  await page.goto("/");
  await page.getByLabel("Quantas milhas você tem?").fill("30000");
  const expected = reachable(dests, "BEL", 30000).list.length;
  await expect(page.getByTestId("reach-count")).toContainText(
    `${expected} de ${dests.length} destinos`,
  );
  await page
    .getByRole("group", { name: "De onde você sai?" })
    .getByRole("button", { name: "São Luís" })
    .click();
  await expect(page.getByTestId("reach-count")).toContainText(
    `${reachable(dests, "SLZ", 30000).list.length} de ${dests.length} destinos`,
  );
  await expect(
    page
      .locator("#destinos")
      .getByText("estimativa · ainda não conferida")
      .first(),
  ).toBeVisible();
});

test("pipeline step buttons switch the detail card", async ({ page }) => {
  await page.goto("/");
  const buttons = page.locator("#bastidores ol button");
  await expect(buttons).toHaveCount(6);
  const detail = page.getByTestId("pipeline-detail");
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(detail).toContainText("Pauteiro");
  await buttons.nth(4).click();
  await expect(buttons.nth(4)).toHaveAttribute("aria-pressed", "true");
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "false");
  await expect(detail).toContainText("SEO conferido por script");
  await buttons.nth(5).click();
  await expect(detail).toContainText("merged");
});

test("holidays rail lists the upcoming holidays across the year change", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00Z"));
  await page.goto("/");
  const items = page.getByRole("list", { name: "Próximos feriados nacionais" });
  const h27 = holidays(2027);
  const carnaval = h27.find((h) => h.name === "Carnaval")!;
  const corpus = h27.find((h) => h.name === "Corpus Christi")!;
  await expect(items.getByRole("listitem")).toHaveCount(12);
  await expect(items.getByRole("listitem").first()).toContainText("Natal");
  await expect(items).toContainText("Confraternização Universal");
  const card = (name: string) =>
    items.getByRole("listitem").filter({ hasText: name });
  const dm = (iso: string) => iso.slice(8) + "/" + iso.slice(5, 7);
  await expect(card("Carnaval")).toContainText(dm(carnaval.date));
  await expect(card("Carnaval")).toContainText("ponto facultativo");
  await expect(card("Corpus Christi")).toContainText(dm(corpus.date));
  await expect(card("Corpus Christi")).toContainText("feriado");
  await expect(card("Corpus Christi")).not.toContainText("facultativo");
});

test("RSS block, pillars and posts render", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.locator("#pilares").getByText("Milhas e pontos"),
  ).toBeVisible();
  await expect(page.locator("#blog a[href^='/blog/']").first()).toBeVisible();
  await expect(page.locator("#rss")).toContainText("/rss/belem.xml");
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the orbit plane animation is removed", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#topo svg")).toBeAttached();
    await expect(page.locator("animateMotion")).toHaveCount(0);
  });
});

// The plane is drawn twice, behind and in front of the photo, each clipped to
// its half of the orbit.
test("the orbit plane animates by default", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#topo animateMotion")).toHaveCount(2);
});

test("Compensa reads pt-BR decimals instead of mangling them", async ({
  page,
}) => {
  await page.goto("/");
  const live = page.locator("#ferramentas [aria-live='polite']");
  const price = page.getByLabel("Preço em dinheiro (R$)", { exact: true });
  await price.fill("1450,50");
  await expect(live).toContainText("R$ 25,59");
  await price.fill("1.450,50");
  await expect(live).toContainText("R$ 25,59");
  await price.fill("1,2,3");
  await expect(live).toContainText("Confira os números");
});

test("the pipeline heading spells the agent count in words", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bastidores h2")).toContainText(
    "Quatro agentes escrevem.",
  );
  await expect(page.getByTestId("pipeline-detail")).toHaveAttribute(
    "aria-live",
    "polite",
  );
});

test("hero card starts on Lisboa and moves to another destination every 5 s", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-07T12:00:00") });
  await page.goto("/");
  const card = page.locator("#topo .hero-card");
  await expect(card).toContainText("Lisboa");
  // The orbit animation appears once the hero has hydrated and read the
  // motion preference: only then is the 5 s timer running.
  await expect(page.locator("#topo animateMotion").first()).toBeAttached();
  await page.clock.runFor(5500);
  await expect(card).not.toContainText("Lisboa");
  await expect(card).toContainText("milhas");
});

test("hero card stays put when the reader prefers less motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: new Date("2026-12-07T12:00:00") });
  await page.goto("/");
  const card = page.locator("#topo .hero-card");
  await expect(card).toContainText("Lisboa");
  await page.clock.runFor(11000);
  await expect(card).toContainText("Lisboa");
});
