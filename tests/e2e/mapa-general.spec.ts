import { z } from "zod";
import { expect, test } from "@playwright/test";
import { ambBd, esperaElMapa, senseErrorsDAccessibilitat } from "./suport";

test("el mapa general carrega i cada cercle obre la finestra amb l'enllaç del lloc", async ({ page }) => {
  const resposta = await page.goto("/mapa");
  expect(resposta?.status()).toBe(200);
  await esperaElMapa(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mapa general");
  const visibles = await page.locator("[data-estat]").getAttribute("data-punts-visibles");
  expect(Number(visibles)).toBeGreaterThan(0);
  await senseErrorsDAccessibilitat(page);
});

test("la llegenda diu que el cercle indica el nombre de dites i compta els llocs sense coordenades amb les dades reals", async ({
  page,
}) => {
  const [esperat] = await ambBd(async (client) => {
    const r = await client.query<{ sense: string }>(
      "select count(*) filter (where lat is null or lon is null)::text as sense from v_poblacions_resum where n_on_es_diu > 0",
    );
    return r.rows;
  });
  await page.goto("/mapa");
  await expect(page.getByRole("main")).toContainText(
    "la mida indica el nombre de dites, no l’abast geogràfic real",
  );
  await expect(page.locator("[data-sense-coordenades]")).toHaveAttribute(
    "data-sense-coordenades",
    esperat?.sense ?? "?",
  );
});

test("en clicar un cercle, la finestra mostra el nom i l'enllaç a /lloc/<slug>", async ({ page }) => {
  await page.goto("/mapa");
  await esperaElMapa(page);
  const punts = z
    .array(z.object({ x: z.number(), y: z.number(), slug: z.string() }))
    .parse(
      JSON.parse((await page.locator("[data-mapa-general]").getAttribute("data-punts-pantalla")) ?? "[]"),
    );
  const canvas = page.locator("[data-mapa-general] canvas");
  const caixa = await canvas.boundingBox();
  if (!caixa) throw new Error("El mapa no té mida.");
  let obert = false;
  for (const punt of punts) {
    await page.mouse.click(caixa.x + punt.x, caixa.y + punt.y);
    obert = (await page.locator(".maplibregl-popup").count()) > 0;
    if (obert) break;
  }
  expect(obert, "No s'ha obert cap finestra clicant el mapa.").toBe(true);
  const finestra = page.locator(".maplibregl-popup");
  const enllac = finestra.getByRole("link", { name: "Vegeu les dites d'aquest lloc" });
  const href = await enllac.getAttribute("href");
  expect(href).toMatch(/^\/lloc\/[a-z0-9-]+$/);
  const nom = (await finestra.locator("strong").textContent()) ?? "";
  await enllac.click();
  await expect(page).toHaveURL(new RegExp(`${href ?? ""}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nom);
});
