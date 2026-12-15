import { HOSTS_PROPIS } from "./participacio";
import type { Entorn } from "./participacio";

export const CAMI_CONFIRMACIO = "/panell/entra/confirma";

/** Per defecte, cada entorn remot té la seva URL pública; `null` vol dir que el panell no envia enllaços. */
export const URL_PUBLICA_PER_DEFECTE: Readonly<Record<Exclude<Entorn, "local">, string | null>> = {
  produccio: "https://atlesderefranys.cat",
  proves: null,
};

const HOST_PUBLIC = /^(?!\d+(?:\.\d+)*$)[a-z\d-]+(?:\.[a-z\d-]+)+$/;
const HOST_LOCAL = /^(?:127\.0\.0\.1|localhost):\d{2,5}$/;

/**
 * URL pública del panell d'un entorn remot: la de PANELL_URL_PUBLICA, validada, o la de per defecte.
 * Falla en tancat (`null`): ha de ser https, només l'origen i un domini; a producció, només un domini propi
 * (HOSTS_PROPIS), i a proves, mai un domini de producció.
 */
export function urlPublicaDelPanell(
  entorn: Exclude<Entorn, "local">,
  configurada: string | undefined,
): string | null {
  if (configurada === undefined || configurada === "") return URL_PUBLICA_PER_DEFECTE[entorn];
  if (!URL.canParse(configurada)) return null;
  const url = new URL(configurada);
  const nomesOrigen = url.pathname === "/" && url.search === "" && url.hash === "" && url.port === "";
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "" || !nomesOrigen) return null;
  if (!HOST_PUBLIC.test(url.hostname)) return null;
  const esPropi = HOSTS_PROPIS.includes(url.hostname);
  if (entorn === "produccio" ? !esPropi : esPropi) return null;
  return url.origin;
}

/** On torna l'enllaç d'accés: l'URL pública de l'entorn remot; en local, el mateix host de bucle local i port. */
export function tornadaDelPanell(
  entorn: Entorn,
  host: string | null,
  urlConfigurada: string | undefined,
): string | null {
  if (entorn !== "local") {
    const base = urlPublicaDelPanell(entorn, urlConfigurada);
    return base === null ? null : `${base}${CAMI_CONFIRMACIO}`;
  }
  return host !== null && HOST_LOCAL.test(host) ? `http://${host}${CAMI_CONFIRMACIO}` : null;
}

/**
 * Hosts que Turnstile ha d'haver tornat a siteverify. A producció, només els propis; fora de producció, també el
 * host de PANELL_URL_PUBLICA (validat per entorn: a proves, mai un domini de producció).
 */
export function hostsAcceptatsTurnstile(
  entorn: Entorn,
  urlConfigurada: string | undefined,
): readonly string[] {
  if (entorn === "produccio") return HOSTS_PROPIS;
  const base = urlPublicaDelPanell("proves", urlConfigurada);
  if (entorn === "local" || base === null) return HOSTS_PROPIS;
  return [...HOSTS_PROPIS, new URL(base).hostname];
}
