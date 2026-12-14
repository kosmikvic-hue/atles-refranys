import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { ambBd, senseErrorsDAccessibilitat } from "./suport";

const CORREU_MODERADOR = "moderacio-e2e@atles.test";
const CARPETA_CORREU = join(import.meta.dirname, "..", "..", ".local", "correu");
const AUTH_LOCAL = "http://127.0.0.1:54321/auth/v1";
const NOMES_A = "ordinador-1440";

function variable(nom: string): string {
  const valor = process.env[nom];
  if (!valor) throw new Error(`Falta ${nom}: carrega .env.local (pnpm local:entorn) abans dels e2e.`);
  return valor;
}

async function ditesSenseSignificat(quantes: number): Promise<string[]> {
  return ambBd(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `select d.id from public.dites d
        where d.publica and not exists (select 1 from public.explicacions e where e.dita_id = d.id)
        order by md5(d.id || clock_timestamp()::text) limit $1`,
      [quantes],
    );
    return rows.map((r) => r.id);
  });
}

async function preparaModerador(): Promise<void> {
  const clau = variable("SUPABASE_SERVICE_ROLE_KEY");
  const capcaleres = { apikey: clau, Authorization: `Bearer ${clau}`, "content-type": "application/json" };
  const resposta = await fetch(`${AUTH_LOCAL}/admin/users`, {
    method: "POST",
    headers: capcaleres,
    body: JSON.stringify({ email: CORREU_MODERADOR, email_confirm: true }),
  });
  expect([200, 422]).toContain(resposta.status);
  await ambBd((client) =>
    client.query(
      `insert into public.perfils (id, rol) select id, 'admin' from auth.users where email = $1
       on conflict (id) do update set rol = 'admin'`,
      [CORREU_MODERADOR],
    ),
  );
}

/** L'acceptada es queda (la xifra de la portada en cache ha de quadrar amb la base de dades); la resta s'esborra. */
async function netejaParticipacio(rebutjada: string): Promise<void> {
  await ambBd(async (client) => {
    await client.query(
      "delete from public.registre_moderacio where taula = 'explicacions' and fila_id in (select id::text from public.explicacions where dita_id = $1)",
      [rebutjada],
    );
    await client.query("delete from public.explicacions where dita_id = $1 and origen = 'usuari'", [
      rebutjada,
    ]);
    await client.query("delete from participacio.comptadors");
  });
}

async function ditesAmbSignificatALaBd(): Promise<number> {
  return ambBd(async (client) => {
    const { rows } = await client.query<{ n: string }>(
      `select count(*) as n from public.dites d where d.publica and exists (
         select 1 from public.explicacions e where e.dita_id = d.id and e.estat = 'aprovada')`,
    );
    return Number(rows[0]?.n);
  });
}

function ultimEnllacDelCorreu(despresDe: number): string | null {
  const fitxers = readdirSync(CARPETA_CORREU)
    .map((nom) => join(CARPETA_CORREU, nom))
    .filter((f) => statSync(f).mtimeMs >= despresDe)
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  for (const f of fitxers) {
    const cru = readFileSync(f, "utf8");
    if (!cru.includes(CORREU_MODERADOR)) continue;
    const text = cru.replace(/=\r?\n/g, "").replace(/=3D/gi, "=");
    const enllac = /href="([^"]+)"/.exec(text)?.[1];
    if (enllac) return enllac.replaceAll("&amp;", "&");
  }
  return null;
}

async function xifraAmbSignificat(page: Page): Promise<number> {
  await page.goto("/");
  const text = await page
    .getByRole("region", { name: "L'Atles en xifres" })
    .getByRole("listitem")
    .filter({ hasText: "dites amb significat" })
    .locator("strong")
    .textContent();
  return Number((text ?? "").replaceAll(".", ""));
}

function vigilaLaCsp(page: Page): string[] {
  const violacions: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) violacions.push(m.text());
  });
  return violacions;
}

async function senseDesbordament(page: Page): Promise<void> {
  const desborda = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(desborda, "La pàgina no pot tenir desplaçament horitzontal.").toBe(false);
}

async function enviaSignificatAmbTeclat(page: Page, dita: string, significat: string): Promise<void> {
  await page.goto(`/dita/${dita}`);
  const boto = page.getByRole("button", { name: "Aporta el significat" });
  await expect(boto).toHaveAttribute("aria-expanded", "false");
  await boto.focus();
  await page.keyboard.press("Enter");
  await expect(boto).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("textbox", { name: "Què vol dir?" })).toBeFocused();
  await page.keyboard.type(significat);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Tinc 14 anys o més")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", { timeout: 20_000 });
  await page.getByRole("button", { name: "Envia", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Hem rebut el significat" })).toBeFocused();
}

async function entraAlPanell(page: Page): Promise<void> {
  await page.goto("/panell");
  await expect(page).toHaveURL(/\/panell\/entra$/);
  const abans = Date.now() - 1000;
  await page.getByLabel("El teu correu electrònic").fill(CORREU_MODERADOR);
  await page.getByRole("button", { name: "Envia’m l’enllaç" }).click();
  await expect(page.getByRole("status")).toContainText("t’hem enviat un enllaç");
  await expect.poll(() => ultimEnllacDelCorreu(abans), { timeout: 15_000 }).not.toBeNull();
  await page.goto(ultimEnllacDelCorreu(abans) ?? "");
  await expect(page).toHaveURL(/\/panell$/);
  await expect(page.getByText(`Has entrat com a ${CORREU_MODERADOR}`)).toBeVisible();
}

test.describe("aportar el significat d'una dita", () => {
  test("el formulari s'obre amb el teclat, és accessible i no desborda", async ({ page }) => {
    const [dita] = await ditesSenseSignificat(1);
    const violacions = vigilaLaCsp(page);
    await page.goto(`/dita/${dita ?? ""}`);
    const formulari = page.getByRole("form", { name: "Aporta el significat" });
    await expect(formulari).toBeHidden();
    await page.getByRole("button", { name: "Aporta el significat" }).click();
    await expect(formulari).toBeVisible();
    await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
      timeout: 20_000,
    });
    await senseErrorsDAccessibilitat(page);
    await senseDesbordament(page);
    expect(violacions).toEqual([]);
  });

  test("els errors es diuen al costat del camp i no s'envia res", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Prova de servidor: n'hi ha prou amb un dispositiu.");
    const [dita] = await ditesSenseSignificat(1);
    await page.goto(`/dita/${dita ?? ""}`);
    await page.getByRole("button", { name: "Aporta el significat" }).click();
    await page
      .getByRole("textbox", { name: "Què vol dir?" })
      .fill("Escriu-me a nom@exemple.cat i t'ho explico tot.");
    await page.getByLabel("Tinc 14 anys o més").check();
    await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
      timeout: 20_000,
    });
    await page.getByRole("button", { name: "Envia", exact: true }).click();
    const camp = page.getByRole("textbox", { name: "Què vol dir?" });
    await expect(camp).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#significat-error")).toContainText("No hi posis correus");
    const desades = await ambBd(
      async (client) =>
        (await client.query("select 1 from public.explicacions where dita_id = $1", [dita])).rowCount,
    );
    expect(desades).toBe(0);
  });

  test("flux complet: s'envia, surt pendent al panell, s'accepta, es publica i la xifra de la portada puja; i un rebuig", async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== NOMES_A,
      "Flux de moderació: modifica la base de dades, només un dispositiu.",
    );
    test.setTimeout(120_000);
    const [acceptada, rebutjada] = await ditesSenseSignificat(2);
    if (!acceptada || !rebutjada)
      throw new Error("Calen dues dites sense significat a la base de dades local.");
    const marca = Array.from(String(Date.now()), (xifra) => "abcdefghij".charAt(Number(xifra))).join("");
    const textAccepta = `Vol dir que cal tenir paciència amb tot (prova ${marca}).`;
    const textRebutja = `Aquest significat no és bo i s'ha de rebutjar (prova ${marca}).`;
    await preparaModerador();
    try {
      const violacions = vigilaLaCsp(page);
      const ambSignificatAbans = await ditesAmbSignificatALaBd();

      await enviaSignificatAmbTeclat(page, acceptada, textAccepta);
      await enviaSignificatAmbTeclat(page, rebutjada, textRebutja);
      await page.goto(`/dita/${acceptada}`);
      await expect(page.getByText(textAccepta)).toHaveCount(0);

      await entraAlPanell(page);
      await senseErrorsDAccessibilitat(page);
      const elementAccepta = page.getByRole("listitem").filter({ hasText: textAccepta });
      const elementRebutja = page.getByRole("listitem").filter({ hasText: textRebutja });
      await expect(elementAccepta).toBeVisible();
      await expect(elementRebutja).toBeVisible();

      await elementAccepta.getByRole("button", { name: "Accepta" }).click();
      await expect(page.getByRole("status")).toContainText("Acceptat");
      await expect(elementAccepta).toHaveCount(0);
      await elementRebutja.getByRole("button", { name: "Rebutja" }).click();
      await expect(page.getByRole("status")).toContainText("Rebutjat");
      await expect(elementRebutja).toHaveCount(0);

      await page.goto(`/dita/${acceptada}`);
      await expect(page.getByText(textAccepta)).toBeVisible();
      await expect(page.getByText("Significat aportat per la comunitat")).toBeVisible();
      await expect(page.getByRole("button", { name: "Aporta el significat" })).toHaveCount(0);

      await page.goto(`/dita/${rebutjada}`);
      await expect(page.getByText(textRebutja)).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Aporta el significat" })).toBeVisible();

      expect(await xifraAmbSignificat(page)).toBe(ambSignificatAbans + 1);

      const registre = await ambBd(async (client) =>
        (
          await client.query<{ accio: string }>(
            `select accio from public.registre_moderacio r join public.explicacions e on r.fila_id = e.id::text
                where r.taula = 'explicacions' and e.dita_id = any($1) order by accio`,
            [[acceptada, rebutjada]],
          )
        ).rows.map((r) => r.accio),
      );
      expect(registre).toEqual(["accepta", "rebutja"]);
      expect(violacions).toEqual([]);
    } finally {
      await netejaParticipacio(rebutjada);
    }
  });
});

test("les pàgines públiques no posen cap galeta (no hi ha galeta de dispositiu)", async ({ request }) => {
  const [dita] = await ditesSenseSignificat(1);
  for (const ruta of ["/", `/dita/${dita ?? ""}`, "/panell/entra"]) {
    const resposta = await request.get(ruta);
    expect(resposta.headers()["set-cookie"], ruta).toBeUndefined();
  }
});

test.describe("panell intern", () => {
  test("sense sessió, porta a l'entrada; noindex i fora del mapa del lloc", async ({ page, request }) => {
    const resposta = await request.get("/panell", { maxRedirects: 0 });
    expect([303, 307, 308]).toContain(resposta.status());
    expect(resposta.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    await page.goto("/panell");
    await expect(page).toHaveURL(/\/panell\/entra$/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await senseErrorsDAccessibilitat(page);
    await senseDesbordament(page);
    const mapa = await request.get("/sitemap.xml");
    expect(await mapa.text()).not.toContain("/panell");
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).not.toMatch(/Allow:\s*\/panell/);
  });

  test("un enllaç caducat o fals no obre cap sessió", async ({ page }) => {
    await page.goto("/panell/entra/confirma?code=fals");
    await expect(page).toHaveURL(/\/panell\/entra\?error=enllac$/);
    await expect(page.getByRole("alert").filter({ hasText: "ja no funciona" })).toBeVisible();
  });
});
