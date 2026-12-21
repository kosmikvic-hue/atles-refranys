import { expect, test } from "@playwright/test";
import { DISPOSITIUS } from "./dispositius";

const PROJECTE_UNIC = DISPOSITIUS[0]?.nom;
const AMPLADES = [320, 360] as const;
const AMPLADA_MINIMA_TURNSTILE = 300;

for (const amplada of AMPLADES) {
  test.describe(`Turnstile i autocompletat a ${String(amplada)} px`, () => {
    test.use({ viewport: { width: amplada, height: 800 }, isMobile: true });

    test("el giny de Turnstile a /aporta té amplada suficient i no es retalla", async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== PROJECTE_UNIC, "Finestra fixa: n'hi ha prou amb un projecte.");
      await page.goto("/aporta");
      await page.getByRole("button", { name: "Verifica que ets humà" }).click();
      const contenidor = page.locator("[data-turnstile]");
      await expect(contenidor).toBeVisible();
      const caixa = await contenidor.boundingBox();
      expect(caixa, "El contenidor de Turnstile ha de tenir caixa.").not.toBeNull();
      expect(
        caixa?.width ?? 0,
        `A ${String(amplada)} px el contenidor de Turnstile fa menys de 300 px i es retallaria.`,
      ).toBeGreaterThanOrEqual(AMPLADA_MINIMA_TURNSTILE);
      const desbordament = await page.evaluate(() => ({
        contingut: document.documentElement.scrollWidth,
        pantalla: document.documentElement.clientWidth,
      }));
      expect(desbordament.contingut).toBeLessThanOrEqual(desbordament.pantalla);
    });

    for (const nomBoto of ["Jo també ho dic", "Proposa una variant"] as const) {
      test(`el giny de Turnstile al diàleg «${nomBoto}» té amplada suficient i no es retalla`, async ({
        page,
      }, testInfo) => {
        test.skip(testInfo.project.name !== PROJECTE_UNIC, "Finestra fixa: n'hi ha prou amb un projecte.");
        await page.goto("/dita/vq-1e5e2aec15");
        await page.getByRole("button", { name: nomBoto }).first().click();
        const dialeg = page.locator("dialog[open]");
        await expect(dialeg).toBeVisible();
        await dialeg.getByRole("button", { name: "Verifica que ets humà" }).click();
        const contenidor = dialeg.locator("[data-turnstile]");
        await expect(contenidor).toBeVisible();
        const caixa = await contenidor.boundingBox();
        const caixaDialeg = await dialeg.boundingBox();
        expect(caixa).not.toBeNull();
        expect(caixaDialeg).not.toBeNull();
        expect(
          caixa?.width ?? 0,
          `A ${String(amplada)} px el contenidor de Turnstile dins el diàleg fa menys de 300 px.`,
        ).toBeGreaterThanOrEqual(AMPLADA_MINIMA_TURNSTILE);
        if (caixa && caixaDialeg) {
          expect(caixa.x + caixa.width).toBeLessThanOrEqual(caixaDialeg.x + caixaDialeg.width + 1);
        }
        const desbordament = await page.evaluate(() => ({
          contingut: document.documentElement.scrollWidth,
          pantalla: document.documentElement.clientWidth,
        }));
        expect(desbordament.contingut).toBeLessThanOrEqual(desbordament.pantalla);
      });
    }
  });
}

test("l'autocompletat de poblacions troba l'Alguer i el distingeix de s'Alguer", async ({ page }) => {
  await page.goto("/aporta");
  const camp = page.getByLabel("On es diu? (opcional)");
  await camp.fill("Alguer");
  const opcions = page.locator("#refrany-poble-opcions option");
  await expect(opcions.first()).toHaveAttribute("value", "L'Alguer (Sardenya)");
  const valors = await opcions.evaluateAll((els) => els.map((e) => e.getAttribute("value")));
  expect(valors).toContain("L'Alguer (Sardenya)");
  expect(valors.some((v) => v !== null && v.startsWith("S'Alguer (Palamós"))).toBe(true);

  await camp.fill("L’Alguer");
  await expect(opcions.first()).toHaveAttribute("value", "L'Alguer (Sardenya)");
  await camp.fill("Alghero");
  await expect(opcions.first()).toHaveAttribute("value", "L'Alguer (Sardenya)");
  await camp.fill("L'Alguer (Sardenya)");
  await expect(page.locator("[data-poble-triat]")).toHaveAttribute("data-poble-triat", "si");
});
