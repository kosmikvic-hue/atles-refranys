import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RUTES_PUBLIQUES } from "../../scripts/desplegament/marges";

const ARREL = join(import.meta.dirname, "..", "..");
const llegeix = (cami: string): string => readFileSync(join(ARREL, cami), "utf8");
const toml = llegeix("netlify.toml");
const valor = (clau: string): string | undefined =>
  new RegExp(`^\\s*${clau}\\s*=\\s*"([^"]*)"`, "m").exec(toml)?.[1];

describe("netlify.toml", () => {
  it("compila amb pnpm build i publica la sortida de Next.js", () => {
    expect(valor("command"), "netlify.toml ha de compilar amb «pnpm build».").toBe("pnpm build");
    expect(
      valor("publish"),
      "netlify.toml ha de publicar «.next» (adaptador de Next.js); mai «.» ni cap carpeta amb fitxers font.",
    ).toBe(".next");
  });

  it("Node i pnpm coincideixen amb .nvmrc i packageManager (els mateixos que la CI)", () => {
    const paquet = JSON.parse(llegeix("package.json")) as { packageManager: string };
    expect(valor("NODE_VERSION"), "NODE_VERSION de netlify.toml ha de ser el de .nvmrc.").toBe(
      llegeix(".nvmrc").trim(),
    );
    expect(valor("PNPM_VERSION"), "PNPM_VERSION de netlify.toml ha de ser el de packageManager.").toBe(
      paquet.packageManager.replace(/^pnpm@/, ""),
    );
  });

  it("l'adaptador oficial de Next.js està fixat al paquet i activat a netlify.toml", () => {
    const paquet = JSON.parse(llegeix("package.json")) as { devDependencies: Record<string, string> };
    expect(
      paquet.devDependencies["@netlify/plugin-nextjs"],
      "Fixa l'adaptador amb una versió exacta: «pnpm add -D --save-exact @netlify/plugin-nextjs@<versió>». Sense ell, Netlify va publicar .next en brut (8-12-2026).",
    ).toMatch(/^\d+\.\d+\.\d+$/);
    expect(
      toml,
      'Afegeix a netlify.toml «[[plugins]]» amb «package = "@netlify/plugin-nextjs"»: si no, Netlify no aplica l\'adaptador en pujar un zip i publica .next en brut (8-12-2026).',
    ).toMatch(/\[\[plugins\]\]\s+package\s*=\s*"@netlify\/plugin-nextjs"/);
  });

  it("no redefineix capçaleres: les posen src/proxy.ts i next.config.ts", () => {
    expect(
      toml,
      "No afegeixis [[headers]] a netlify.toml: les capçaleres de seguretat surten de src/seguretat/capcaleres.ts i es duplicarien.",
    ).not.toMatch(/\[\[headers\]\]/);
  });
});

describe("rutes públiques i prova de marges", () => {
  it("cada pàgina de src/app té una ruta a RUTES_PUBLIQUES (si n'afegeixes una, afegeix-la a scripts/desplegament/marges.ts)", () => {
    const patrons = readdirSync(join(ARREL, "src", "app"), { recursive: true, encoding: "utf8" })
      .filter((cami) => /(^|[\\/])page\.tsx$/.test(cami))
      .map((cami) => `/${cami.replace(/[\\/]?page\.tsx$/, "").replaceAll("\\", "/")}`.replace(/^\/\/$/, "/"));
    const cobertes = RUTES_PUBLIQUES.flatMap((ruta) => (ruta.patro === null ? [] : [ruta.patro]));
    expect(cobertes.sort()).toEqual(patrons.sort());
  });
});
