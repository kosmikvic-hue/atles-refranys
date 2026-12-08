import { expect, test } from "@playwright/test";
import {
  errorsMarges,
  FINESTRES_MARGES,
  mesuraMarges,
  RUTES_PUBLIQUES,
} from "../../scripts/desplegament/marges";
import { DISPOSITIUS } from "./dispositius";
import { esperaElMapa } from "./suport";

const PROJECTE_UNIC = DISPOSITIUS[0]?.nom;

for (const finestra of FINESTRES_MARGES) {
  test.describe(`finestra ${finestra.nom}`, () => {
    test.use({ viewport: { width: finestra.amplada, height: finestra.alcada }, isMobile: true });
    for (const ruta of RUTES_PUBLIQUES) {
      test(`${ruta.nom}: sense desbordament i amb marges iguals`, async ({ page }, testInfo) => {
        test.skip(
          testInfo.project.name !== PROJECTE_UNIC,
          "Les finestres es defineixen aquí: n'hi ha prou amb un projecte.",
        );
        await page.goto(ruta.cami);
        if ((await page.locator("[data-estat]").count()) > 0) await esperaElMapa(page);
        expect(errorsMarges(await mesuraMarges(page), `${ruta.nom} ${finestra.nom}`)).toEqual([]);
      });
    }
  });
}
