import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { MISSATGE_EXIT } from "@/domini/participacio";
import { ambBd, senseErrorsDAccessibilitat } from "./suport";

const marcaDeProva = () => Array.from(String(Date.now()), (x) => "abcdefghij".charAt(Number(x))).join("");

const NOMES_A = "ordinador-1440";
const GRUP = "Participa en aquest refrany";
const CAPTURES = "/workspace/atles-refranys/captures/interficie-2026-12-15";
const ERROR_POBLE = "de la llista que surt mentre escrius.";

async function dita(): Promise<string> {
  const id = await ambBd(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      "select id from public.dites where publica order by id limit 1",
    );
    return rows[0]?.id;
  });
  if (!id) throw new Error("Cal alguna dita publicada (pnpm dades:importa).");
  return id;
}

async function neteja(id: string, marca: string): Promise<void> {
  await ambBd(async (client) => {
    await client.query("delete from public.jo_tambe_ho_dic where dita_id = $1", [id]);
    await client.query("delete from public.aportacions where text_proposat like $1 or dita_id = $2", [
      `%${marca}%`,
      id,
    ]);
  });
}

async function verifica(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Verifica que ets humà" }).click();
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", { timeout: 20_000 });
}

async function triaVic(form: Locator, etiqueta: string | RegExp): Promise<void> {
  const camp = form.getByLabel(etiqueta);
  await camp.fill("vic");
  await expect(form.locator('datalist option[value="Vic (Osona)"]')).toHaveCount(1);
  await camp.fill("Vic (Osona)");
  await expect(form.getByText("Poble triat: Vic (Osona).")).toBeVisible();
}

async function obre(page: Page, id: string, boto: string): Promise<Locator> {
  await page.goto(`/dita/${id}`);
  await page.getByRole("group", { name: GRUP }).getByRole("button", { name: boto }).click();
  return page.getByRole("form", { name: boto });
}

async function comprovaExit(page: Page, titol: string): Promise<void> {
  const targeta = page.locator('[data-estat="gracies"]');
  await expect(targeta).toHaveAttribute("role", "status");
  await expect(targeta).toHaveText(MISSATGE_EXIT);
  await expect(targeta).toBeFocused();
  await expect(page.getByRole("form", { name: titol })).toHaveCount(0);
  await senseErrorsDAccessibilitat(page);
}

async function captura(page: Page, nom: string): Promise<void> {
  if (page.viewportSize()?.width !== 1440) return;
  mkdirSync(CAPTURES, { recursive: true });
  for (const ample of [1440, 360]) {
    await page.setViewportSize({ width: ample, height: ample === 360 ? 740 : 900 });
    await page.locator('[data-estat="gracies"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(CAPTURES, `exit-${ample}-${nom}.png`) });
  }
}

test.describe("èxit: targeta de gràcies, focus i formulari substituït", () => {
  test("«Jo també ho dic»", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Desa a la base de dades, només un dispositiu.");
    const id = await dita();
    try {
      const form = await obre(page, id, "Jo també ho dic");
      await triaVic(form, "On el dius?");
      await form.getByLabel(/Accepto que aquesta dada/).check();
      await verifica(page);
      await form.getByRole("button", { name: "Envia", exact: true }).click();
      await comprovaExit(page, "Jo també ho dic");
      await captura(page, "jo-tambe");
    } finally {
      await neteja(id, "mai-no-hi-es");
    }
  });

  test("«Proposa una variant»", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Desa a la base de dades, només un dispositiu.");
    const id = await dita();
    const marca = `exitvariant${marcaDeProva()}`;
    try {
      const form = await obre(page, id, "Proposa una variant");
      await form.getByLabel("Com ho dius tu?").fill(`Qui dia passa any empeny ${marca}`);
      await form.getByRole("checkbox", { name: "Tinc 14 anys o més." }).check();
      await form.getByLabel(/És una forma que conec/).check();
      await verifica(page);
      await form.getByRole("button", { name: "Envia", exact: true }).click();
      await comprovaExit(page, "Proposa una variant");
    } finally {
      await neteja(id, marca);
    }
  });

  test("«Aporta un refrany nou»", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Desa a la base de dades, només un dispositiu.");
    const marca = `exitrefrany${marcaDeProva()}`;
    try {
      await page.goto("/aporta");
      const form = page.getByRole("form", { name: "Aporta un refrany nou" });
      await form.getByLabel("Quin refrany vols afegir?").fill(`A poc a poc ${marca} es va lluny`);
      await form.getByRole("checkbox", { name: "Tinc 14 anys o més." }).check();
      await form.getByLabel(/És un refrany que conec/).check();
      await verifica(page);
      await form.getByRole("button", { name: "Envia", exact: true }).click();
      await comprovaExit(page, "Aporta un refrany nou");
    } finally {
      await neteja("cap", marca);
    }
  });
});

test.describe("error: els camps es mantenen i surt una alerta", () => {
  test("«Jo també ho dic» amb un poble sense triar", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Només un dispositiu.");
    const id = await dita();
    const form = await obre(page, id, "Jo també ho dic");
    await form.getByLabel("On el dius?").fill("Vic");
    await form.getByLabel(/Accepto que aquesta dada/).check();
    await verifica(page);
    await form.getByRole("button", { name: "Envia", exact: true }).click();
    const alerta = form.getByRole("alert").filter({ hasText: ERROR_POBLE });
    await expect(alerta).toBeVisible();
    await expect(form.getByLabel("On el dius?")).toHaveValue("Vic");
    await expect(form.getByLabel(/Accepto que aquesta dada/)).toBeChecked();
    await expect(page.locator('[data-estat="gracies"]')).toHaveCount(0);
    await senseErrorsDAccessibilitat(page);
  });

  test("«Proposa una variant» amb un poble sense triar", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Només un dispositiu.");
    const id = await dita();
    const form = await obre(page, id, "Proposa una variant");
    const text = "Una variant de prova que no es desa";
    await form.getByLabel("Com ho dius tu?").fill(text);
    await form.getByLabel("On es diu així? (opcional)").fill("Vic");
    await form.getByRole("checkbox", { name: "Tinc 14 anys o més." }).check();
    await form.getByLabel(/És una forma que conec/).check();
    await verifica(page);
    await form.getByRole("button", { name: "Envia", exact: true }).click();
    await expect(form.getByRole("alert").filter({ hasText: ERROR_POBLE })).toBeVisible();
    await expect(form.getByLabel("Com ho dius tu?")).toHaveValue(text);
    await expect(form.getByLabel("On es diu així? (opcional)")).toHaveValue("Vic");
    await expect(form.getByRole("checkbox", { name: "Tinc 14 anys o més." })).toBeChecked();
    await senseErrorsDAccessibilitat(page);
  });

  test("«Aporta un refrany nou» amb un poble sense triar", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Només un dispositiu.");
    await page.goto("/aporta");
    const form = page.getByRole("form", { name: "Aporta un refrany nou" });
    const text = "Un refrany de prova que no es desa";
    await form.getByLabel("Quin refrany vols afegir?").fill(text);
    await form.getByLabel("On es diu? (opcional)").fill("Vic");
    await form.getByRole("checkbox", { name: "Tinc 14 anys o més." }).check();
    await form.getByLabel(/És un refrany que conec/).check();
    await verifica(page);
    await form.getByRole("button", { name: "Envia", exact: true }).click();
    await expect(form.getByRole("alert").filter({ hasText: ERROR_POBLE })).toBeVisible();
    await expect(form.getByLabel("Quin refrany vols afegir?")).toHaveValue(text);
    await expect(form.getByLabel("On es diu? (opcional)")).toHaveValue("Vic");
    await senseErrorsDAccessibilitat(page);
  });
});
