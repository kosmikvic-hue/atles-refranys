/** Marca de les dades que encara no tenim: comprova:publicacio falla si n'arriba alguna a la publicació. */
export const MARCA_PENDENT = "[PENDENT:";

/** Versió de l'avís de privacitat i del text de cessió que accepta cada proposta (es desa amb la proposta). */
export const VERSIO_AVIS = "2026-12-15";
export const DARRERA_ACTUALITZACIO = "15 de desembre de 2026";

export const RESPONSABLE = {
  nom: "Associació KOSMIK",
  nif: "G72443518",
  adreca: "C/ Sant Miquel 17, baixos, 08500 Vic",
  correu: "kosmikvic@gmail.com",
} as const;

export const CONSERVACIO = {
  propostes: "1 mes",
  moderadors: "6 mesos",
} as const;

export const PER_CONFIRMAR = {
  regioNetlify: "(Ohio, us-east-2)",
} as const;

/** Frase de /privacitat (apartat 5) que només és certa si pnpm comprova:retencio passa contra la BD de l'entorn. */
export const FRASE_PURGA_HORARIA =
  "amb una tasca programada que s’executa cada hora encara que ningú no enviï res";

/** Redacció de l'Advocat Tecnològic (seguiment 1, 14-12-2026, punt 1.4); evidència a .local/evidencia-turnstile.json. */
export const TURNSTILE_AL_NAVEGADOR = `En una prova amb navegador (14 de desembre de 2026), feta amb les claus de prova de Cloudflare, Turnstile va desar una entrada tècnica anomenada «cf.turnstile.u» a l’emmagatzematge local del navegador per a l’origen challenges.cloudflare.com, i s’hi quedava després d’enviar el formulari. Aquesta entrada la desa Cloudflare dins el seu propi marc incrustat; l’Atles no hi desa res al seu origen. S’activa només quan prems «Carrega la verificació» per enviar el formulari, i serveix per comprovar que no ets un robot, no per a publicitat ni per fer-te un seguiment. La pots esborrar amb les dades de llocs del teu navegador. En una altra prova amb navegador (15 de desembre de 2026), feta al lloc de proves amb la clau real de Cloudflare i sense enviar cap formulari, a l’origen de l’Atles no hi havia cap galeta ni cap dada a l’emmagatzematge local, a l’emmagatzematge de sessió ni a IndexedDB; al marc de challenges.cloudflare.com, l’emmagatzematge local només tenia «cf.turnstile.u», i l’emmagatzematge de sessió i IndexedDB eren buits.`;

const PATRO_PENDENT = /\[PENDENT:[^\]]*\]/g;
/** La funció pendent compilada dins un paquet JavaScript (amb una interpolació ${...}) no és cap dada pendent. */
const PLANTILLA_COMPILADA = /\$\{[^}]*\}/;

export function marquesPendents(text: string): string[] {
  return [...new Set(text.match(PATRO_PENDENT) ?? [])].filter((m) => !PLANTILLA_COMPILADA.test(m));
}
