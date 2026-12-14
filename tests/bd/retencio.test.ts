import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { URL_BD } from "./suport";

const executa = promisify(execFile);
const ENTORN_LOCAL = { ...process.env, ATLES_ENTORN: "local", DATABASE_URL: URL_BD };

async function comprovaRetencio(...opcions: string[]): Promise<{ codi: number; sortida: string }> {
  try {
    const { stdout, stderr } = await executa("pnpm", ["-s", "comprova:retencio", ...opcions], {
      env: ENTORN_LOCAL,
    });
    return { codi: 0, sortida: stdout + stderr };
  } catch (error) {
    const fallada = error as { code?: number; stdout?: string; stderr?: string };
    return { codi: fallada.code ?? 1, sortida: (fallada.stdout ?? "") + (fallada.stderr ?? "") };
  }
}

describe("pnpm comprova:retencio contra la base de dades local (sense pg_cron)", () => {
  it("falla de debò, amb codi de sortida diferent de 0, perquè no hi ha pg_cron", async () => {
    const { codi, sortida } = await comprovaRetencio();
    expect(codi, sortida).not.toBe(0);
    expect(sortida).toMatch(/pg_cron no està instal·lat/);
  });

  it("amb --sense-cron (només local) passa, i ho diu: els logs del rol i estat_retencio() sí que es comproven", async () => {
    const { codi, sortida } = await comprovaRetencio("--sense-cron");
    expect(codi, sortida).toBe(0);
    expect(sortida).toMatch(/pg_cron NO comprovat/);
  });
});
