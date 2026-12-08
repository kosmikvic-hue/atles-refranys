import { expect, test } from "@playwright/test";
import { PARAGRAF_BENVINGUDA, TITOL_BENVINGUDA } from "../../src/domini/benvinguda";
import { enllacPaypalValid, VARIABLE_ENLLAC_PAYPAL } from "../../src/domini/donacions";
import { senseErrorsDAccessibilitat } from "./suport";

const PAGINES_AMB_TARGETA = [
  "/",
  "/cerca?q=pages",
  "/donacions",
  "/privacitat",
  "/lloc/manresa",
  "/dita/vq-1e5e2aec15",
  "/aquesta-ruta-no-existeix",
];

test("la benvinguda porta el text exacte, el logotip i els dos botons, sense cap pantalla que bloquegi", async ({
  page,
}) => {
  await page.goto("/");
  const benvinguda = page.getByRole("region", { name: TITOL_BENVINGUDA });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITOL_BENVINGUDA);
  await expect(benvinguda.getByText(PARAGRAF_BENVINGUDA, { exact: true })).toBeVisible();
  await expect(benvinguda.locator('img[src="/marca/simbol-clar.svg"]')).toBeVisible();
  await expect(benvinguda.getByRole("link", { name: "Cerca un refrany" })).toHaveAttribute("href", "/cerca");
  await expect(benvinguda.getByRole("link", { name: "Explora el mapa" })).toHaveAttribute(
    "href",
    /^\/lloc\/[a-z0-9-]+$/,
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await senseErrorsDAccessibilitat(page);
});

test("«Explora el mapa» porta a una pàgina amb mapa i «Cerca un refrany» a la cerca", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Explora el mapa" }).click();
  await expect(page).toHaveURL(/\/lloc\//);
  await expect(page.locator("[data-estat]")).toHaveCount(1);
  await page.goBack();
  await page.getByRole("link", { name: "Cerca un refrany" }).click();
  await expect(page).toHaveURL(/\/cerca$/);
  await expect(page.getByRole("searchbox")).toBeVisible();
});

test("el menú porta a /donacions", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Donacions" }).click();
  await expect(page).toHaveURL(/\/donacions$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Donacions");
  await senseErrorsDAccessibilitat(page);
});

test("/donacions: PayPal (enllaç o marcador segons la variable) i Bitcoin i Lightning com a «properament»", async ({
  page,
}) => {
  await page.goto("/donacions");
  const paypal = enllacPaypalValid(process.env[VARIABLE_ENLLAC_PAYPAL]);
  if (paypal === null) {
    await expect(page.locator("[data-paypal-pendent]")).toContainText(VARIABLE_ENLLAC_PAYPAL);
    await expect(page.locator("[data-enllac-paypal]")).toHaveCount(0);
  } else {
    const enllac = page.locator("[data-enllac-paypal]");
    await expect(enllac).toHaveAttribute("href", paypal);
    await expect(enllac).toHaveAttribute("target", "_blank");
    await expect(enllac).toHaveAttribute("rel", "noopener noreferrer");
    await expect(page.locator("script[src*='paypal']")).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { name: "Bitcoin i Lightning" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Properament.");
  await expect(page.getByRole("main")).not.toContainText(/\b(bc1|lnbc|lnurl)/i);
});

for (const ruta of PAGINES_AMB_TARGETA) {
  test(`${ruta}: la targeta de donació és abans del peu`, async ({ page }) => {
    await page.goto(ruta);
    const targeta = page.getByRole("region", { name: "Ajuda l'Atles a créixer" });
    const boto = targeta.getByRole("link", { name: "Fes una donació a l'Atles" });
    await expect(boto).toHaveAttribute("href", "/donacions");
    await expect(boto).toBeVisible();
    const caixaTargeta = await targeta.boundingBox();
    const caixaPeu = await page.getByRole("contentinfo").boundingBox();
    expect(caixaTargeta && caixaPeu ? caixaTargeta.y + caixaTargeta.height <= caixaPeu.y : false).toBe(true);
  });
}
