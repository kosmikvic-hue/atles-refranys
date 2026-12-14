import "server-only";
import { z } from "zod";
import { MISSATGES_ENVIAMENT, validaTextLliure } from "@/domini/participacio";
import type { CampFormulari } from "@/domini/participacio";
import type { EstatParticipacio, ResultatEnviament, VerificadorAntibots } from "@/domini/participacio";
import { VERSIO_AVIS } from "@/domini/privacitat";
import { descriuError, registra } from "../registre";
import { bdParticipacio } from "./bd";
import type { BdParticipacio } from "./bd";
import { estatActual, verificadorTurnstile } from "./config";
import { hashDeXarxa, ipDeLaPeticio } from "./xarxa";

const ID_DITA = /^[a-z]{2}-[0-9a-z-]{4,40}$/;

const Entrada = z.strictObject({
  dita: z.string().regex(ID_DITA),
  significat: z.string().max(4800),
  edat: z.literal("si").nullable(),
  llicencia: z.literal("si").nullable(),
  token: z.string().max(4096),
});

export interface DependenciesSignificat {
  estat: () => EstatParticipacio;
  verificador: (estat: Extract<EstatParticipacio, { oberta: true }>) => VerificadorAntibots;
  bd: BdParticipacio;
}

const PER_DEFECTE: DependenciesSignificat = {
  estat: estatActual,
  verificador: verificadorTurnstile,
  bd: bdParticipacio,
};

const error = (missatge: string, camp?: CampFormulari): ResultatEnviament =>
  camp ? { estat: "error", camp, missatge } : { estat: "error", missatge };

export async function proposaSignificat(
  dades: Readonly<Record<string, unknown>>,
  capcaleres: Headers,
  deps: DependenciesSignificat = PER_DEFECTE,
): Promise<ResultatEnviament> {
  const estat = deps.estat();
  if (!estat.oberta) {
    registra("avis", { esdeveniment: "participacio-tancada", tipus: "explicacio", motiu: estat.motiu });
    return error(MISSATGES_ENVIAMENT.tancat);
  }
  const entrada = Entrada.safeParse(dades);
  if (!entrada.success) return error(MISSATGES_ENVIAMENT.error);
  if (entrada.data.edat !== "si") return error(MISSATGES_ENVIAMENT.edat, "edat");
  if (entrada.data.llicencia !== "si") return error(MISSATGES_ENVIAMENT.llicencia, "llicencia");
  const text = validaTextLliure(entrada.data.significat);
  if (!text.valid) return error(MISSATGES_ENVIAMENT.text[text.motiu], "text");

  try {
    const antibots = await deps.verificador(estat).verifica(entrada.data.token, "significat");
    if (!antibots.correcte) {
      registra("avis", { esdeveniment: "antibots", tipus: "explicacio", motiu: antibots.motiu ?? "" });
      return error(MISSATGES_ENVIAMENT.robot);
    }
    const xarxa = hashDeXarxa(ipDeLaPeticio(capcaleres, estat.entorn), await deps.bd.salDeXarxa());
    if (xarxa === null) {
      registra("error", { esdeveniment: "sense-ip", tipus: "explicacio", entorn: estat.entorn });
      return error(MISSATGES_ENVIAMENT.error);
    }
    const resultat = await deps.bd.proposaSignificat({
      dita: entrada.data.dita,
      significat: text.text,
      versioAvis: VERSIO_AVIS,
      xarxa,
    });
    registra("avis", { esdeveniment: "enviament", tipus: "explicacio", resultat });
    switch (resultat) {
      case "rebut":
        return { estat: "rebut" };
      case "limit":
        return error(MISSATGES_ENVIAMENT.limit);
      case "no-trobada":
        return error(MISSATGES_ENVIAMENT.noTrobada);
      case "ja-te-significat":
        return error(MISSATGES_ENVIAMENT.jaTeSignificat);
      case "invalid":
        return error(MISSATGES_ENVIAMENT.error, "text");
    }
  } catch (e) {
    registra("error", { esdeveniment: "enviament-fallit", tipus: "explicacio", error: descriuError(e) });
    return error(MISSATGES_ENVIAMENT.error);
  }
}
