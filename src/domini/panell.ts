import type { Entorn } from "./participacio";

export const CAMI_CONFIRMACIO = "/panell/entra/confirma";

/** URL pública de cada entorn remot; `null` mentre no en tingui (llavors el panell no envia enllaços). */
export const URL_PUBLICA: Readonly<Record<Exclude<Entorn, "local">, string | null>> = {
  produccio: "https://atlesderefranys.cat",
  proves: null,
};

const HOST_LOCAL = /^(?:127\.0\.0\.1|localhost):\d{2,5}$/;

/** On torna l'enllaç d'accés: una constant per entorn; en local, el mateix host de bucle local i port. */
export function tornadaDelPanell(entorn: Entorn, host: string | null): string | null {
  if (entorn !== "local") {
    const base = URL_PUBLICA[entorn];
    return base === null ? null : `${base}${CAMI_CONFIRMACIO}`;
  }
  return host !== null && HOST_LOCAL.test(host) ? `http://${host}${CAMI_CONFIRMACIO}` : null;
}
