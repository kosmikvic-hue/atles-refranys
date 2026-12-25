import { expect, test } from "@playwright/test";
import { esperaElMapa, senseErrorsDAccessibilitat } from "./suport";

const FITXA = "/dita/vq-1e5e2aec15";

test("cerca: sense accents i atribució a Viquidites", async ({ page }) => {
  await page.goto("/cerca");
  await expect(page.locator("html")).toHaveAttribute("lang", "ca");
  await expect(page.getByRole("heading", { level: 1, name: "Cerca dites i refranys" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Viquidites");
  await expect(page.getByRole("contentinfo")).toContainText("CC BY-SA 4.0");
  await senseErrorsDAccessibilitat(page);
  await page.getByRole("searchbox").fill("ferrer de tibi perde");
  await page.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/\/cerca\?q=/);
  await expect(
    page.getByRole("link", { name: "El ferrer de Tibi, ferrant ferrant perdé l'ofici." }),
  ).toBeVisible();
});

test("cerca: resultats amb accents a partir d'un text sense accents", async ({ page }) => {
  await page.goto("/cerca?q=pages");
  await expect(page.getByRole("main").getByRole("link", { name: /pagès/i }).first()).toBeVisible();
  await senseErrorsDAccessibilitat(page);
});

test("fitxa: mapa gran, llista de llocs i font", async ({ page }, testInfo) => {
  await page.goto(FITXA);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "El ferrer de Tibi, ferrant ferrant perdé l'ofici.",
  );
  await esperaElMapa(page);
  const mapa = page.locator("[data-estat] > div").first();
  const caixa = await mapa.boundingBox();
  const finestra = page.viewportSize();
  // Al mòbil horitzontal la fitxa no exigeix el 65 %: el mapa sencer ha de cabre a la primera pantalla
  // (Estrateg, 7-12-2026, 22.36). Ho comprova «fitxa: al mòbil horitzontal, el mapa sencer cap…».
  if (testInfo.project.name !== "mobil-horitzontal-844") {
    expect(caixa && finestra ? caixa.height / finestra.height : 0).toBeGreaterThanOrEqual(0.6);
  }
  await expect(page.getByRole("link", { name: /^On es diu \(/ })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Alcoi" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("CC BY-SA 4.0");
  await senseErrorsDAccessibilitat(page);
});

test("poble: mapa i dites de les dues capes", async ({ page }) => {
  await page.goto("/lloc/manresa");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Manresa");
  await esperaElMapa(page);
  await expect(page.locator('main a[href^="/dita/"]').first()).toBeVisible();
  await senseErrorsDAccessibilitat(page);
});

test("una fitxa inexistent dona 404", async ({ page }) => {
  const resposta = await page.goto("/dita/vq-0000000000");
  expect(resposta?.status()).toBe(404);
});
