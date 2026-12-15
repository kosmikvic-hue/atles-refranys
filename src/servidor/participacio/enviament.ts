import "server-only";
import { z } from "zod";
import type {
  AccioAntibots,
  CampFormulari,
  EstatParticipacio,
  MissatgesFormulari,
  ResultatEnviament,
  TipusParticipacio,
  VerificadorAntibots,
} from "@/domini/participacio";
import { VERSIO_AVIS } from "@/domini/privacitat";
import { descriuError, registra } from "../registre";
import { bdParticipacio } from "./bd";
import type { BdParticipacio } from "./bd";
import { estatActual, verificadorTurnstile } from "./config";
import { hashDeXarxa, ipDeLaPeticio } from "./xarxa";

export const ID_DITA = /^[a-z]{2}-[0-9a-z-]{4,40}$/;

/** Camps que porten tots els formularis: cessió i testimoni de Turnstile. */
export const CAMPS_SENSE_EDAT = {
  llicencia: z.literal("si").nullable(),
  token: z.string().max(4096),
};
/** Camps dels formularis que demanen l'edat mínima: els comuns i la declaració de 14 anys. */
export const CAMPS_COMUNS = { edat: z.literal("si").nullable(), ...CAMPS_SENSE_EDAT };
type Comuns = { edat?: "si" | null; llicencia: "si" | null; token: string };

export interface ContextDesament {
  versioAvis: string;
  xarxa: string;
}

/** Un formulari de participació: què llegeix, com ho valida i com ho desa. La resta és comuna. */
export interface Formulari<C, V> {
  tipus: TipusParticipacio;
  accio: AccioAntibots;
  /** Un formulari demana l'edat només si té `missatges.edat`; en aquest cas el seu esquema ha de portar `edat`. */
  missatges: MissatgesFormulari;
  esquema: z.ZodType<Comuns & C>;
  valida(entrada: C): { valor: V } | { error: ResultatEnviament };
  desa(bd: BdParticipacio, valor: V, context: ContextDesament): Promise<ResultatEnviament>;
}

export interface DependenciesParticipacio {
  estat: () => EstatParticipacio;
  verificador: (estat: Extract<EstatParticipacio, { oberta: true }>) => VerificadorAntibots;
  bd: BdParticipacio;
}

export const DEPENDENCIES_REALS: DependenciesParticipacio = {
  estat: estatActual,
  verificador: verificadorTurnstile,
  bd: bdParticipacio,
};

const rebutja = (tipus: TipusParticipacio, motiu: string, resultat: ResultatEnviament): ResultatEnviament => {
  registra("avis", { esdeveniment: "rebuig", tipus, motiu });
  return resultat;
};

export const errorDeFormulari = (missatge: string, camp?: CampFormulari): ResultatEnviament =>
  camp ? { estat: "error", camp, missatge } : { estat: "error", missatge };

/** Ordre fix: interruptor, camps, edat, cessió, validació pròpia, Turnstile, xarxa i, al final, la BD. */
export async function envia<C, V>(
  formulari: Formulari<C, V>,
  dades: Readonly<Record<string, unknown>>,
  capcaleres: Headers,
  deps: DependenciesParticipacio,
): Promise<ResultatEnviament> {
  const { tipus, missatges } = formulari;
  const estat = deps.estat();
  if (!estat.oberta) {
    registra("avis", { esdeveniment: "participacio-tancada", tipus, motiu: estat.motiu });
    return errorDeFormulari(missatges.tancat);
  }
  const entrada = formulari.esquema.safeParse(dades);
  if (!entrada.success) return rebutja(tipus, "camps", errorDeFormulari(missatges.error));
  if (missatges.edat !== undefined && entrada.data.edat !== "si")
    return rebutja(tipus, "edat", errorDeFormulari(missatges.edat, "edat"));
  if (entrada.data.llicencia !== "si")
    return rebutja(tipus, "llicencia", errorDeFormulari(missatges.llicencia, "llicencia"));
  const validat = formulari.valida(entrada.data);
  if ("error" in validat) return rebutja(tipus, "validacio", validat.error);

  try {
    const antibots = await deps.verificador(estat).verifica(entrada.data.token, formulari.accio);
    if (!antibots.correcte) {
      registra("avis", { esdeveniment: "antibots", tipus, motiu: antibots.motiu ?? "" });
      return errorDeFormulari(missatges.robot);
    }
    const xarxa = hashDeXarxa(ipDeLaPeticio(capcaleres, estat.entorn), await deps.bd.salDeXarxa());
    if (xarxa === null) {
      registra("error", { esdeveniment: "sense-ip", tipus, entorn: estat.entorn });
      return errorDeFormulari(missatges.error);
    }
    const resultat = await formulari.desa(deps.bd, validat.valor, { versioAvis: VERSIO_AVIS, xarxa });
    registra("avis", { esdeveniment: "enviament", tipus, resultat: resultat.estat });
    return resultat;
  } catch (e) {
    registra("error", { esdeveniment: "enviament-fallit", tipus, error: descriuError(e) });
    return errorDeFormulari(missatges.error);
  }
}
