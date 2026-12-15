import "server-only";
import { z } from "zod";
import { MISSATGES_REFRANY, validaTextDeDita } from "@/domini/participacio";
import type { ResultatEnviament } from "@/domini/participacio";
import { CAMPS_COMUNS, DEPENDENCIES_REALS, envia, errorDeFormulari } from "./enviament";
import type { DependenciesParticipacio, Formulari } from "./enviament";
import { pobleOpcional } from "./poble";

const M = MISSATGES_REFRANY;

export const FORMULARI_REFRANY: Formulari<
  { refrany: string; poble: string },
  { text: string; poblacio: number | null }
> = {
  tipus: "refrany_nou",
  accio: "refrany_nou",
  missatges: M,
  esquema: z.strictObject({ ...CAMPS_COMUNS, refrany: z.string().max(2400), poble: z.string().max(20) }),
  valida({ refrany, poble }) {
    const text = validaTextDeDita(refrany);
    if (!text.valid) return { error: errorDeFormulari(M.text[text.motiu], "text") };
    const poblacio = pobleOpcional(poble);
    if (poblacio === "invalid") return { error: errorDeFormulari(M.poble, "poble") };
    return { valor: { text: text.text, poblacio } };
  },
  async desa(bd, valor, context) {
    switch (await bd.proposaRefrany({ ...valor, ...context })) {
      case "rebut":
        return { estat: "rebut" };
      case "limit":
        return errorDeFormulari(M.limit);
      case "ja-existeix":
        return errorDeFormulari(M.jaExisteix, "text");
      case "poble-invalid":
        return errorDeFormulari(M.poble, "poble");
      case "invalid":
        return errorDeFormulari(M.error);
    }
  },
};

export function proposaRefrany(
  dades: Readonly<Record<string, unknown>>,
  capcaleres: Headers,
  deps: DependenciesParticipacio = DEPENDENCIES_REALS,
): Promise<ResultatEnviament> {
  return envia(FORMULARI_REFRANY, dades, capcaleres, deps);
}
