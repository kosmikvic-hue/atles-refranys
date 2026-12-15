import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { z } from "zod";
import type { BrowserContext, Page } from "@playwright/test";
import { ambBd, senseErrorsDAccessibilitat } from "./suport";

const CORREU_MODERADOR = "moderacio-e2e@atles.test";
const CARPETA_CORREU = join(import.meta.dirname, "..", "..", ".local", "correu");
const AUTH_LOCAL = `http://127.0.0.1:${process.env["ATLES_API_PORT"] ?? "54321"}/auth/v1`;
const NOMES_A = "ordinador-1440";
const CLOUDFLARE = "challenges.cloudflare.com";
const EVIDENCIA_TURNSTILE = join(import.meta.dirname, "..", "..", ".local", "evidencia-turnstile.json");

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

async function carregaVerificacio(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Carrega la verificació" }).click();
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", { timeout: 20_000 });
}

function vigilaCloudflare(page: Page): string[] {
  const peticions: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).hostname === CLOUDFLARE) peticions.push(r.url());
  });
  return peticions;
}

/** Observat el 14-12-2026 (claus de prova de Cloudflare): es diu a /privacitat (TURNSTILE_AL_NAVEGADOR). */
const EMMAGATZEMATGE_DE_TURNSTILE = [
  { origen: "https://challenges.cloudflare.com", localStorage: ["cf.turnstile.u"], indexedDB: [] },
];

/** Els tipus de Playwright no declaren indexedDB al resultat de storageState({ indexedDB: true }), però hi és en execució. */
const EstatDelNavegador = z.object({
  cookies: z.array(z.object({ domain: z.string(), name: z.string() })),
  origins: z.array(
    z.object({
      origin: z.string(),
      localStorage: z.array(z.object({ name: z.string() })),
      indexedDB: z.array(z.object({ name: z.string() })).default([]),
    }),
  ),
});

interface EmmagatzematgeDeMarc {
  marc: string;
  sessionStorage: string[];
  indexedDB: string[];
}

async function emmagatzematgeDelsMarcs(page: Page): Promise<EmmagatzematgeDeMarc[]> {
  return Promise.all(
    page.frames().map(async (marc) => ({
      marc: new URL(marc.url() || "about:blank").origin,
      ...(await marc.evaluate(async () => ({
        sessionStorage: Object.keys(sessionStorage),
        indexedDB: (await indexedDB.databases()).map((bd) => bd.name ?? ""),
      }))),
    })),
  );
}

async function emmagatzematge(context: BrowserContext, page: Page) {
  const estat = EstatDelNavegador.parse(await context.storageState({ indexedDB: true }));
  return {
    origens: estat.origins.map((o) => ({
      origen: o.origin,
      localStorage: o.localStorage.map((e) => e.name).sort(),
      indexedDB: o.indexedDB.map((bd) => bd.name).sort(),
    })),
    galetes: estat.cookies.map((g) => `${g.domain} ${g.name}`),
    marcs: await emmagatzematgeDelsMarcs(page),
  };
}

async function enviaSignificatAmbTeclat(page: Page, dita: string, significat: string): Promise<void> {
  await page.goto(`/dita/${dita}`);
  const boto = page.getByRole("button", { name: "Aporta el significat", exact: true });
  await boto.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Aporta el significat" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Aporta el significat" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("textbox", { name: "Què vol dir?" })).toBeFocused();
  await page.keyboard.type(significat);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("checkbox", { name: "Tinc 14 anys o més." })).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel(/He escrit aquest significat jo/)).toBeFocused();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Carrega la verificació" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", { timeout: 20_000 });
  await page.getByRole("button", { name: "Envia", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Hem rebut el significat" })).toBeFocused();
}

async function entraAlPanell(page: Page): Promise<string> {
  await page.goto("/panell");
  await expect(page).toHaveURL(/\/panell\/entra$/);
  const abans = Date.now() - 1000;
  await page.getByLabel("El teu correu electrònic").fill(CORREU_MODERADOR);
  await carregaVerificacio(page);
  await page.getByRole("button", { name: "Envia’m l’enllaç" }).click();
  await expect(page.getByRole("status")).toContainText("t’hem enviat un enllaç");
  await expect.poll(() => ultimEnllacDelCorreu(abans), { timeout: 15_000 }).not.toBeNull();
  const enllac = ultimEnllacDelCorreu(abans) ?? "";
  await page.goto(enllac);
  await expect(page).toHaveURL(/\/panell$/);
  await expect(page.getByText(`Has entrat com a ${CORREU_MODERADOR}`)).toBeVisible();
  return enllac;
}

test.describe("aportar el significat d'una dita", () => {
  test("el formulari s'obre amb el teclat, és accessible i no desborda", async ({ page }) => {
    const [dita] = await ditesSenseSignificat(1);
    const violacions = vigilaLaCsp(page);
    const cloudflare = vigilaCloudflare(page);
    await page.goto(`/dita/${dita ?? ""}`);
    const formulari = page.getByRole("form", { name: "Aporta el significat" });
    await expect(formulari).toBeHidden();
    await page.getByRole("button", { name: "Aporta el significat" }).click();
    await expect(formulari).toBeVisible();
    await expect(formulari.getByText("Protecció de dades.")).toBeVisible();
    await expect(formulari.getByRole("link", { name: /política de privacitat/ })).toHaveAttribute(
      "href",
      "/privacitat",
    );
    await senseErrorsDAccessibilitat(page);
    await senseDesbordament(page);
    expect(cloudflare, "Turnstile no es pot carregar abans del clic.").toEqual([]);
    await carregaVerificacio(page);
    expect(cloudflare.length).toBeGreaterThan(0);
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
    await page.getByRole("checkbox", { name: "Tinc 14 anys o més." }).check();
    await page.getByLabel(/He escrit aquest significat jo/).check();
    await carregaVerificacio(page);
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

  test("sense la cessió de la llicència, el servidor no desa res", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Prova de servidor: n'hi ha prou amb un dispositiu.");
    const [dita] = await ditesSenseSignificat(1);
    await page.goto(`/dita/${dita ?? ""}`);
    await page.getByRole("button", { name: "Aporta el significat" }).click();
    await page
      .getByRole("textbox", { name: "Què vol dir?" })
      .fill("Vol dir que qui matina fa farina, i prou.");
    await page.getByRole("checkbox", { name: "Tinc 14 anys o més." }).check();
    const casella = page.getByLabel(/He escrit aquest significat jo/);
    await expect(casella).toHaveAttribute("required", "");
    await casella.evaluate((e) => {
      e.removeAttribute("required");
    });
    await carregaVerificacio(page);
    await page.getByRole("button", { name: "Envia", exact: true }).click();
    await expect(page.locator("#significat-error-llicencia")).toContainText("CC BY-SA 4.0");
    const desades = await ambBd(
      async (client) =>
        (await client.query("select 1 from public.explicacions where dita_id = $1", [dita])).rowCount,
    );
    expect(desades).toBe(0);
  });

  test("Turnstile: res abans del clic; després d'enviar només queda l'entrada pròpia de Cloudflare, mirant localStorage, sessionStorage, IndexedDB i galetes de tots els orígens (evidència a .local/)", async ({
    page,
    context,
  }, info) => {
    test.skip(info.project.name !== NOMES_A, "Modifica la base de dades: només un dispositiu.");
    const [dita] = await ditesSenseSignificat(1);
    if (!dita) throw new Error("Cal una dita sense significat.");
    try {
      await page.goto(`/dita/${dita}`);
      await page.getByRole("button", { name: "Aporta el significat" }).click();
      const abans = await emmagatzematge(context, page);
      await page
        .getByRole("textbox", { name: "Què vol dir?" })
        .fill("Vol dir que cal anar a poc a poc per arribar.");
      await page.getByRole("checkbox", { name: "Tinc 14 anys o més." }).check();
      await page.getByLabel(/He escrit aquest significat jo/).check();
      await carregaVerificacio(page);
      const ambGiny = await emmagatzematge(context, page);
      await page.getByRole("button", { name: "Envia", exact: true }).click();
      await expect(page.getByRole("status").filter({ hasText: "Hem rebut el significat" })).toBeVisible();
      const despres = await emmagatzematge(context, page);
      await page.goto("/");
      const portada = await emmagatzematge(context, page);
      mkdirSync(join(EVIDENCIA_TURNSTILE, ".."), { recursive: true });
      writeFileSync(
        EVIDENCIA_TURNSTILE,
        JSON.stringify(
          {
            data: new Date().toISOString(),
            claus: "de prova de Cloudflare",
            abans,
            ambGiny,
            despres,
            portada,
          },
          null,
          2,
        ),
      );
      expect(abans.origens, "Abans del clic no hi pot haver res.").toEqual([]);
      expect(abans.galetes).toEqual([]);
      const sensePropi = (marcs: EmmagatzematgeDeMarc[]) => marcs.filter((m) => m.marc !== "null");
      for (const moment of [abans, ambGiny, despres, portada]) {
        expect(moment.galetes, `Galetes: vegeu ${EVIDENCIA_TURNSTILE}`).toEqual([]);
        for (const marc of sensePropi(moment.marcs)) {
          expect(marc.sessionStorage, `sessionStorage de ${marc.marc}: vegeu ${EVIDENCIA_TURNSTILE}`).toEqual(
            [],
          );
          expect(marc.indexedDB, `IndexedDB de ${marc.marc}: vegeu ${EVIDENCIA_TURNSTILE}`).toEqual([]);
        }
      }
      for (const moment of [despres, portada]) {
        expect(
          moment.origens,
          `Emmagatzematge després d'enviar diferent del que diu /privacitat: vegeu ${EVIDENCIA_TURNSTILE}`,
        ).toEqual(EMMAGATZEMATGE_DE_TURNSTILE);
      }
    } finally {
      await ambBd((client) =>
        client.query("delete from public.explicacions where dita_id = $1 and origen = 'usuari'", [dita]),
      );
    }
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

      const enllac = await entraAlPanell(page);
      const galetes = (await page.context().cookies()).map((g) => g.name);
      expect(galetes).toContain("__Host-atles-panell");
      expect(galetes).not.toContain("__Host-atles-panell-refresc");
      const altra = await page
        .context()
        .browser()
        ?.newContext({ baseURL: new URL(page.url()).origin });
      if (!altra) throw new Error("No s'ha pogut obrir un context nou.");
      const gastat = await altra.newPage();
      await gastat.goto(enllac);
      await expect(gastat).toHaveURL(/\/panell\/entra\?error=enllac(?:#.*)?$/);
      await expect(gastat.getByRole("alert").filter({ hasText: "ja no funciona" })).toBeVisible();
      expect((await altra.cookies()).map((g) => g.name)).not.toContain("__Host-atles-panell");
      await altra.close();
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

async function netejaJoTambe(dita: string): Promise<void> {
  await ambBd(async (client) => {
    await client.query(
      "delete from public.registre_moderacio where taula = 'jo_tambe_ho_dic' and fila_id in (select id::text from public.jo_tambe_ho_dic where dita_id = $1)",
      [dita],
    );
    await client.query("delete from public.jo_tambe_ho_dic where dita_id = $1", [dita]);
    await client.query("delete from participacio.comptadors");
  });
}

async function joTambeALaBd(dita: string): Promise<{ estat: string; slug: string }[]> {
  return ambBd(
    async (client) =>
      (
        await client.query<{ estat: string; slug: string }>(
          `select j.estat, p.slug from public.jo_tambe_ho_dic j join public.poblacions p on p.id = j.poblacio_id
          where j.dita_id = $1 order by j.id`,
          [dita],
        )
      ).rows,
  );
}

const GRUP_PARTICIPA = "Participa en aquest refrany";

async function obreJoTambe(page: Page, dita: string) {
  await page.goto(`/dita/${dita}`);
  await page
    .getByRole("group", { name: GRUP_PARTICIPA })
    .getByRole("button", { name: "Jo també ho dic" })
    .click();
  return page.getByRole("form", { name: "Jo també ho dic" });
}

test.describe("«Jo també ho dic» amb el poble", () => {
  test("flux complet: es tria el poble de la llista, surt pendent al panell, s'accepta i compta a la fitxa", async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== NOMES_A,
      "Flux de moderació: modifica la base de dades, només un dispositiu.",
    );
    test.setTimeout(120_000);
    const [dita] = await ditesSenseSignificat(1);
    if (!dita) throw new Error("Cal una dita a la base de dades local.");
    await preparaModerador();
    try {
      const violacions = vigilaLaCsp(page);
      const formulari = await obreJoTambe(page, dita);
      const poble = formulari.getByLabel("On el dius?");
      await poble.fill("vic");
      await expect(formulari.locator('datalist option[value="Vic (Osona)"]')).toHaveCount(1);
      await poble.fill("Vic (Osona)");
      await expect(formulari.getByText("Poble triat: Vic (Osona).")).toBeVisible();
      await expect(formulari.getByLabel("Tinc 14 anys o més")).toHaveCount(0);
      await formulari.getByLabel(/Accepto que aquesta dada/).check();
      await senseErrorsDAccessibilitat(page);
      await carregaVerificacio(page);
      await formulari.getByRole("button", { name: "Envia", exact: true }).click();
      await expect(
        page.getByRole("status").filter({ hasText: "el teu poble sortirà al mapa" }),
      ).toBeFocused();
      expect(await joTambeALaBd(dita)).toEqual([{ estat: "pendent", slug: "vic" }]);
      await page.goto(`/dita/${dita}`);
      await expect(page.locator('[data-bloc="recompte"]')).toContainText("0 persones de la comunitat");

      await entraAlPanell(page);
      const cua = page.locator('[data-cua="jo_tambe"]');
      const element = cua.getByRole("listitem").filter({ hasText: "Vic (Osona)" });
      await expect(element).toHaveCount(1);
      await senseErrorsDAccessibilitat(page);
      await element.getByRole("button", { name: "Accepta" }).click();
      await expect(page.getByRole("status")).toContainText("Acceptat");
      await expect(cua.getByRole("listitem")).toHaveCount(0);
      expect(await joTambeALaBd(dita)).toEqual([{ estat: "aprovada", slug: "vic" }]);

      await page.goto(`/dita/${dita}`);
      await expect(page.locator('[data-bloc="recompte"]')).toContainText("1 persona de la comunitat");
      expect(violacions).toEqual([]);
    } finally {
      await netejaJoTambe(dita);
    }
  });

  test("sense triar el poble de la llista, el servidor no desa res", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Modifica la base de dades, només un dispositiu.");
    const [dita] = await ditesSenseSignificat(1);
    if (!dita) throw new Error("Cal una dita a la base de dades local.");
    try {
      const formulari = await obreJoTambe(page, dita);
      await formulari.getByLabel("On el dius?").fill("Vic");
      await expect(formulari.getByLabel("Tinc 14 anys o més")).toHaveCount(0);
      await formulari.getByLabel(/Accepto que aquesta dada/).check();
      await carregaVerificacio(page);
      await formulari.getByRole("button", { name: "Envia", exact: true }).click();
      await expect(formulari.getByText("Tria el poble de la llista que surt mentre escrius.")).toBeVisible();
      await expect(formulari.getByLabel("On el dius?")).toHaveAttribute("aria-invalid", "true");
      expect(await joTambeALaBd(dita)).toEqual([]);
    } finally {
      await netejaJoTambe(dita);
    }
  });
});

async function netejaAportacions(textos: readonly string[]): Promise<void> {
  await ambBd(async (client) => {
    await client.query(
      "delete from public.registre_moderacio where taula = 'aportacions' and fila_id in (select id::text from public.aportacions where text_proposat = any($1))",
      [textos],
    );
    await client.query("delete from public.aportacions where text_proposat = any($1)", [textos]);
    await client.query("delete from public.dites where origen = 'usuari' and text = any($1)", [textos]);
    await client.query("delete from participacio.comptadors");
  });
}

function marcaDeProva(): string {
  return Array.from(String(Date.now()), (xifra) => "abcdefghij".charAt(Number(xifra))).join("");
}

async function triaVic(formulari: ReturnType<Page["getByRole"]>, etiqueta: string | RegExp): Promise<void> {
  const poble = formulari.getByLabel(etiqueta);
  await poble.fill("vic");
  await expect(formulari.locator('datalist option[value="Vic (Osona)"]')).toHaveCount(1);
  await poble.fill("Vic (Osona)");
  await expect(formulari.getByText("Poble triat: Vic (Osona).")).toBeVisible();
}

test.describe("«Proposa una variant»", () => {
  test("flux complet: s'envia amb el poble, s'accepta al panell i surt com a variant amb la font de la comunitat", async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== NOMES_A,
      "Flux de moderació: modifica la base de dades, només un dispositiu.",
    );
    test.setTimeout(120_000);
    const [dita] = await ditesSenseSignificat(1);
    if (!dita) throw new Error("Cal una dita a la base de dades local.");
    const text = `Qui no vol pols que no vagi a l'era de prova ${marcaDeProva()}`;
    await preparaModerador();
    try {
      const violacions = vigilaLaCsp(page);
      await page.goto(`/dita/${dita}`);
      await page
        .getByRole("group", { name: GRUP_PARTICIPA })
        .getByRole("button", { name: "Proposa una variant" })
        .click();
      const formulari = page.getByRole("form", { name: "Proposa una variant" });
      await formulari.getByLabel("Com ho dius tu?").fill(text);
      await triaVic(formulari, "On es diu així? (opcional)");
      await formulari.getByLabel("Tinc 14 anys o més").check();
      await formulari.getByLabel(/És una forma que conec/).check();
      await senseErrorsDAccessibilitat(page);
      await carregaVerificacio(page);
      await formulari.getByRole("button", { name: "Envia", exact: true }).click();
      await expect(page.getByRole("status").filter({ hasText: "Revisarem la variant" })).toBeFocused();

      await entraAlPanell(page);
      const element = page.locator('[data-cua="aportacio"]').getByRole("listitem").filter({ hasText: text });
      await expect(element).toContainText("Vic (Osona)");
      await element.getByRole("button", { name: "Accepta" }).click();
      await expect(page.getByRole("status")).toContainText("Acceptat");
      await expect(element).toHaveCount(0);

      await page.goto(`/dita/${dita}`);
      const enllac = page.locator('[data-bloc="variants"]').getByRole("link", { name: text });
      await expect(enllac).toBeVisible();
      await enllac.click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(text);
      await expect(page.getByText("Font: aportació anònima de la comunitat")).toBeVisible();
      await senseErrorsDAccessibilitat(page);
      expect(violacions).toEqual([]);
    } finally {
      await netejaAportacions([text]);
    }
  });

  test("una forma que ja és a l'Atles no es desa", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Modifica la base de dades, només un dispositiu.");
    const [dita] = await ditesSenseSignificat(1);
    if (!dita) throw new Error("Cal una dita a la base de dades local.");
    await page.goto(`/dita/${dita}`);
    const existent = (await page.getByRole("heading", { level: 1 }).textContent()) ?? "";
    try {
      await page
        .getByRole("group", { name: GRUP_PARTICIPA })
        .getByRole("button", { name: "Proposa una variant" })
        .click();
      const formulari = page.getByRole("form", { name: "Proposa una variant" });
      await formulari.getByLabel("Com ho dius tu?").fill(existent.toUpperCase());
      await formulari.getByLabel("Tinc 14 anys o més").check();
      await formulari.getByLabel(/És una forma que conec/).check();
      await carregaVerificacio(page);
      await formulari.getByRole("button", { name: "Envia", exact: true }).click();
      await expect(formulari.getByText("Aquesta forma ja és a l’Atles.")).toBeVisible();
      expect(
        await ambBd(
          async (c) =>
            (await c.query("select 1 from public.aportacions where dita_id = $1", [dita])).rowCount,
        ),
      ).toBe(0);
    } finally {
      await netejaAportacions([existent.toUpperCase()]);
    }
  });
});

test.describe("«Aporta un refrany nou»", () => {
  test("flux complet: s'envia des de /aporta, s'accepta al panell, té fitxa pròpia i surt a la cerca", async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== NOMES_A,
      "Flux de moderació: modifica la base de dades, només un dispositiu.",
    );
    test.setTimeout(120_000);
    const marca = marcaDeProva();
    const text = `Refrany nou de prova ${marca}, qui l'ha fet que el desfaci`;
    await preparaModerador();
    try {
      const violacions = vigilaLaCsp(page);
      await page.goto(`/cerca?q=${marca}`);
      await page.getByRole("link", { name: "Aporta aquest refrany" }).click();
      await expect(page).toHaveURL(/\/aporta\?text=/);
      const formulari = page.getByRole("form", { name: "Aporta un refrany nou" });
      await expect(formulari.getByLabel("Quin refrany vols afegir?")).toHaveValue(marca);
      await formulari.getByLabel("Quin refrany vols afegir?").fill(text);
      await triaVic(formulari, "On es diu? (opcional)");
      await formulari.getByLabel("Tinc 14 anys o més").check();
      await formulari.getByLabel(/És un refrany que conec/).check();
      await senseErrorsDAccessibilitat(page);
      await carregaVerificacio(page);
      await formulari.getByRole("button", { name: "Envia", exact: true }).click();
      await expect(page.getByRole("status").filter({ hasText: "Revisarem el refrany" })).toBeFocused();

      await entraAlPanell(page);
      const element = page.locator('[data-cua="aportacio"]').getByRole("listitem").filter({ hasText: text });
      await expect(element).toContainText("Refrany nou");
      await expect(element).toContainText("Vic (Osona)");
      await element.getByRole("button", { name: "Accepta" }).click();
      await expect(page.getByRole("status")).toContainText("Acceptat");

      const id = await ambBd(
        async (c) =>
          (
            await c.query<{ id: string }>(
              "select id from public.dites where text = $1 and origen = 'usuari'",
              [text],
            )
          ).rows[0]?.id ?? "",
      );
      expect(id).toMatch(/^us-[0-9a-f]{12}$/);
      await page.goto(`/cerca?q=${marca}`);
      await page.getByRole("link", { name: text }).click();
      await expect(page).toHaveURL(`/dita/${id}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(text);
      await expect(page.getByText("Font: aportació anònima de la comunitat")).toBeVisible();
      await senseErrorsDAccessibilitat(page);
      expect(violacions).toEqual([]);
    } finally {
      await netejaAportacions([text]);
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

  test("el panell no es desa a cap memòria cau", async ({ request }) => {
    for (const ruta of ["/panell", "/panell/entra", "/panell/entra/confirma?code=fals"]) {
      const resposta = await request.get(ruta, { maxRedirects: 0 });
      expect(resposta.headers()["cache-control"], ruta).toContain("no-store");
    }
  });

  test("una petició d'enllaç amb un Origin fals es rebutja i no envia cap correu", async ({ page }, info) => {
    test.skip(info.project.name !== NOMES_A, "Prova de servidor: n'hi ha prou amb un dispositiu.");
    await preparaModerador();
    await page.goto("/panell/entra");
    await page.getByLabel("El teu correu electrònic").fill(CORREU_MODERADOR);
    await carregaVerificacio(page);
    const abans = Date.now() - 1000;
    let resposta = 0;
    await page.route("**/panell/entra", async (ruta) => {
      if (ruta.request().method() !== "POST") return ruta.continue();
      const r = await ruta.fetch({
        headers: { ...ruta.request().headers(), origin: "https://atacant.example" },
      });
      resposta = r.status();
      return ruta.fulfill({ response: r });
    });
    await page.getByRole("button", { name: "Envia’m l’enllaç" }).click();
    await expect.poll(() => resposta).toBeGreaterThanOrEqual(400);
    expect(ultimEnllacDelCorreu(abans)).toBeNull();
  });

  test("un enllaç caducat o fals no obre cap sessió", async ({ page }) => {
    await page.goto("/panell/entra/confirma?code=fals");
    await expect(page).toHaveURL(/\/panell\/entra\?error=enllac$/);
    await expect(page.getByRole("alert").filter({ hasText: "ja no funciona" })).toBeVisible();
  });
});
