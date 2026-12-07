import type { Capa, TipusPoblacio } from "./llocs";
import { esZona } from "./llocs";
import { llistaAmbI } from "./text";

export interface LlocDelMapa {
  slug: string;
  nom: string;
  tipus: TipusPoblacio;
  lat: number | null;
  lon: number | null;
  origen: "viquidites" | "comunitat";
}

export interface PuntDelMapa {
  slug: string;
  nom: string;
  lat: number;
  lon: number;
  forma: "cercle" | "zona" | "rombe";
}

export function puntsDelMapa(llocs: readonly LlocDelMapa[]): PuntDelMapa[] {
  return llocs.flatMap((l) =>
    l.lat === null || l.lon === null
      ? []
      : [
          {
            slug: l.slug,
            nom: l.nom,
            lat: l.lat,
            lon: l.lon,
            forma: l.origen === "comunitat" ? "rombe" : esZona(l.tipus) ? "zona" : "cercle",
          },
        ],
  );
}

const MAXIM_NOMS_AL_RESUM = 8;

export function resumDelMapa(capa: Capa, noms: readonly string[]): string {
  if (noms.length === 0) {
    return capa === "on_es_diu"
      ? "Mapa: encara no sabem on es diu aquesta dita."
      : "Mapa: aquesta dita no parla de cap lloc concret.";
  }
  const mostrats = noms.slice(0, MAXIM_NOMS_AL_RESUM);
  const resta = noms.length - mostrats.length;
  const llista = resta > 0 ? `${mostrats.join(", ")} i ${resta} llocs més` : llistaAmbI(mostrats);
  return capa === "on_es_diu"
    ? `Mapa: aquesta dita es diu a ${llista}.`
    : `Mapa: aquesta dita parla de ${llista}.`;
}

export type Limits = [number, number, number, number];

export function limitsDelsPunts(punts: readonly PuntDelMapa[]): Limits | null {
  const [primer, ...resta] = punts;
  if (!primer) return null;
  let oest = primer.lon;
  let sud = primer.lat;
  let est = primer.lon;
  let nord = primer.lat;
  for (const p of resta) {
    oest = Math.min(oest, p.lon);
    sud = Math.min(sud, p.lat);
    est = Math.max(est, p.lon);
    nord = Math.max(nord, p.lat);
  }
  return [oest, sud, est, nord];
}

export function llegeixLimits(valor: string): Limits | null {
  const nombres = valor.trim().split(/\s+/).map(Number);
  const [a, b, c, d] = nombres;
  if (nombres.length !== 4 || a === undefined || b === undefined || c === undefined || d === undefined)
    return null;
  if (nombres.some((n) => !Number.isFinite(n))) return null;
  return [a, b, c, d];
}
