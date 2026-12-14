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
} as const;

/** Frase de /privacitat (apartat 5) que només és certa si pnpm comprova:retencio passa contra la BD de l'entorn. */
export const FRASE_PURGA_HORARIA =
  "amb una tasca programada que s’executa cada hora encara que ningú no enviï res";

/** Redacció de l'Advocat Tecnològic (seguiment 1, 14-12-2026, punt 1.4); evidència a .local/evidencia-turnstile.json. */
export const TURNSTILE_AL_NAVEGADOR = `En una prova amb navegador (14 de desembre de 2026), feta amb les claus de prova de Cloudflare, Turnstile va desar una entrada tècnica anomenada «cf.turnstile.u» a l’emmagatzematge local del navegador per a l’origen challenges.cloudflare.com, i s’hi quedava després d’enviar el formulari. Aquesta entrada la desa Cloudflare dins el seu propi marc incrustat; l’Atles no hi desa res al seu origen. S’activa només quan prems «Carrega la verificació» per enviar el formulari, i serveix per comprovar que no ets un robot, no per a publicitat ni per fer-te un seguiment. La pots esborrar amb les dades de llocs del teu navegador. ${pendent("repetir la prova amb la clau real de Cloudflare (amb les claus de prova, el 14-12-2026, sessionStorage i IndexedDB de tots els orígens, també el marc de challenges.cloudflare.com, van sortir buits)")}`;

const PATRO_PENDENT = /\[PENDENT:[^\]]*\]/g;

export function marquesPendents(text: string): string[] {
  return [...new Set(text.match(PATRO_PENDENT) ?? [])];
}
