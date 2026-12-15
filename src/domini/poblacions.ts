import { nomPresentat } from "./llocs";
import { normalitzaCerca } from "./text";

export interface Poble {
  id: number;
  nom: string;
  comarca: string | null;
}

export const MIDA_CERCA_POBLE = { minim: 2, maxim: 60 } as const;

export function etiquetaPoble(p: Poble): string {
  return p.comarca ? `${nomPresentat(p.nom)} (${p.comarca})` : nomPresentat(p.nom);
}

/** Cal anar a buscar suggeriments? No amb menys de 2 lletres, ni quan el text ja és una opció triada. */
export function calCercar(text: string, opcions: readonly Poble[]): boolean {
  const net = normalitzaCerca(text.trim());
  if (net.length < MIDA_CERCA_POBLE.minim || net.length > MIDA_CERCA_POBLE.maxim) return false;
  return !opcions.some((o) => etiquetaPoble(o) === text);
}

/** Només compta com a triat el text idèntic a una opció de la llista: mai s'endevina un poble. */
export function pobleTriat(text: string, opcions: readonly Poble[]): Poble | null {
  return opcions.find((o) => etiquetaPoble(o) === text) ?? null;
}

/** Què s'envia: l'id triat; buit si no s'ha escrit res; i, si s'ha escrit sense triar, un valor que el servidor rebutja. */
export function valorDelCamp(text: string, triat: Poble | null): string {
  if (triat) return String(triat.id);
  return text.trim() === "" ? "" : "sense-triar";
}

export function esLlistaDePobles(valor: unknown): valor is Poble[] {
  return (
    Array.isArray(valor) &&
    valor.every(
      (p: unknown) =>
        typeof p === "object" &&
        p !== null &&
        "id" in p &&
        Number.isSafeInteger(p.id) &&
        "nom" in p &&
        typeof p.nom === "string" &&
        "comarca" in p &&
        (p.comarca === null || typeof p.comarca === "string"),
    )
  );
}
