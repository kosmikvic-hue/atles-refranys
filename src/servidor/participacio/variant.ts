import "server-only";
import { z } from "zod";
import { MISSATGES_VARIANT, validaTextDeDita } from "@/domini/participacio";
import type { ResultatEnviament } from "@/domini/participacio";
import { CAMPS_COMUNS, DEPENDENCIES_REALS, ID_DITA, envia, errorDeFormulari } from "./enviament";
import type { DependenciesParticipacio, Formulari } from "./enviament";
import { pobleOpcional } from "./poble";

const M = MISSATGES_VARIANT;

export const FORMULARI_VARIANT: Formulari<
  { dita: string; variant: string; poble: string },
  { dita: string; text: string; poblacio: number | null }
> = {
  tipus: "variant",
  accio: "variant",
  missatges: M,
  esquema: z.strictObject({
    ...CAMPS_COMUNS,
    dita: z.string().regex(ID_DITA),
    variant: z.string().max(2400),
    poble: z.string().max(20),
  }),
  valida({ dita, variant, poble }) {
    const text = validaTextDeDita(variant);
    if (!text.valid) return { error: errorDeFormulari(M.text[text.motiu], "text") };
    const poblacio = pobleOpcional(poble);
    if (poblacio === "invalid") return { error: errorDeFormulari(M.poble, "poble") };
    return { valor: { dita, text: text.text, poblacio } };
  },
  async desa(bd, valor, context) {
    switch (await bd.proposaVariant({ ...valor, ...context })) {
      case "rebut":
        return { estat: "rebut" };
      case "limit":
        return errorDeFormulari(M.limit);
      case "no-trobada":
        return errorDeFormulari(M.noTrobada);
      case "ja-existeix":
        return errorDeFormulari(M.jaExisteix, "text");
      case "poble-invalid":
        return errorDeFormulari(M.poble, "poble");
      case "invalid":
        return errorDeFormulari(M.error);
    }
  },
};

export function proposaVariant(
  dades: Readonly<Record<string, unknown>>,
  capcaleres: Headers,
  deps: DependenciesParticipacio = DEPENDENCIES_REALS,
): Promise<ResultatEnviament> {
  return envia(FORMULARI_VARIANT, dades, capcaleres, deps);
}
