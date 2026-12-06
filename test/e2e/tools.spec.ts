import { expect, test } from "@playwright/test";
import { cardSpendBRL } from "../../src/lib/calc/fx";
import { getMilheiro, getPrograms, getPtax } from "../../src/lib/data";
import { verifiedLabel } from "../../src/lib/honesty";
import { formatBRL, formatDate } from "../../src/lib/format";
import { TOOLS } from "../../src/components/tools/tools";

test.use({ viewport: { width: 1440, height: 900 } });

test("persona chips filter the tool grid", async ({ page }) => {
  await page.goto("/ferramentas/");
  const grid = page.getByRole("list", { name: "Ferramentas" });
  await expect(grid.getByRole("listitem")).toHaveCount(TOOLS.length);

  const chip = page.getByRole("button", { name: "Família", exact: true });
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  const family = TOOLS.filter((t) => t.personas.includes("Família"));
  expect(family.length).toBeLessThan(TOOLS.length);
  await expect(grid.getByRole("listitem")).toHaveCount(family.length);

  await page.getByRole("button", { name: "Todos", exact: true }).click();
  await expect(grid.getByRole("listitem")).toHaveCount(TOOLS.length);
});

test("tools without a v1 implementation are cards marked em breve, with no link", async ({
  page,
}) => {
  await page.goto("/ferramentas/");
  for (const name of [
    "Comparador de cartões",
    "Quiz: qual programa é para você",
    "Checklist de viagem",
  ]) {
    const card = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name }) });
    await expect(card).toContainText("em breve");
    await expect(card.getByRole("link")).toHaveCount(0);
  }
});

test("the transfer simulator turns 20.000 points, 1:1, 90 % into 38.000 milhas", async ({
  page,
}) => {
  await page.goto("/ferramentas/");
  await page.getByLabel("Pontos no cartão").fill("20.000");
  await page.getByLabel("Milhas por ponto").fill("1");
  await page.getByLabel("Bônus da campanha (%)").fill("90");
  const live = page.locator("#simulador [aria-live='polite']");
  await expect(live).toContainText("38.000 milhas");
  // 38 milheiros at the first airline program's value from the data.
  const first = getPrograms().find((p) => p.kind === "aerea")!;
  const m = getMilheiro(first.slug);
  await expect(live).toContainText(formatBRL(38 * m.valueBRL));
  await expect(live).toContainText(verifiedLabel(m, formatDate));
});

test("the simulator asks to check invalid numbers instead of showing NaN", async ({
  page,
}) => {
  await page.goto("/ferramentas/");
  await page.getByLabel("Pontos no cartão").fill("20..000");
  const live = page.locator("#simulador [aria-live='polite']");
  await expect(live).toContainText("Confira os números");
  await expect(live).not.toContainText("NaN");
});

test("the FX calculator shows the PTAX date, reference label and IOF", async ({
  page,
}) => {
  const ptax = getPtax();
  await page.goto("/ferramentas/");
  await page.getByLabel("Valor em dólares (US$)").fill("100");
  const live = page.locator("#cambio [aria-live='polite']");
  await expect(live).toContainText(
    formatBRL(cardSpendBRL(100, ptax.rate)).replace(/\s/g, " "),
  );
  await expect(live).toContainText(`PTAX de ${formatDate(ptax.date)}`);
  await expect(live).toContainText("IOF de 3,5%");
  if (ptax.fallback) await expect(live).toContainText("valor de referência");
  if (ptax.verified) {
    if (!ptax.fallback) {
      await expect(live).toContainText("cotação do Banco Central");
    }
    await expect(live).not.toContainText("conferido em");
  } else {
    await expect(live).toContainText("estimativa · ainda não conferida");
  }
});

test("huge values read Confira os números instead of Infinity", async ({
  page,
}) => {
  await page.goto("/ferramentas/");
  await page.getByLabel("Valor em dólares (US$)").fill("10.000.001");
  const fx = page.locator("#cambio [aria-live='polite']");
  await expect(fx).toContainText("Confira os números");
  await page.getByLabel("Pontos no cartão").fill("100.000.001");
  const sim = page.locator("#simulador [aria-live='polite']");
  await expect(sim).toContainText("Confira os números");
  await expect(sim).not.toContainText("∞");
});
