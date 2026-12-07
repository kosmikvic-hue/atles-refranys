import { expect, test } from "@playwright/test";
import { PROPORCIO_MINIMA } from "./dispositius";
import { esperaElMapa } from "./suport";

const PAGINES = [
  { nom: "fitxa", ruta: "/dita/vq-1e5e2aec15" },
  { nom: "poble", ruta: "/lloc/manresa" },
] as const;

for (const pagina of PAGINES) {
  test(`${pagina.nom}: el mapa és gran i la llista de llocs és visible`, async ({ page }, testInfo) => {
    const classe = testInfo.project.metadata["midaDelMapa"] as "mobil" | "ordinador";
    await page.goto(pagina.ruta);
    await esperaElMapa(page);

    const marc = page.locator("[data-estat] > div").first();
    const caixa = await marc.boundingBox();
    const finestra = page.viewportSize();
    if (!caixa || !finestra) throw new Error("No s'ha pogut mesurar el mapa.");

    const minimRem = await page.evaluate(() => {
      const arrel = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      const valor = getComputedStyle(document.documentElement).getPropertyValue("--map-min-height").trim();
      const nombre = Number.parseFloat(valor);
      return valor.endsWith("rem") ? nombre * arrel : nombre;
    });
    const proporcio = caixa.height / finestra.height;
    const minima = PROPORCIO_MINIMA[classe];

    expect(
      proporcio,
      `El mapa fa el ${(proporcio * 100).toFixed(1)} % de l'alçada de la pantalla (${String(finestra.width)}×${String(finestra.height)}) i n'ha de fer com a mínim el ${String(minima * 100)} % (${classe}). Augmenta --map-height o --map-height-desktop als tokens; no rebaixis la prova.`,
    ).toBeGreaterThanOrEqual(minima - 0.005);
    expect(
      caixa.height,
      `El mapa fa ${caixa.height.toFixed(0)} px d'alt i el mínim és --map-min-height (${minimRem.toFixed(0)} px, 20 rem).`,
    ).toBeGreaterThanOrEqual(minimRem - 1);

    const llista = page.locator("[data-llista-llocs]");
    await expect(llista, "La llista de llocs ha de ser visible sense cap clic.").toBeVisible();
    if (classe === "ordinador") {
      const costat = await llista.boundingBox();
      expect(costat?.x ?? 0, "A l'ordinador la llista ha d'anar al costat del mapa.").toBeGreaterThanOrEqual(
        caixa.x + caixa.width - 1,
      );
    } else {
      const costat = await llista.boundingBox();
      expect(costat?.y ?? 0, "Al mòbil la llista ha d'anar just a sota del mapa.").toBeGreaterThanOrEqual(
        caixa.y + caixa.height - 1,
      );
    }
  });
}
