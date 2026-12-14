/** Marca de les dades que encara no tenim: comprova:publicacio falla si n'arriba alguna a la publicació. */
export const MARCA_PENDENT = "[PENDENT:";

const pendent = (que: string): string => `${MARCA_PENDENT} ${que}]`;

/** Versió de l'avís de privacitat i del text de cessió que accepta cada proposta (es desa amb la proposta). */
export const VERSIO_AVIS = "2026-12-14";
export const DARRERA_ACTUALITZACIO = "14 de desembre de 2026";

export const RESPONSABLE = {
  nom: "Associació KOSMIK",
  nif: pendent("NIF de l'Associació KOSMIK"),
  adreca: pendent("adreça postal de l'Associació KOSMIK"),
  correu: pendent("correu de contacte de l'Associació KOSMIK"),
} as const;

export const CONSERVACIO = {
  propostes: pendent(
    "termini de conservació de les propostes pendents o rebutjades (provisionalment, 12 mesos)",
  ),
  moderadors: pendent("termini de conservació de les dades de les persones moderadores"),
} as const;

export const PER_CONFIRMAR = {
  regioNetlify: pendent("regió de les funcions de Netlify"),
  openFreeMap: pendent("ubicació i política de privacitat d'OpenFreeMap"),
} as const;

/** Comprovat amb navegador (tests/e2e/participacio.spec.ts, EMMAGATZEMATGE_DE_TURNSTILE). */
export const TURNSTILE_AL_NAVEGADOR = `En una prova amb navegador (14 de desembre de 2026), Turnstile va desar una entrada tècnica, «cf.turnstile.u», a l’emmagatzematge local del navegador per a challenges.cloudflare.com, que s’hi queda després d’enviar el formulari. Segons Cloudflare, serveix només per distingir persones de robots, no per a publicitat ni per fer-te un seguiment. La pots esborrar esborrant les dades de llocs del teu navegador. ${pendent("confirmar-ho amb la clau real de Cloudflare i que l'Advocat Tecnològic en validi la base jurídica (art. 22.2 LSSI)")}`;

const PATRO_PENDENT = /\[PENDENT:[^\]]*\]/g;

export function marquesPendents(text: string): string[] {
  return [...new Set(text.match(PATRO_PENDENT) ?? [])];
}
