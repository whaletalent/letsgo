import { expect, test } from "@playwright/test";
import { getGlossary, getPrograms } from "../../src/lib/data";

test.use({ viewport: { width: 1440, height: 900 } });

const FIRST = "Como juntar milhas sem viajar: o básico para começar";
const SECOND = "Texto de teste com o cartão de processo";

test("level tabs switch the lists", async ({ page }) => {
  await page.goto("/temas/milhas/");
  const tabs = page.getByRole("tablist", { name: "Nível" });
  const panel = page.getByRole("tabpanel");

  await tabs.getByRole("tab", { name: "Iniciante" }).click();
  await expect(panel).toContainText(FIRST);
  await expect(panel).not.toContainText(SECOND);

  await tabs.getByRole("tab", { name: "Intermediário" }).click();
  await expect(panel).toContainText(SECOND);
  await expect(panel).not.toContainText(FIRST);

  await tabs.getByRole("tab", { name: "Avançado" }).click();
  await expect(panel).toContainText("Ainda não há textos neste nível");
});

test("tabs follow the arrow-key pattern", async ({ page }) => {
  await page.goto("/temas/milhas/");
  const tabs = page.getByRole("tablist", { name: "Nível" });
  const todos = tabs.getByRole("tab", { name: "Todos" });
  await todos.focus();
  await page.keyboard.press("ArrowRight");
  const next = tabs.getByRole("tab", { name: "Iniciante" });
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tabs.getByRole("tab", { name: "Avançado" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("ArrowRight");
  await expect(todos).toBeFocused();
});

test("marcar como lido survives a reload (letsgo-trilha)", async ({ page }) => {
  await page.goto("/temas/milhas/");
  const btn = page.getByRole("button", { name: `Marcar como lido: ${FIRST}` });
  await expect(btn).toHaveAttribute("aria-pressed", "false");
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(() => window.localStorage.getItem("letsgo-trilha")),
  ).toContain("como-juntar-milhas-sem-viajar");
  await page.reload();
  await expect(
    page.getByRole("button", { name: `Marcar como lido: ${FIRST}` }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("corrupt storage does not break the page", async ({ page }) => {
  await page.addInitScript(() =>
    window.localStorage.setItem("letsgo-trilha", "{not json"),
  );
  await page.goto("/temas/milhas/");
  await expect(
    page.getByRole("button", { name: `Marcar como lido: ${FIRST}` }),
  ).toHaveAttribute("aria-pressed", "false");
});

test("programs and glossary come from the data, with sources", async ({
  page,
}) => {
  await page.goto("/temas/milhas/");
  const programs = getPrograms();
  const terms = getGlossary();
  await expect(
    page.getByRole("heading", { name: programs[0].name }),
  ).toBeVisible();
  const glossary = page.getByRole("region", { name: "Glossário" });
  await expect(glossary).toContainText(terms[0].term);
  await expect(glossary).toContainText(terms[0].definition);
  // Definitions are editorial: no source or "consultada em" claim.
  await expect(glossary.getByRole("link")).toHaveCount(0);
  await expect(glossary).not.toContainText("consultada em");
});

test("a pillar with no posts shows a friendly empty state", async ({
  page,
}) => {
  await page.goto("/temas/tendencias/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Tendências 2027/ }),
  ).toBeVisible();
  await expect(page.getByText("Ainda não há textos neste tema")).toBeVisible();
});

test("an unknown pillar is a 404", async ({ page }) => {
  const res = await page.goto("/temas/nao-existe/");
  expect(res?.status()).toBe(404);
});

test("the home pillar rows link to their theme page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#pilares a[href='/temas/milhas/']")).toBeVisible();
  await expect(
    page.locator("#pilares a[href='/temas/tendencias/']"),
  ).toBeVisible();
});

test("the nav links to the new pages resolve", async ({ page }) => {
  for (const path of ["/ferramentas/", "/destinos/", "/temas/milhas/"]) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
  }
});
