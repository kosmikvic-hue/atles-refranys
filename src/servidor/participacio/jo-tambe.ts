import "server-only";
import { z } from "zod";
import { MISSATGES_JO_TAMBE } from "@/domini/participacio";
import type { ResultatEnviament } from "@/domini/participacio";
import { CAMPS_SENSE_EDAT, DEPENDENCIES_REALS, ID_DITA, envia, errorDeFormulari } from "./enviament";
import type { DependenciesParticipacio, Formulari } from "./enviament";
import { ID_POBLE } from "./poble";

const M = MISSATGES_JO_TAMBE;

export const FORMULARI_JO_TAMBE: Formulari<
  { dita: string; poble: string },
  { dita: string; poblacio: number }
> = {
  tipus: "jo_tambe",
  accio: "jo_tambe",
  missatges: M,
  esquema: z.strictObject({
    ...CAMPS_SENSE_EDAT,
    dita: z.string().regex(ID_DITA),
    poble: z.string().max(20),
  }),
  valida({ dita, poble }) {
    return ID_POBLE.test(poble)
      ? { valor: { dita, poblacio: Number(poble) } }
      : { error: errorDeFormulari(M.poble, "poble") };
  },
  async desa(bd, valor, context) {
    switch (await bd.diuTambe({ ...valor, ...context })) {
      case "rebut":
        return { estat: "rebut" };
      case "limit":
        return errorDeFormulari(M.limit);
      case "no-trobada":
        return errorDeFormulari(M.noTrobada);
      case "poble-invalid":
        return errorDeFormulari(M.poble, "poble");
      case "invalid":
        return errorDeFormulari(M.error);
    }
  },
};

export function diuTambe(
  dades: Readonly<Record<string, unknown>>,
  capcaleres: Headers,
  deps: DependenciesParticipacio = DEPENDENCIES_REALS,
): Promise<ResultatEnviament> {
  return envia(FORMULARI_JO_TAMBE, dades, capcaleres, deps);
}
