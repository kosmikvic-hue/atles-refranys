import { expect, test } from "@playwright/test";

test("B4: la ruta /privacitat respon 200 i no mostra cap avís d'esborrany", async ({ page }) => {
  const resposta = await page.goto("/privacitat");
  expect(resposta?.status(), "La ruta /privacitat ha de respondre 200 (revisió P1, B4).").toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacitat i galetes");
  await expect(page.getByRole("note")).toHaveCount(0);
});

test("B4: el peu enllaça a /privacitat", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: "Privacitat i galetes" }),
  ).toHaveAttribute("href", "/privacitat");
});

test("la privacitat segueix el text de l'Advocat Tecnològic (14-12-2026): responsable, registre tancat, Turnstile darrere d'un clic i sense galeta de refresc", async ({
  page,
}) => {
  await page.goto("/privacitat");
  const seccio = page.getByRole("main");
  await expect(seccio).toContainText(
    "és un projecte de l’Associació KOSMIK, que és la responsable del tractament",
  );
  await expect(seccio).toContainText("autenticació de Supabase; el registre és tancat");
  await expect(seccio).toContainText("Abans de prémer-lo, el lloc no fa cap petició a Cloudflare");
  await expect(seccio).toContainText("No hi ha galeta de refresc");
  await expect(seccio).not.toContainText("__Host-atles-panell-refresc");
  await expect(seccio.getByRole("link", { name: /CC BY-SA 4.0/ })).toHaveAttribute(
    "href",
    "https://creativecommons.org/licenses/by-sa/4.0/deed.ca",
  );
});

test("la privacitat explica PayPal com a tercer i que l'Atles no rep dades de pagament", async ({ page }) => {
  await page.goto("/privacitat");
  const seccio = page.getByRole("main");
  await expect(seccio).toContainText(
    "s’obre PayPal, que tracta les teves dades segons la seva pròpia política",
  );
  await expect(seccio).toContainText("L’Atles no rep ni desa cap dada de pagament");
});
