import { expect, test } from "@playwright/test";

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

test("the suggestion form opens a prefilled GitHub issue in a new tab", async ({
  page,
}) => {
  // Stub window.open so the test never touches the real GitHub.
  await page.addInitScript(() => {
    window.open = (url, target, features) => {
      (window as unknown as { opened: unknown[] }).opened = [
        String(url),
        target,
        features,
      ];
      return null;
    };
  });
  await page.goto("/sobre/");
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
  expect(features).toBe("noopener");
});

// The e2e build runs `next build` only (no `pagefind`), so there is no index
// and the search must say so instead of failing silently.
test("blog search falls back when the index is not published", async ({
  page,
}) => {
  await page.goto("/blog/");
  await page.getByLabel("Buscar no blog").fill("milhas");
  await expect(
    page.getByText("Busca disponível no site publicado"),
  ).toBeVisible();
});
