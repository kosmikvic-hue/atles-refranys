import { spawnSync } from "node:child_process";

export interface ResultatArbre {
  readonly net: boolean;
  readonly missatge: string;
}

export const MISSATGE_ARBRE_BRUT =
  "Hi ha canvis sense commit. Cada pujada i cada desplegament han de sortir d'un commit net: fes commit dels canvis (o desa'ls amb «git stash») i torna-ho a provar. Comprova-ho amb «git status --porcelain», que ha de sortir buit.";

/** Cert si «git status --porcelain» és buit (cap canvi sense commit, ni fitxers nous sense seguir). */
export function comprovaArbreNet(carpeta: string): ResultatArbre {
  const r = spawnSync("git", ["status", "--porcelain"], { cwd: carpeta, encoding: "utf8" });
  if (r.status !== 0) {
    return { net: false, missatge: "No s'ha pogut llegir l'estat de git. Executa-ho dins del repositori." };
  }
  return r.stdout.trim() === ""
    ? { net: true, missatge: "L'arbre de treball és net." }
    : { net: false, missatge: MISSATGE_ARBRE_BRUT };
}
