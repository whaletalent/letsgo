import { expect, test } from "@playwright/test";
import { reachable } from "../../src/lib/calc/budget";
import { getDestinations } from "../../src/lib/data";

test.use({ viewport: { width: 1440, height: 900 } });

const dests = [...getDestinations()];

test("region and miles budget filters update the count", async ({ page }) => {
  await page.goto("/destinos/");
  const count = page.getByTestId("dest-count");
  await expect(count).toContainText(`${dests.length} destinos`);

  await page
    .getByRole("group", { name: "Região" })
    .getByRole("button", { name: "Europa" })
    .click();
  const europe = dests.filter((d) => d.region === "Europa");
  await expect(count).toContainText(
    `${europe.length} ${europe.length === 1 ? "destino" : "destinos"}`,
  );

  await page
    .getByRole("group", { name: "Região" })
    .getByRole("button", { name: "Todos" })
    .click();
  await page.getByLabel("Milhas que você tem").fill("20.000");
  const within = reachable(dests, "BEL", 20000).list.length;
  await expect(count).toContainText(
    `${within} ${within === 1 ? "destino" : "destinos"}`,
  );
  await expect(page.getByRole("list", { name: "Destinos" })).toContainText(
    "milhas",
  );
});

test("destination costs are labelled as estimates", async ({ page }) => {
  await page.goto("/destinos/");
  const first = page
    .getByRole("list", { name: "Destinos" })
    .getByRole("listitem")
    .first();
  await expect(first).toContainText("estimativa");
});

test("impossible filters show the empty state, and Limpar filtros recovers", async ({
  page,
}) => {
  await page.goto("/destinos/");
  await page.getByLabel("Milhas que você tem").fill("1");
  await expect(
    page.getByText("Nenhum destino cabe nesse filtro."),
  ).toBeVisible();
  await expect(page.getByTestId("dest-count")).toContainText("0 destinos");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByTestId("dest-count")).toContainText(
    `${dests.length} destinos`,
  );
});

test("the budget uses the origin city chosen in the nav", async ({ page }) => {
  await page.goto("/destinos/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Belém/ })
    .click();
  await page.getByRole("button", { name: /^Manaus/ }).click();
  await page.getByLabel("Milhas que você tem").fill("20.000");
  const within = reachable(dests, "MAO", 20000).list.length;
  await expect(page.getByTestId("dest-count")).toContainText(
    `${within} ${within === 1 ? "destino" : "destinos"}`,
  );
});
