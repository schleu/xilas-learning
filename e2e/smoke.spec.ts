import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Smoke /login", () => {
  test("exibe formulario de login por nickname e alterna para cadastro", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(page.getByLabel("Nickname")).toBeVisible();
    await expect(page.getByLabel("Senha", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();

    await page.getByRole("button", { name: "Cadastre-se" }).click();
    await expect(
      page.getByRole("button", { name: "Criar conta" }),
    ).toBeVisible();
    await expect(page.getByText(/sem e-mail/i)).toBeVisible();
  });

  test("atualiza o titulo da aba por rota e exibe 404 para rotas inexistentes", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page).toHaveTitle(/Entrar.*Xilas Learning/i);

    await page.goto("/rota-inexistente-xyz");
    await expect(page.getByText(/Erro 404/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Página não encontrada/i }),
    ).toBeVisible();
    await expect(page).toHaveTitle(/Página não encontrada.*Xilas Learning/i);
  });

  test("nao possui violacoes graves de acessibilidade em /login", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Nickname")).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();

    const serious = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(serious).toEqual([]);
  });
});
