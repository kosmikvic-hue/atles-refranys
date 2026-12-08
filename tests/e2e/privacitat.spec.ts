import { expect, test } from "@playwright/test";

test("B4: la ruta /privacitat respon 200 i mostra l'avís d'esborrany", async ({ page }) => {
  const resposta = await page.goto("/privacitat");
  expect(resposta?.status(), "La ruta /privacitat ha de respondre 200 (revisió P1, B4).").toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacitat i galetes");
  await expect(page.getByRole("note")).toContainText("Esborrany pendent de revisió.");
});

test("B4: el peu enllaça a /privacitat", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: "Privacitat i galetes" }),
  ).toHaveAttribute("href", "/privacitat");
});

test("la pàgina de privacitat precisa que el lloc no té formulari de registre, encara que l'autenticació de Supabase tingui el registre obert", async ({
  page,
}) => {
  await page.goto("/privacitat");
  const seccio = page.getByRole("main");
  await expect(seccio).toContainText("no té cap formulari de registre ni d’inici de sessió");
  await expect(seccio).toContainText("El servei d’autenticació de Supabase té el registre obert");
  await expect(seccio).not.toContainText("el lloc no té registre");
});

test("la privacitat explica PayPal com a tercer i que l'Atles no rep dades de pagament", async ({ page }) => {
  await page.goto("/privacitat");
  const seccio = page.getByRole("main");
  await expect(seccio).toContainText(
    "s’obre PayPal, que tracta les teves dades segons la seva pròpia política",
  );
  await expect(seccio).toContainText("L’Atles no rep ni desa cap dada de pagament");
});
