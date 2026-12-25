import "server-only";
import { z } from "zod";
import { MIDA_SIGNIFICAT, MISSATGES_ENVIAMENT, validaTextLliure } from "@/domini/participacio";
import type { ResultatEnviament } from "@/domini/participacio";
import { CAMPS_COMUNS, DEPENDENCIES_REALS, ID_DITA, envia, errorDeFormulari } from "./enviament";
import type { DependenciesParticipacio, Formulari } from "./enviament";

const M = MISSATGES_ENVIAMENT;

export const FORMULARI_SIGNIFICAT: Formulari<
  { dita: string; significat: string },
  { dita: string; significat: string }
> = {
  tipus: "explicacio",
  accio: "significat",
  missatges: M,
  esquema: z.strictObject({
    ...CAMPS_COMUNS,
    dita: z.string().regex(ID_DITA),
    significat: z.string().max(MIDA_SIGNIFICAT.bytesMaxims * 2),
  }),
  valida({ dita, significat }) {
    const text = validaTextLliure(significat);
    return text.valid
      ? { valor: { dita, significat: text.text } }
      : { error: errorDeFormulari(M.text[text.motiu], "text") };
  },
  async desa(bd, valor, context) {
    switch (await bd.proposaSignificat({ ...valor, ...context })) {
      case "rebut":
        return { estat: "rebut" };
      case "limit":
        return errorDeFormulari(M.limit);
      case "no-trobada":
        return errorDeFormulari(M.noTrobada);
      case "ja-te-significat":
        return errorDeFormulari(M.jaTeSignificat);
      case "invalid":
        return errorDeFormulari(M.error, "text");
    }
  },
};

export function proposaSignificat(
  dades: Readonly<Record<string, unknown>>,
  capcaleres: Headers,
  deps: DependenciesParticipacio = DEPENDENCIES_REALS,
): Promise<ResultatEnviament> {
  return envia(FORMULARI_SIGNIFICAT, dades, capcaleres, deps);
}
