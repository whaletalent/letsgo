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
  // A budget where the two origins reach different numbers of destinations,
  // so the test fails if the city is ignored.
  const prices = dests.flatMap((d) => Object.values(d.milesFrom));
  const budget = prices.find(
    (b) =>
      reachable(dests, "MAO", b).list.length !==
      reachable(dests, "BEL", b).list.length,
  );
  if (budget === undefined)
    throw new Error("data has no discriminating budget");
  const withinBEL = reachable(dests, "BEL", budget).list.length;
  const withinMAO = reachable(dests, "MAO", budget).list.length;
  expect(withinMAO).not.toBe(withinBEL);

  const word = (n: number) => `${n} ${n === 1 ? "destino" : "destinos"}`;
  await page.goto("/destinos/");
  await page.getByLabel("Milhas que você tem").fill(String(budget));
  await expect(page.getByTestId("dest-count")).toContainText(word(withinBEL));
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Belém/ })
    .click();
  await page.getByRole("button", { name: /^Manaus/ }).click();
  await expect(page.getByTestId("dest-count")).toContainText(word(withinMAO));
});

test("a fractional miles budget asks to check the numbers", async ({
  page,
}) => {
  await page.goto("/destinos/");
  await page.getByLabel("Milhas que você tem").fill("1,5");
  await expect(page.getByText("Confira os números")).toBeVisible();
});
