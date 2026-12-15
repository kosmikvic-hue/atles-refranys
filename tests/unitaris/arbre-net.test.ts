import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { comprovaArbreNet, MISSATGE_ARBRE_BRUT } from "../../scripts/seguretat/arbre-net";

const carpetes: string[] = [];

function repo(): string {
  const carpeta = mkdtempSync(join(tmpdir(), "arbre-net-"));
  carpetes.push(carpeta);
  const git = (...args: string[]) => spawnSync("git", args, { cwd: carpeta, encoding: "utf8" });
  git("init", "-q");
  git("config", "user.email", "prova@exemple.cat");
  git("config", "user.name", "Prova");
  writeFileSync(join(carpeta, "a.txt"), "a\n");
  git("add", ".");
  git("commit", "-q", "-m", "inicial");
  return carpeta;
}

afterEach(() => {
  for (const c of carpetes.splice(0)) rmSync(c, { recursive: true, force: true });
});

describe("comprovaArbreNet (cada pujada i cada desplegament surten d'un commit net)", () => {
  it("accepta un repositori sense canvis pendents", () => {
    expect(comprovaArbreNet(repo()).net).toBe(true);
  });

  it("falla amb un fitxer modificat sense commit i explica com corregir-ho", () => {
    const c = repo();
    writeFileSync(join(c, "a.txt"), "canvi\n");
    const r = comprovaArbreNet(c);
    expect(r.net).toBe(false);
    expect(r.missatge).toBe(MISSATGE_ARBRE_BRUT);
    expect(r.missatge).toContain("git status --porcelain");
  });

  it("falla amb un fitxer nou sense seguir", () => {
    const c = repo();
    writeFileSync(join(c, "nou.txt"), "nou\n");
    expect(comprovaArbreNet(c).net).toBe(false);
  });

  it("falla si la carpeta no és un repositori", () => {
    const c = mkdtempSync(join(tmpdir(), "arbre-net-"));
    carpetes.push(c);
    expect(comprovaArbreNet(c).net).toBe(false);
  });

  it("l'ordre «pnpm comprova:arbre-net» surt amb codi 1 si hi ha canvis sense commit", () => {
    const c = repo();
    writeFileSync(join(c, "a.txt"), "canvi\n");
    const ordre = spawnSync(
      join(process.cwd(), "node_modules/.bin/tsx"),
      [join(process.cwd(), "scripts/seguretat/comprova-arbre-net.ts")],
      {
        cwd: c,
        encoding: "utf8",
      },
    );
    expect(ordre.status).toBe(1);
    expect(ordre.stdout).toContain("Hi ha canvis sense commit");
  });
});
