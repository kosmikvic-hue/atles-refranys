import "server-only";
import { z } from "zod";
import type { Entorn, EstatParticipacio, VerificadorAntibots } from "@/domini/participacio";
import { descriuError, registra } from "../registre";
import { bdParticipacio } from "../participacio/bd";
import type { BdParticipacio } from "../participacio/bd";
import { estatPanell, tornadaActualDelPanell, verificadorTurnstile } from "../participacio/config";
import { hashDeXarxa, ipDeLaPeticio } from "../participacio/xarxa";
import { demanaEnllac } from "./auth";

export type ResultatEntrada = "enviat" | "robot" | "limit" | "tancat" | "error";

const Entrada = z.strictObject({ correu: z.email().max(254), token: z.string().max(4096) });

export interface DependenciesEntrada {
  estat: () => EstatParticipacio;
  verificador: (estat: Extract<EstatParticipacio, { oberta: true }>) => VerificadorAntibots;
  tornada: (entorn: Entorn, host: string | null) => string | null;
  bd: Pick<BdParticipacio, "salDeXarxa" | "consumeixEnllacPanell">;
  enviaEnllac: (correu: string, tornada: string) => Promise<string | null>;
}

const PER_DEFECTE: DependenciesEntrada = {
  estat: estatPanell,
  verificador: verificadorTurnstile,
  tornada: tornadaActualDelPanell,
  bd: bdParticipacio,
  enviaEnllac: demanaEnllac,
};

/**
 * Turnstile i quota per xarxa abans de demanar l'enllaç. Si el correu no és vàlid o no és de l'equip, la
 * resposta és la mateixa («enviat»): no es descobreix qui té accés. Torna el verificador PKCE si n'hi ha.
 */
export async function demanaEnllacDelPanell(
  dades: Readonly<Record<string, unknown>>,
  capcaleres: Headers,
  deps: DependenciesEntrada = PER_DEFECTE,
): Promise<{ resultat: ResultatEntrada; verificador: string | null }> {
  const estat = deps.estat();
  const tornada = estat.oberta ? deps.tornada(estat.entorn, capcaleres.get("host")) : null;
  if (!estat.oberta || tornada === null) return { resultat: "tancat", verificador: null };
  const entrada = Entrada.safeParse(dades);
  if (!entrada.success) return { resultat: "enviat", verificador: null };
  try {
    const antibots = await deps.verificador(estat).verifica(entrada.data.token, "panell");
    if (!antibots.correcte) {
      registra("avis", { esdeveniment: "antibots", tipus: "panell", motiu: antibots.motiu ?? "" });
      return { resultat: "robot", verificador: null };
    }
    const xarxa = hashDeXarxa(ipDeLaPeticio(capcaleres, estat.entorn), await deps.bd.salDeXarxa());
    if (xarxa === null || !(await deps.bd.consumeixEnllacPanell(xarxa))) {
      registra("avis", { esdeveniment: "panell-limit", tipus: "panell" });
      return { resultat: "limit", verificador: null };
    }
    return { resultat: "enviat", verificador: await deps.enviaEnllac(entrada.data.correu, tornada) };
  } catch (e) {
    registra("error", { esdeveniment: "panell-enllac-fallit", tipus: "panell", error: descriuError(e) });
    return { resultat: "error", verificador: null };
  }
}
