import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import type { Page } from "@playwright/test";

const BASE = process.env["BASE_URL"] ?? "http://127.0.0.1:3000";
const DESTI = process.argv[2] ?? join(process.cwd(), ".local", "captures");

const PANTALLES = [
  { nom: "inici", ruta: "/" },
  { nom: "cerca", ruta: "/cerca?q=pages" },
  { nom: "fitxa", ruta: "/dita/vq-1e5e2aec15" },
  { nom: "poble", ruta: "/lloc/manresa" },
] as const;
import { DISPOSITIUS } from "../../tests/e2e/dispositius";

const FINESTRES = DISPOSITIUS.map((d) => ({ nom: d.nom, amplada: d.amplada, alcada: d.alcada }));

async function esperaElMapa(page: Page): Promise<void> {
  if ((await page.locator("[data-estat]").count()) === 0) return;
  await page.locator('[data-estat="carregat"]').first().waitFor({ timeout: 30_000 });
}

async function capturaSencera(page: Page, amplada: number, alcada: number): Promise<Buffer> {
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const trossos: { dalt: number; png: string }[] = [];
  for (let y = 0; y < total; y += alcada) {
    const dalt = Math.max(0, Math.min(y, total - alcada));
    await page.evaluate((d) => {
      window.scrollTo(0, d);
    }, dalt);
    trossos.push({ dalt, png: (await page.screenshot()).toString("base64") });
  }
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const llenc = await page.context().newPage();
  await llenc.setViewportSize({ width: amplada, height: alcada });
  const imatges = trossos
    .map(
      (t) =>
        `<img style="position:absolute;left:0;top:${String(t.dalt)}px" src="data:image/png;base64,${t.png}">`,
    )
    .join("");
  await llenc.setContent(
    `<body style="margin:0"><div style="position:relative;height:${String(total)}px">${imatges}</div></body>`,
  );
  const imatge = await llenc.screenshot({ fullPage: true });
  await llenc.close();
  return imatge;
}

mkdirSync(DESTI, { recursive: true });
const navegador = await chromium.launch();
for (const { nom: dispositiu, amplada, alcada } of FINESTRES) {
  const context = await navegador.newContext({
    viewport: { width: amplada, height: alcada },
    locale: "ca-ES",
    hasTouch: true,
  });
  const page = await context.newPage();
  for (const p of PANTALLES) {
    await page.goto(BASE + p.ruta);
    await esperaElMapa(page);
    const nom = `${p.nom}-${dispositiu}`;
    await page.screenshot({ path: join(DESTI, `${nom}.png`) });
    writeFileSync(join(DESTI, `${nom}-sencera.png`), await capturaSencera(page, amplada, alcada));
    console.log(`Desades: ${nom}.png i ${nom}-sencera.png`);
  }
  await context.close();
}
await navegador.close();
