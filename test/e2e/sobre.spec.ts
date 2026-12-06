import { expect, test, type Page } from "@playwright/test";

test("/sobre/ renders the heading, the privacy notice and the FAQ", async ({
  page,
}) => {
  await page.goto("/sobre/");
  await expect(
    page.getByRole("heading", { level: 1, name: /feito em público/ }),
  ).toBeVisible();
  await expect(page.getByText("Sem upload de comprovante")).toBeVisible();
  const first = page.locator("details").first();
  await expect(first).not.toHaveAttribute("open", "");
  await first.locator("summary").click();
  await expect(first).toHaveAttribute("open", "");
});

// Stub window.open so the tests never touch the real GitHub. `tab` is what
// the stub returns: null is a blocked pop-up.
const stubOpen = (page: Page, tab: "null" | "tab") =>
  page.addInitScript((tab) => {
    window.open = (url, target, features) => {
      (window as unknown as { opened: unknown[] }).opened = [
        String(url),
        target,
        features,
      ];
      return tab === "null" ? null : ({ opener: window } as Window);
    };
  }, tab);

test("the suggestion form opens a prefilled GitHub issue in a new tab", async ({
  page,
}) => {
  await stubOpen(page, "tab");
  await page.goto("/sobre/");
  await expect(
    page.getByRole("heading", { level: 2, name: "Sugira uma pauta." }),
  ).toBeVisible();
  await page.getByLabel("A pergunta").fill("Dá para ir a Santiago?");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Abrir issue no GitHub" }).click();
  const [url, target, features] = await page.evaluate(
    () => (window as unknown as { opened: string[] }).opened,
  );
  expect(url).toContain("github.com/whaletalent/letsgo/issues/new");
  const p = new URL(url).searchParams;
  expect(p.get("labels")).toBe("sugestao-leitor");
  expect(p.get("tipo")).toBe("pauta");
  expect(p.get("pergunta")).toBe("Dá para ir a Santiago?");
  expect(target).toBe("_blank");
  expect(features).toBeUndefined();
  await expect(page.getByRole("status")).toContainText("O GitHub abriu");
});

test("a blocked pop-up shows the issue link instead", async ({ page }) => {
  await stubOpen(page, "null");
  await page.goto("/sobre/");
  const group = page.getByRole("group", { name: "Tipo de sugestão" });
  await group.getByRole("button", { name: "Correção" }).click();
  await expect(
    page.getByRole("heading", { level: 2, name: "Aponte uma correção." }),
  ).toBeVisible();
  await page.getByLabel("Página").fill("/blog/x/");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Abrir issue no GitHub" }).click();
  const status = page.getByRole("status");
  await expect(status).not.toContainText("O GitHub abriu");
  const link = status.getByRole("link", { name: /Abra a issue/ });
  await expect(link).toHaveAttribute(
    "href",
    /^https:\/\/github\.com\/whaletalent\/letsgo\/issues\/new\?/,
  );
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("blog search finds words inside articles and links to them", async ({
  page,
}) => {
  await page.goto("/blog/");
  await page.getByLabel("Buscar no blog").fill("milheiro");
  const result = page
    .locator("[aria-live='polite']")
    .getByRole("link", { name: /Lisboa com 60 mil milhas/ });
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/blog\/lisboa-60-mil-milhas\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Lisboa com 60 mil milhas",
  );
});

// Pagefind is in the e2e build, so the fallback is exercised by making the
// index unreachable, as on `npm run dev` where no index exists.
test("blog search falls back when the index is not published", async ({
  page,
}) => {
  await page.route("**/pagefind/**", (route) => route.abort());
  await page.goto("/blog/");
  await page.getByLabel("Buscar no blog").fill("milhas");
  await expect(
    page.getByText("Busca disponível no site publicado"),
  ).toBeVisible();
});
