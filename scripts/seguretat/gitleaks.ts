import { spawnSync } from "node:child_process";
import { accessSync, constants } from "node:fs";
import { delimiter, join } from "node:path";

export const GITLEAKS_COMPARTIT = "/workspace/eines/gitleaks";

export interface ResultatOrdre {
  readonly codi: number | null;
  readonly senyal: string | null;
  readonly sortida: string;
  readonly error: string | null;
}

export interface EinesGitleaks {
  readonly entorn: NodeJS.ProcessEnv;
  executable(cami: string): boolean;
  executa(cami: string, arguments_: readonly string[], carpeta: string): ResultatOrdre;
}

export const einesReals: EinesGitleaks = {
  entorn: process.env,
  executable(cami) {
    try {
      accessSync(cami, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  },
  executa(cami, arguments_, carpeta) {
    const resultat = spawnSync(cami, [...arguments_], { cwd: carpeta, encoding: "utf8", stdio: "pipe" });
    return {
      codi: resultat.status,
      senyal: resultat.signal,
      sortida: `${resultat.stdout}${resultat.stderr}`,
      error: resultat.error?.message ?? null,
    };
  },
};

export interface ComprovacioGitleaks {
  readonly ok: boolean;
  readonly missatge: string;
}

const COM_INSTAL_LAR = `No s'ha trobat cap executable de gitleaks ni al PATH ni a ${GITLEAKS_COMPARTIT}. Instal·la gitleaks (versió fixada per la CI, vegeu .github/workflows/ci.yml) o posa'l a ${GITLEAKS_COMPARTIT}. No es puja res sense gitleaks.`;

export function cercaGitleaks(eines: EinesGitleaks): string | null {
  const delPath = (eines.entorn["PATH"] ?? "")
    .split(delimiter)
    .filter((carpeta) => carpeta !== "")
    .map((carpeta) => join(carpeta, "gitleaks"));
  return [...delPath, GITLEAKS_COMPARTIT].find((cami) => eines.executable(cami)) ?? null;
}

function executaGitleaks(
  eines: EinesGitleaks,
  gitleaks: string,
  arguments_: readonly string[],
  carpeta: string,
  descripcio: string,
): ComprovacioGitleaks | null {
  const resultat = eines.executa(gitleaks, arguments_, carpeta);
  if (resultat.error !== null || resultat.senyal !== null || resultat.codi === null)
    return {
      ok: false,
      missatge: `No s'ha pogut executar gitleaks (${gitleaks}) per a ${descripcio}: ${resultat.error ?? `senyal ${resultat.senyal ?? "desconegut"}`}. ${resultat.sortida}No es puja res sense una passada correcta de gitleaks.`,
    };
  if (resultat.codi !== 0)
    return {
      ok: false,
      missatge: `gitleaks ha trobat secrets o ha fallat (codi ${String(resultat.codi)}) a ${descripcio}:\n${resultat.sortida}\nTreu el secret, rota'l i reescriu l'historial si cal abans de pujar. No es puja res amb secrets.`,
    };
  return null;
}

export function comprovaGitleaks(eines: EinesGitleaks, carpeta: string): ComprovacioGitleaks {
  const gitleaks = cercaGitleaks(eines);
  if (gitleaks === null) return { ok: false, missatge: COM_INSTAL_LAR };
  const error = executaGitleaks(
    eines,
    gitleaks,
    ["git", "--redact", "--exit-code", "1", "--no-banner", "."],
    carpeta,
    "tot l'historial de git",
  );
  return error ?? { ok: true, missatge: `gitleaks (${gitleaks}): cap secret a l'historial de git.` };
}
