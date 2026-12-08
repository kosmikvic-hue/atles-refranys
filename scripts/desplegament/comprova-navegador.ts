import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import type { Browser } from "@playwright/test";
import { z } from "zod";
import { errorsMarges, FINESTRES_MARGES, mesuraMarges, RUTES_PUBLIQUES } from "./marges";
import { errorsNavegador } from "./navegador";

const PAGINES = [
  { nom: "portada", ruta: "/", mapa: false },
  { nom: "mapa", ruta: "/lloc/manresa", mapa: true },
  { nom: "fitxa", ruta: "/dita/vq-1e5e2aec15", mapa: true },
  { nom: "privacitat", ruta: "/privacitat", mapa: false },
  { nom: "donacions", ruta: "/donacions", mapa: false },
  { nom: "mapa", ruta: "/mapa", mapa: true },
] as const;
const FINESTRES = [
  { nom: "390", amplada: 390, alcada: 844, mobil: true },
  { nom: "844x390", amplada: 844, alcada: 390, mobil: true },
  { nom: "1440x900", amplada: 1440, alcada: 900, mobil: false },
] as const;
const Despectius = z.array(z.object({ id: z.string(), text: z.string() }));

const opcio = (nom: string): string | undefined => {
  const i = process.argv.indexOf(nom);
  return i === -1 ? undefined : process.argv[i + 1];
};
const url = process.argv[2];
if (url === undefined || !/^https?:\/\//.test(url)) {
  console.error("Ús: pnpm comprova:navegador <URL> [--captures <carpeta>] [--despectius <fitxer.json>]");
  process.exit(2);
}
const base = new URL(url);
const captures = opcio("--captures");
const fitxerDespectius = opcio("--despectius");
if (captures !== undefined) mkdirSync(captures, { recursive: true });

async function visita(
  navegador: Browser,
  finestra: (typeof FINESTRES)[number],
  pagina: (typeof PAGINES)[number],
) {
  const context = await navegador.newContext({
    viewport: { width: finestra.amplada, height: finestra.alcada },
    isMobile: finestra.mobil,
    hasTouch: finestra.mobil,
    locale: "ca-ES",
  });
  const page = await context.newPage();
  const errorsConsola: string[] = [];
  const avisos: string[] = [];
  const violacionsCsp: { directiva: string; bloquejat: string }[] = [];
  const errorsPagina: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errorsConsola.push(m.text());
    else if (m.type() === "warning") avisos.push(m.text());
  });
  page.on("pageerror", (e) => errorsPagina.push(e.message));
  await page.exposeFunction("registraViolacioCsp", (directiva: string, bloquejat: string) => {
    violacionsCsp.push({ directiva, bloquejat });
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const finestraAmbRegistre = window as unknown as {
        registraViolacioCsp: (d: string, b: string) => Promise<void>;
      };
      void finestraAmbRegistre.registraViolacioCsp(e.violatedDirective, e.blockedURI);
    });
  });
  const resposta = await page.goto(new URL(pagina.ruta, base).href, { waitUntil: "load" });
  const errors: string[] = [];
  const context_ = `${pagina.nom} ${finestra.nom}`;
  if (resposta?.status() !== 200)
    errors.push(`${context_}: respon ${String(resposta?.status())} en lloc de 200.`);
  let punts: string | null = null;
  if (pagina.mapa) {
    const mapa = page.locator("[data-estat]").first();
    await mapa
      .and(page.locator('[data-estat="carregat"]'))
      .waitFor({ timeout: 30_000 })
      .catch(() => undefined);
    punts = await mapa.getAttribute("data-punts-visibles");
    if ((await mapa.getAttribute("data-estat")) !== "carregat" || Number(punts ?? "0") < 1)
      errors.push(
        `${context_}: el mapa no ha carregat amb punts (data-estat i data-punts-visibles de MapaAtles).`,
      );
  } else await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.waitForTimeout(1_000);
  if (captures !== undefined)
    writeFileSync(
      join(captures, `${pagina.nom}-${finestra.nom}.png`),
      await page.screenshot({ timeout: 60_000 }),
    );
  errors.push(...errorsNavegador({ errorsConsola, violacionsCsp, errorsPagina }, context_, base));
  await context.close();
  return { pagina: context_, punts, errorsConsola, avisos, violacionsCsp, errorsPagina, errors };
}

const navegador = await chromium.launch();
const errors: string[] = [];
for (const finestra of FINESTRES)
  for (const pagina of PAGINES) {
    const resultat = await visita(navegador, finestra, pagina);
    console.log(JSON.stringify(resultat));
    errors.push(...resultat.errors);
  }

for (const finestra of FINESTRES_MARGES)
  for (const ruta of RUTES_PUBLIQUES) {
    const contextMarges = await navegador.newContext({
      viewport: { width: finestra.amplada, height: finestra.alcada },
      isMobile: true,
      hasTouch: true,
      locale: "ca-ES",
    });
    const paginaMarges = await contextMarges.newPage();
    await paginaMarges.goto(new URL(ruta.cami, base).href, { waitUntil: "load" });
    await paginaMarges.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
    const mesura = await mesuraMarges(paginaMarges);
    const errorsDeMarges = errorsMarges(mesura, `marges ${ruta.nom} ${finestra.nom}`);
    console.log(
      JSON.stringify({ marges: `${ruta.nom} ${finestra.nom}`, ...mesura, errors: errorsDeMarges.length }),
    );
    errors.push(...errorsDeMarges);
    await contextMarges.close();
  }

const context = await navegador.newContext({ locale: "ca-ES" });
const page = await context.newPage();
await page.goto(base.href, { waitUntil: "load" });
await page
  .getByRole("link", { name: /privacitat/i })
  .first()
  .click();
await page.waitForURL(/\/privacitat$/, { timeout: 15_000 }).catch(() => undefined);
if (new URL(page.url()).pathname !== "/privacitat")
  errors.push(`navegació: l'enllaç de privacitat de la portada porta a ${page.url()}.`);

if (fitxerDespectius !== undefined) {
  for (const { id, text } of Despectius.parse(JSON.parse(readFileSync(fitxerDespectius, "utf8")))) {
    const fitxa = await page.goto(new URL(`/dita/${id}`, base).href);
    const cerca = new URL("/cerca", base);
    cerca.searchParams.set("q", text);
    await page.goto(cerca.href, { waitUntil: "load" });
    const enllacos = await page.locator(`a[href$="/dita/${id}"]`).count();
    console.log(JSON.stringify({ despectiu: id, estatFitxa: fitxa?.status(), enllacosALaCerca: enllacos }));
    if (fitxa?.status() !== 404)
      errors.push(`despectiu ${id}: la fitxa respon ${String(fitxa?.status())} en lloc de 404.`);
    if (enllacos > 0) errors.push(`despectiu ${id}: la cerca l'enllaça.`);
  }
}
await context.close();
await navegador.close();

if (errors.length > 0) {
  console.error(
    `La prova amb navegador falla (${String(errors.length)} problemes):\n- ${errors.join("\n- ")}`,
  );
  process.exit(1);
}
console.log(`Prova amb navegador correcta: ${base.href}`);
