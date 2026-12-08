import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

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

  it("no redefineix capçaleres: les posen src/proxy.ts i next.config.ts", () => {
    expect(
      toml,
      "No afegeixis [[headers]] a netlify.toml: les capçaleres de seguretat surten de src/seguretat/capcaleres.ts i es duplicarien.",
    ).not.toMatch(/\[\[headers\]\]/);
  });
});
