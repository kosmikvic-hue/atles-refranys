import type { Limits } from "./mapa";

export interface LlocResum {
  slug: string;
  nom: string;
  lat: number | null;
  lon: number | null;
  nDites: number;
}

export interface PuntGeneral {
  slug: string;
  nom: string;
  lat: number;
  lon: number;
  nDites: number;
}

export interface MapaGeneral {
  /** Ordenats de més dites a menys: en dibuixar en aquest ordre, els petits queden a sobre dels grans. */
  punts: PuntGeneral[];
  senseCoordenades: number;
}

export function agregaMapaGeneral(llocs: readonly LlocResum[]): MapaGeneral {
  const capa = llocs.filter((l) => l.nDites > 0);
  const punts = capa.flatMap((l): PuntGeneral[] =>
    l.lat === null || l.lon === null
      ? []
      : [{ slug: l.slug, nom: l.nom, lat: l.lat, lon: l.lon, nDites: l.nDites }],
  );
  punts.sort((a, b) => b.nDites - a.nDites || a.slug.localeCompare(b.slug));
  return { punts, senseCoordenades: capa.length - punts.length };
}

export function puntDinsLimits(punt: Pick<PuntGeneral, "lat" | "lon">, limits: Limits): boolean {
  const [oest, sud, est, nord] = limits;
  return punt.lon >= oest && punt.lon <= est && punt.lat >= sud && punt.lat <= nord;
}

export function puntsDinsLimits(punts: readonly PuntGeneral[], limits: Limits): PuntGeneral[] {
  return punts.filter((p) => puntDinsLimits(p, limits));
}

export const RADI_MINIM_PX = 5;
export const RADI_MAXIM_PX = 36;

export function radiDelPunt(nDites: number, maximDites: number): number {
  const escala = (RADI_MAXIM_PX - RADI_MINIM_PX) / Math.sqrt(Math.max(maximDites, 1));
  return Math.max(RADI_MINIM_PX, Math.min(RADI_MAXIM_PX, RADI_MINIM_PX + escala * Math.sqrt(nDites)));
}
