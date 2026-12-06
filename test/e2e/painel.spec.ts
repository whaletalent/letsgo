import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

test("the panel says it is local and starts empty", async ({ page }) => {
  await page.goto("/painel/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Meu painel/ }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.locator("aside")).toContainText("Fica só neste navegador");
  await expect(page.getByText("Nada salvo ainda")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver o blog" })).toHaveAttribute(
    "href",
    "/blog/",
  );
  await expect(
    page.getByRole("link", { name: "Ver os destinos" }),
  ).toHaveAttribute("href", "/destinos/");
  await expect(page.getByTestId("kpi-miles")).toHaveText("0");
  await expect(page.getByTestId("kpi-feeds")).toHaveText("1");
});

test("the nav links to the panel", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Meu painel" })
    .click();
  await expect(page).toHaveURL(/\/painel\/$/);
});

test("a balance is kept after reload, valued as an estimate", async ({
  page,
}) => {
  await page.goto("/painel/");
  const field = page.getByLabel("Saldo em Smiles");
  await expect(field).toHaveAttribute("inputmode", "numeric");
  await field.fill("32.000");
  await expect(page.getByTestId("kpi-miles")).toHaveText("32 mil");
  await expect(page.getByTestId("kpi-brl")).toContainText("R$");
  await expect(page.locator("#milhas")).toContainText(
    "estimativa · ainda não conferida",
  );
  await page.reload();
  await expect(page.getByLabel("Saldo em Smiles")).toHaveValue("32.000");
  await expect(page.getByTestId("kpi-miles")).toHaveText("32 mil");
});

test("invalid balances show an error and are not saved", async ({ page }) => {
  await page.goto("/painel/");
  const field = page.getByLabel("Saldo em Smiles");
  await field.fill("1000");
  await field.fill("12,5");
  await expect(page.getByText("Confira os números")).toBeVisible();
  // The last valid value is still what is stored.
  await expect(page.getByTestId("kpi-miles")).toHaveText("1 mil");
  await page.reload();
  await expect(page.getByLabel("Saldo em Smiles")).toHaveValue("1.000");
  await expect(page.getByText("Confira os números")).toBeHidden();
});

test("feeds: the chosen city is on, a switch toggles and persists", async ({
  page,
}) => {
  await page.goto("/painel/");
  const belem = page.getByRole("switch", { name: "Saindo de Belém" });
  const manaus = page.getByRole("switch", { name: "Saindo de Manaus" });
  await expect(belem).toHaveAttribute("aria-checked", "true");
  await expect(manaus).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("#feeds")).toContainText("/rss/manaus.xml");
  await manaus.click();
  await expect(manaus).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("kpi-feeds")).toHaveText("2");
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Saindo de Manaus" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    page.getByRole("switch", { name: "Saindo de Belém" }),
  ).toHaveAttribute("aria-checked", "true");
});

test("saving a post from the blog shows it in the panel after reload", async ({
  page,
}) => {
  await page.goto("/blog/");
  const save = page
    .getByRole("button", { name: /Salvar Lisboa com 60 mil milhas/ })
    .first();
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await expect(save).toContainText("Salvar");
  await save.click();
  const saved = page
    .getByRole("button", { name: /Salvar Lisboa com 60 mil milhas/ })
    .first();
  await expect(saved).toHaveAttribute("aria-pressed", "true");
  await expect(saved).toContainText("Salvar");

  await page.goto("/painel/");
  await page.reload();
  const card = page.locator("#salvos");
  await expect(
    card.getByRole("link", { name: "Lisboa com 60 mil milhas" }),
  ).toHaveAttribute("href", "/blog/lisboa-60-mil-milhas/");
  await expect(page.getByTestId("kpi-saved")).toHaveText("1");

  await card.getByRole("button", { name: /Remover dos salvos/ }).click();
  await expect(page.getByText("Nada salvo ainda")).toBeVisible();
});

test("the same item stays in sync across its save buttons", async ({
  page,
}) => {
  await page.goto("/blog/");
  const buttons = page.getByRole("button", {
    name: /Salvar Lisboa com 60 mil milhas/,
  });
  const count = await buttons.count();
  await buttons.first().click();
  await expect(
    page.getByRole("button", {
      name: /Salvar Lisboa com 60 mil milhas/,
      pressed: true,
    }),
  ).toHaveCount(count);
});

test("a post card is still one link to the post, with a button beside it", async ({
  page,
}) => {
  await page.goto("/blog/");
  const link = page
    .locator("main a[href='/blog/lisboa-60-mil-milhas/']")
    .first();
  await expect(link).toBeVisible();
  await expect(page.locator("main a button")).toHaveCount(0);
});

test("saving a destination lists it in the panel", async ({ page }) => {
  await page.goto("/destinos/");
  await page
    .getByRole("button", { name: /^Salvar / })
    .first()
    .click();
  await page.goto("/painel/");
  await page.reload();
  await expect(page.getByTestId("kpi-saved")).toHaveText("1");
  await expect(page.locator("#salvos")).toContainText("Destino");
});

test("erase needs a second click, reverts after 5 s, then restores defaults", async ({
  page,
}) => {
  await page.goto("/painel/");
  await page.getByLabel("Saldo em Smiles").fill("5000");
  await page.getByRole("switch", { name: "Saindo de Manaus" }).click();
  const erase = page.getByRole("button", { name: "Apagar meus dados" });
  await erase.click();
  const armed = page.getByRole("button", {
    name: "Clique de novo para apagar",
  });
  await expect(armed).toBeVisible();
  // Nothing was erased by the first click.
  await expect(page.getByTestId("kpi-miles")).toHaveText("5 mil");
  // After 5 s the button reverts.
  await expect(
    page.getByRole("button", { name: "Apagar meus dados" }),
  ).toBeVisible({ timeout: 8000 });

  await page.getByRole("button", { name: "Apagar meus dados" }).click();
  await page
    .getByRole("button", { name: "Clique de novo para apagar" })
    .click();
  await expect(page.getByTestId("kpi-miles")).toHaveText("0");
  await expect(page.getByLabel("Saldo em Smiles")).toHaveValue("");
  await expect(page.getByTestId("kpi-feeds")).toHaveText("1");
  await page.reload();
  await expect(page.getByLabel("Saldo em Smiles")).toHaveValue("");
  await expect(
    page.getByRole("switch", { name: "Saindo de Manaus" }),
  ).toHaveAttribute("aria-checked", "false");
});

test("blocked storage does not crash the panel", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/painel/");
  await page.getByLabel("Saldo em Smiles").fill("2000");
  await expect(page.getByTestId("kpi-miles")).toHaveText("2 mil");
  expect(errors).toEqual([]);
});

test("a huge balance is refused and does not wipe the rest of the panel", async ({
  page,
}) => {
  await page.goto("/painel/");
  await page.getByLabel("Saldo em Smiles").fill("5000");
  await page.getByRole("switch", { name: "Saindo de Manaus" }).click();
  const livelo = page.getByLabel("Saldo em Livelo");
  await livelo.fill("99999999999999999999");
  await expect(page.getByText("Confira os números")).toBeVisible();
  await livelo.fill("100.000.001");
  await expect(page.getByText("Confira os números")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Saldo em Smiles")).toHaveValue("5.000");
  await expect(page.getByLabel("Saldo em Livelo")).toHaveValue("");
  await expect(
    page.getByRole("switch", { name: "Saindo de Manaus" }),
  ).toHaveAttribute("aria-checked", "true");
});
