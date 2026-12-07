import type { Capa } from "@/domini/llocs";
import { esCapa } from "@/domini/llocs";

export function capaDelsParametres(valor: string | string[] | undefined, perDefecte: Capa): Capa {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return v && esCapa(v) ? v : perDefecte;
}
