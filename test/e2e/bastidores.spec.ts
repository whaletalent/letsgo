import { expect, test } from "@playwright/test";

// The e2e build is offline (LETSGO_OFFLINE=1), so the board shows the sample
// pitches and the PR list shows its fallback.
test.describe("/bastidores/", () => {
  test("renders the heading, the repo history fallback and the cost note", async ({
    page,
  }) => {
    await page.goto("/bastidores/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Quatro agentes escrevem. Uma pessoa aprova.",
    );
    await expect(page.getByText("Automações sem IA")).toBeVisible();
    await expect(
      page.getByText("Ainda não medido — os números entram depois"),
    ).toBeVisible();
    await expect(
      page.getByText("Não deu para carregar o histórico"),
    ).toBeVisible();
  });

  test("approving a demo pitch moves it to Em revisão and Recomeçar restores", async ({
    page,
  }) => {
    await page.goto("/bastidores/");
    const pitches = page.getByRole("region", { name: "Pautas propostas" });
    const review = page.getByRole("region", { name: "Em revisão" });
    const log = page.getByRole("log", { name: "Registro do fluxo" });
    await expect(log).toHaveAttribute("aria-live", "polite");
    await expect(pitches.getByRole("listitem")).toHaveCount(3);
    await expect(review.getByRole("listitem")).toHaveCount(0);

    const title = "Quanto custa uma semana em Bonito";
    await pitches
      .getByRole("listitem")
      .filter({ hasText: title })
      .getByRole("button", { name: "Aprovar pauta" })
      .click();
    await expect(pitches.getByRole("listitem")).toHaveCount(2);
    await expect(review.getByRole("listitem")).toHaveCount(1);
    await expect(review).toContainText(title);
    await expect(log).toContainText("Etiqueta aprovada em exemplo 1");

    await review.getByRole("button", { name: "Fazer merge" }).click();
    await expect(
      page.getByRole("region", { name: "Publicados" }),
    ).toContainText(title);
    await expect(log).toContainText("Merge feito");

    await page.getByRole("button", { name: "Recomeçar" }).click();
    await expect(pitches.getByRole("listitem")).toHaveCount(3);
    await expect(review.getByRole("listitem")).toHaveCount(0);
    await expect(log).toContainText("Quadro de volta ao começo.");
    await expect(log).not.toContainText("Etiqueta aprovada");
  });

  test("agent tabs follow the arrow keys, Home and End", async ({ page }) => {
    await page.goto("/bastidores/");
    const tabs = page
      .getByRole("tablist", { name: "Agentes" })
      .getByRole("tab");
    await expect(tabs).toHaveCount(4);
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
    await tabs.nth(0).focus();

    await page.keyboard.press("ArrowDown");
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(page.getByRole("tabpanel")).toContainText("redator.md");

    await page.keyboard.press("End");
    await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowUp");
    await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Home");
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
  });

  test("the panel shows the model and pt-BR limits from the agent config, never the tools", async ({
    page,
  }) => {
    await page.goto("/bastidores/");
    await expect(page.getByTestId("agent-model")).toHaveText("Sonnet");
    await expect(page.getByTestId("agent-cannot")).toContainText(
      "Publicar ou etiquetar qualquer coisa no GitHub",
    );
    await expect(page.getByTestId("agent-cannot")).toContainText(
      "garantido: token só de leitura",
    );
    await expect(page.locator("main")).not.toContainText("WebSearch");
    await expect(page.locator("main")).not.toContainText("Bash(");
  });

  test("says the promo rail is published without human review", async ({
    page,
  }) => {
    await page.goto("/bastidores/");
    await expect(page.locator("main")).toContainText("Promoções da semana");
    await expect(page.locator("main")).toContainText("sem revisão humana");
  });
});
