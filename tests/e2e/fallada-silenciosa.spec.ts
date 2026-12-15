import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
const MISSATGE_FALLADA =
  "No hem pogut enviar la teva aportació. Comprova la connexió, recarrega la pàgina i torna-hi.";

const NOMES_A = "ordinador-1440";

async function ompleRefrany(page: Page): Promise<void> {
  await page.goto("/aporta");
  const form = page.getByRole("form", { name: "Aporta un refrany nou" });
  await form
    .getByLabel(/refrany/i)
    .first()
    .fill("Qui sembra vents cull tempestes de prova");
  await form.locator('input[name="edat"]').check();
  await form.locator('input[name="llicencia"]').check();
}

async function trencaEnviament(page: Page, mode: "xarxa" | "accio" | "servidor"): Promise<void> {
  await page.route("**/aporta", async (route) => {
    const req = route.request();
    if (req.method() !== "POST") return route.continue();
    if (mode === "xarxa") return route.abort("failed");
    if (mode === "servidor") return route.fulfill({ status: 500, body: "error" });
    return route.continue({ headers: { ...req.headers(), "next-action": "0".repeat(42) } });
  });
}

for (const mode of ["xarxa", "accio", "servidor"] as const) {
  test("fallada " + mode + ": surt una alerta en català i el formulari es manté", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Només un dispositiu.");
    await ompleRefrany(page);
    await trencaEnviament(page, mode);
    const form = page.getByRole("form", { name: "Aporta un refrany nou" });
    await form.getByRole("button", { name: "Envia", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: MISSATGE_FALLADA })).toBeVisible();
    await expect(form).toBeVisible();
    await expect(form.getByLabel(/refrany/i).first()).toHaveValue("Qui sembra vents cull tempestes de prova");
    await expect(page.getByText("This page couldn’t load")).toHaveCount(0);
  });
}

test.describe("sense JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("el formulari avisa que cal JavaScript en lloc de fallar en silenci", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Només un dispositiu.");
    await page.goto("/aporta");
    await expect(
      page.getByRole("alert").filter({ hasText: "cal tenir el JavaScript activat" }),
    ).toBeVisible();
  });
});
