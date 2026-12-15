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
    const fitxaHoritzontal = pagina.nom === "fitxa" && testInfo.project.name === MOBIL_HORITZONTAL;

    if (!fitxaHoritzontal)
      expect(
        proporcio,
        `El mapa fa el ${(proporcio * 100).toFixed(1)} % de l'alçada de la pantalla (${String(finestra.width)}×${String(finestra.height)}) i n'ha de fer com a mínim el ${String(minima * 100)} % (${classe}). Augmenta --map-height o --map-height-desktop als tokens; no rebaixis la prova.`,
      ).toBeGreaterThanOrEqual(minima - 0.005);
    const capcalera = await page.locator("header").boundingBox();
    const marcExterior = await page.locator("[data-estat]").first().boundingBox();
    const vora = (marcExterior?.height ?? 0) - caixa.height;
    const sobreMapa = fitxaHoritzontal ? (marcExterior?.y ?? 0) - (capcalera?.height ?? 0) : 0;
    const sostre = finestra.height - (capcalera?.height ?? 0) - sobreMapa - vora;
    const minim = Math.min(minimRem, sostre);
    expect(
      caixa.height,
      `El mapa fa ${caixa.height.toFixed(0)} px d'alt i el mínim és ${minim.toFixed(0)} px (20 rem = ${minimRem.toFixed(0)} px; sostre = pantalla − capçalera − marc = ${sostre.toFixed(0)} px).`,
    ).toBeGreaterThanOrEqual(minim - 1);

    expect(
      (capcalera?.height ?? 0) + (marcExterior?.height ?? 0),
      "La capçalera i el mapa sencer han de cabre junts a l'alçada visible (sostre en svh).",
    ).toBeLessThanOrEqual(finestra.height + 1);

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

const MOBIL_HORITZONTAL = "mobil-horitzontal-844";
const MOBILS = ["mobil-390", MOBIL_HORITZONTAL];

/*
  Excepció (Estrateg, 7-12-2026, 22.36): al mòbil horitzontal, a la fitxa, el mapa SENCER ha de cabre a la
  primera pantalla juntament amb el títol i les pestanyes, encara que baixi de la proporció del 65 % i de
  20 rem. La substitueix la prova «el mapa sencer cap a la primera pantalla», més avall.
*/

test("fitxa: al mòbil, el mapa comença a veure's en obrir la pàgina, sense desplaçar-se", async ({
  page,
}, testInfo) => {
  test.skip(!MOBILS.includes(testInfo.project.name), "Només s'aplica al mòbil (vertical i horitzontal).");
  await page.goto("/dita/vq-1e5e2aec15");
  await esperaElMapa(page);
  const mapa = await page.locator("[data-estat] > div").first().boundingBox();
  const finestra = page.viewportSize();
  if (!mapa || !finestra) throw new Error("No s'ha pogut mesurar el mapa.");
  expect(
    mapa.y,
    `La part superior del mapa és a ${mapa.y.toFixed(0)} px i la pantalla fa ${String(finestra.height)} px d'alt. Redueix el contingut de sobre (ordre: títol, recompte, pestanyes, mapa).`,
  ).toBeLessThan(finestra.height);
});

test("fitxa: ordre dels blocs (ruta, títol, recompte, participació, mapa amb llista, temes, «Què vol dir?», variants)", async ({
  page,
}) => {
  await page.goto("/dita/vq-1e5e2aec15");
  await esperaElMapa(page);
  const ordre = await page.evaluate(() =>
    [...document.querySelectorAll("[data-bloc]")].map((e) => e.getAttribute("data-bloc")),
  );
  expect(ordre).toEqual([
    "ruta",
    "titol",
    "recompte",
    "participa",
    "mapa",
    "temes",
    "explicacio",
    "variants",
  ]);

  const posicio = async (selector: string) => {
    const caixa = await page.locator(selector).first().boundingBox();
    if (!caixa) throw new Error(`No trobo ${selector}`);
    return caixa;
  };
  const titol = await posicio('[data-bloc="titol"]');
  const recompte = await posicio('[data-bloc="recompte"]');
  const mapa = await posicio("[data-estat]");
  const llista = await posicio("[data-llista-llocs]");
  const ruta = await posicio('[data-bloc="ruta"]');
  const participa = await posicio('[data-bloc="participa"]');
  const navegacio = await posicio('[data-bloc="temes"]');
  const explicacio = await posicio('[data-bloc="explicacio"]');
  expect(ruta.y + ruta.height).toBeLessThanOrEqual(titol.y + 1);
  expect(titol.y).toBeLessThan(recompte.y);
  expect(participa.y).toBeLessThan(mapa.y);
  expect(recompte.y).toBeLessThan(mapa.y);
  expect(mapa.y).toBeLessThanOrEqual(llista.y);
  expect(Math.max(mapa.y + mapa.height, llista.y + llista.height)).toBeLessThanOrEqual(navegacio.y + 1);
  expect(navegacio.y + navegacio.height).toBeLessThanOrEqual(explicacio.y + 1);
});

test("fitxa: al mòbil horitzontal, el mapa sencer cap a la primera pantalla", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobil-horitzontal-844", "Només al mòbil horitzontal (844×390).");
  await page.goto("/dita/vq-1e5e2aec15");
  await esperaElMapa(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const marc = await page.locator("[data-estat]").first().boundingBox();
  const finestra = page.viewportSize();
  if (!marc || !finestra) throw new Error("No s'ha pogut mesurar el mapa.");
  const inferior = marc.y + marc.height;
  expect(
    inferior,
    `La part inferior del mapa (amb el marc) és a ${inferior.toFixed(0)} px i la pantalla fa ${String(finestra.height)} px d'alt. Fes més compactes el títol i les pestanyes (tokens --atles-fitxa-* del bloc «mòbil en horitzontal» de base.css) o revisa --atles-fitxa-sobre-mapa si el títol o el recompte ocupen més línies.`,
  ).toBeLessThanOrEqual(finestra.height + 1);
  expect(marc.y).toBeGreaterThan(0);
});
