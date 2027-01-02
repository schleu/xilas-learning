import type { Page } from "@playwright/test";

export const E2E_USER = {
  nickname: "e2e_user",
  password: "SenhaE2E123!",
};

export async function loginWithNickname(
  page: Page,
  nickname: string = E2E_USER.nickname,
  password: string = E2E_USER.password,
): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Nickname").fill(nickname);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((url) => url.pathname === "/");
}
