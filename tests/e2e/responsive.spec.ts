import { expect, test } from "@playwright/test";
import { esperaElMapa } from "./suport";

const PAGINES = [
  { nom: "inici", ruta: "/" },
  { nom: "donacions", ruta: "/donacions" },
  { nom: "cerca", ruta: "/cerca?q=pages" },
  { nom: "fitxa", ruta: "/dita/vq-1e5e2aec15" },
  { nom: "poble", ruta: "/lloc/manresa" },
] as const;

for (const pagina of PAGINES) {
  test(`${pagina.nom}: sense desplaçament horitzontal`, async ({ page }) => {
    await page.goto(pagina.ruta);
    if ((await page.locator("[data-estat]").count()) > 0) await esperaElMapa(page);
    const mides = await page.evaluate(() => ({
      contingut: document.documentElement.scrollWidth,
      pantalla: document.documentElement.clientWidth,
    }));
    expect(
      mides.contingut,
      `La pàgina fa ${String(mides.contingut)} px d'ample i la pantalla ${String(mides.pantalla)} px: hi ha un element que sobresurt. Fes-lo fluid (max-width, minmax, flex-wrap) amb els tokens.`,
    ).toBeLessThanOrEqual(mides.pantalla);
  });
}

test("la cerca funciona amb el dit (tàctil) i amb el ratolí", async ({ page, browserName }) => {
  expect(browserName).toBe("chromium");
  await page.goto("/cerca");
  const camp = page.getByRole("searchbox");
  await camp.tap();
  await camp.fill("ferrer de tibi perde");
  await page.getByRole("button", { name: "Cerca" }).tap();
  await expect(
    page.getByRole("link", { name: "El ferrer de Tibi, ferrant ferrant perdé l'ofici." }),
  ).toBeVisible();

  await page.goto("/cerca");
  await page.getByRole("searchbox").click();
  await page.keyboard.type("pages");
  await page.getByRole("button", { name: "Cerca" }).click();
  await expect(page.getByRole("main").getByRole("link", { name: /pagès/i }).first()).toBeVisible();
});
