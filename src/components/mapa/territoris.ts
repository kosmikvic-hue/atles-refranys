import type maplibregl from "maplibre-gl";
import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from "maplibre-gl";
import { llegeixToken } from "./tokens";

export const FONT_TERRITORIS = "/geo/territoris-paisos-catalans.geojson";
export const FONT_CONTEXT = "/geo/context-paisos.geojson";

const FONT_ETIQUETES_TERRITORI = ["Noto Sans Italic"];

export const ETIQUETES_TERRITORI = [
  { nom: "Catalunya Nord", lon: 2.25, lat: 42.66 },
  { nom: "Andorra", lon: 1.02, lat: 42.8 },
  { nom: "Franja", lon: 0.02, lat: 41.62 },
  { nom: "Catalunya", lon: 1.55, lat: 41.78 },
  { nom: "País Valencià", lon: -0.72, lat: 39.45 },
  { nom: "Illes Balears", lon: 3.02, lat: 39.36 },
] as const;

const ILLES: FilterSpecification = [
  "any",
  ["==", ["get", "nom"], "Illes Balears"],
  ["==", ["get", "nom"], "l’Alguer"],
];

export interface PaletaTerritoris {
  terraVeina: string;
  mar: string;
  voraVeina: string;
  haloDomini: string;
  haloIlles: string;
  tinta: string;
  haloEtiqueta: string;
  farciment: Record<string, string>;
}

export function llegeixPaletaTerritoris(estil: CSSStyleDeclaration): PaletaTerritoris {
  return {
    terraVeina: llegeixToken(estil, "--map-bg"),
    mar: llegeixToken(estil, "--map-water"),
    voraVeina: llegeixToken(estil, "--mapa-c-vora-veina"),
    haloDomini: llegeixToken(estil, "--mapa-c-halo-domini"),
    haloIlles: llegeixToken(estil, "--mapa-c-halo-illes"),
    tinta: llegeixToken(estil, "--atles-terracotta"),
    haloEtiqueta: llegeixToken(estil, "--atles-card-ivory"),
    farciment: {
      Catalunya: llegeixToken(estil, "--mapa-c-pergami"),
      "País Valencià": llegeixToken(estil, "--mapa-c-pergami"),
      "Illes Balears": llegeixToken(estil, "--mapa-c-pergami-illes"),
      "Catalunya Nord": llegeixToken(estil, "--mapa-c-pergami-nord"),
      Franja: llegeixToken(estil, "--mapa-c-pergami-nord"),
      Andorra: llegeixToken(estil, "--mapa-c-pergami-andorra"),
      "l’Alguer": llegeixToken(estil, "--mapa-c-pergami-illes"),
    },
  };
}

export function capesDelsTerritoris(
  paleta: PaletaTerritoris,
  opcions: { requadre: boolean },
): LayerSpecification[] {
  const farciment = [
    "match",
    ["get", "nom"],
    ...Object.entries(paleta.farciment).flat(),
    paleta.terraVeina,
  ] as unknown as ExpressionSpecification;
  const capes: LayerSpecification[] = [
    {
      id: "veins",
      type: "fill",
      source: "context-paisos",
      paint: { "fill-color": paleta.terraVeina, "fill-opacity": 0.88 },
    },
  ];
  if (opcions.requadre) {
    capes.push({
      id: "veins-vora",
      type: "line",
      source: "context-paisos",
      paint: { "line-color": paleta.voraVeina, "line-width": 1 },
    });
  }
  capes.push(
    {
      id: "halo-domini",
      type: "line",
      source: "territoris-paisos-catalans",
      layout: { "line-join": "round" },
      paint: {
        "line-color": paleta.haloDomini,
        "line-width": 6,
        "line-opacity": 0.28,
        "line-blur": 2,
        "line-translate": [0, 2],
      },
    },
    {
      id: "halo-illes-0",
      type: "line",
      source: "territoris-paisos-catalans",
      filter: ILLES,
      layout: { "line-join": "round" },
      paint: { "line-color": paleta.haloIlles, "line-width": 8, "line-opacity": 0.9, "line-blur": 1 },
    },
    {
      id: "halo-illes-1",
      type: "line",
      source: "territoris-paisos-catalans",
      filter: ILLES,
      layout: { "line-join": "round" },
      paint: { "line-color": paleta.tinta, "line-width": 1.8, "line-opacity": 1 },
    },
    {
      id: "territoris-ple",
      type: "fill",
      source: "territoris-paisos-catalans",
      paint: { "fill-color": farciment, "fill-opacity": 0.96 },
    },
    {
      id: "territoris-limits",
      type: "line",
      source: "territoris-paisos-catalans",
      layout: { "line-join": "round" },
      paint: { "line-color": paleta.tinta, "line-width": 1.3 },
    },
    {
      id: "territoris-contorn",
      type: "line",
      source: "territoris-paisos-catalans",
      layout: { "line-join": "round" },
      paint: { "line-color": paleta.tinta, "line-width": 2.2 },
    },
  );
  return capes;
}

export function capaEtiquetesTerritori(paleta: PaletaTerritoris): LayerSpecification {
  return {
    id: "etiquetes-territori",
    type: "symbol",
    source: "etiquetes-territori",
    layout: {
      "text-field": ["get", "nom"],
      "text-font": FONT_ETIQUETES_TERRITORI,
      "text-size": 14,
      "text-letter-spacing": 0.06,
      "text-allow-overlap": true,
      "text-ignore-placement": true,
      "text-rotate": ["case", ["==", ["get", "nom"], "Franja"], -80, 0],
    },
    paint: {
      "text-color": paleta.tinta,
      "text-halo-color": paleta.haloEtiqueta,
      "text-halo-width": 1.8,
      "text-opacity": 0.9,
    },
  };
}

export function pintaTerritoris(
  mapa: maplibregl.Map,
  estil: CSSStyleDeclaration,
  opcions: { requadre: boolean },
): void {
  const paleta = llegeixPaletaTerritoris(estil);
  for (const c of mapa.getStyle().layers) {
    if (c.type === "background") mapa.setPaintProperty(c.id, "background-color", paleta.terraVeina);
    if (c.type === "fill" && /water|ocean/.test(c.id)) mapa.setPaintProperty(c.id, "fill-color", paleta.mar);
    if (c.type === "raster") mapa.setPaintProperty(c.id, "raster-opacity", 0);
    if (c.id === "boundary_2" || c.id === "boundary_3" || c.id === "boundary_disputed")
      mapa.setPaintProperty(c.id, "line-opacity", 0.35);
  }
  mapa.addSource("context-paisos", { type: "geojson", data: FONT_CONTEXT });
  mapa.addSource("territoris-paisos-catalans", { type: "geojson", data: FONT_TERRITORIS });
  const primerSimbol = mapa.getStyle().layers.find((c) => c.type === "symbol")?.id;
  for (const capa of capesDelsTerritoris(paleta, opcions)) mapa.addLayer(capa, primerSimbol);
  if (!opcions.requadre) {
    mapa.addSource("etiquetes-territori", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: ETIQUETES_TERRITORI.map((e) => ({
          type: "Feature",
          properties: { nom: e.nom },
          geometry: { type: "Point", coordinates: [e.lon, e.lat] },
        })),
      },
    });
    mapa.addLayer(capaEtiquetesTerritori(paleta));
  }
}
