"use client";

import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useState } from "react";
import { nomPresentat } from "@/domini/llocs";
import type { Capa } from "@/domini/llocs";
import { limitsDelsPunts, llegeixLimits } from "@/domini/mapa";
import type { PuntDelMapa } from "@/domini/mapa";
import { enPixels, llegeixToken } from "./tokens";
import estils from "./mapa.module.css";

const ESTIL_BASE = "https://tiles.openfreemap.org/styles/liberty";
const ZOOM_UN_PUNT = 9;
const ZOOM_MAXIM_AJUST = 9;
const FONT_ETIQUETES = ["Noto Sans Bold"];

const TEXTOS_MAPLIBRE = {
  "NavigationControl.ZoomIn": "Apropa",
  "NavigationControl.ZoomOut": "Allunya",
  "NavigationControl.ResetBearing": "Orienta al nord",
  "AttributionControl.ToggleAttribution": "Mostra o amaga l'atribució",
  "AttributionControl.MapFeedback": "Comenta el mapa",
};

type Estat = "carregant" | "carregat" | "error";

function imatgeRombe(estil: CSSStyleDeclaration, midaArrel: number, densitat: number): ImageData {
  const radi = enPixels(estil, "--marca-map-punt-radi", midaArrel) * densitat;
  const vora = enPixels(estil, "--marca-map-comunitat-vora", midaArrel) * densitat;
  const costat = Math.ceil((radi + vora) * 2);
  const llenc = document.createElement("canvas");
  llenc.width = costat;
  llenc.height = costat;
  const ctx = llenc.getContext("2d");
  if (!ctx) throw new Error("El navegador no permet dibuixar el símbol de la comunitat.");
  const mig = costat / 2;
  ctx.beginPath();
  ctx.moveTo(mig, mig - radi);
  ctx.lineTo(mig + radi, mig);
  ctx.lineTo(mig, mig + radi);
  ctx.lineTo(mig - radi, mig);
  ctx.closePath();
  ctx.fillStyle = llegeixToken(estil, "--map-pin-community-fill");
  ctx.fill();
  ctx.lineWidth = vora;
  ctx.lineJoin = "round";
  ctx.strokeStyle = llegeixToken(estil, "--marca-map-pin-community");
  ctx.stroke();
  return ctx.getImageData(0, 0, costat, costat);
}

function pintaCapes(
  mapa: maplibregl.Map,
  estil: CSSStyleDeclaration,
  punts: readonly PuntDelMapa[],
  capa: Capa,
) {
  const midaArrel = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  for (const c of mapa.getStyle().layers) {
    if (c.type === "background")
      mapa.setPaintProperty(c.id, "background-color", llegeixToken(estil, "--map-bg"));
    if (c.type === "fill" && /water|ocean/.test(c.id)) {
      mapa.setPaintProperty(c.id, "fill-color", llegeixToken(estil, "--map-water"));
    }
  }
  mapa.addSource("llocs", {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      features: punts.map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lon, p.lat] },
        properties: { nom: nomPresentat(p.nom), forma: p.forma },
      })),
    },
  });
  const radi = enPixels(estil, "--marca-map-punt-radi", midaArrel);
  const colorPunt = llegeixToken(estil, capa === "on_es_diu" ? "--map-pin" : "--marca-map-dites-lloc");
  mapa.addLayer({
    id: "zones",
    type: "circle",
    source: "llocs",
    filter: ["==", ["get", "forma"], "zona"],
    paint: {
      "circle-radius": radi * 2.4,
      "circle-color": colorPunt,
      "circle-opacity": Number.parseFloat(llegeixToken(estil, "--marca-map-zona-opacitat")),
      "circle-stroke-color": colorPunt,
      "circle-stroke-width": enPixels(estil, "--marca-map-zona-vora", midaArrel),
    },
  });
  mapa.addLayer({
    id: "viquidites",
    type: "circle",
    source: "llocs",
    filter: ["in", ["get", "forma"], ["literal", ["cercle", "zona"]]],
    paint: {
      "circle-radius": radi,
      "circle-color": capa === "on_es_diu" ? colorPunt : llegeixToken(estil, "--map-pin-ring"),
      "circle-stroke-color": capa === "on_es_diu" ? llegeixToken(estil, "--map-pin-ring") : colorPunt,
      "circle-stroke-width":
        enPixels(estil, "--marca-map-punt-vora", midaArrel) * (capa === "on_es_diu" ? 1 : 1.6),
    },
  });
  const densitat = window.devicePixelRatio || 1;
  mapa.addImage("rombe-comunitat", imatgeRombe(estil, midaArrel, densitat), { pixelRatio: densitat });
  mapa.addLayer({
    id: "comunitat",
    type: "symbol",
    source: "llocs",
    filter: ["==", ["get", "forma"], "rombe"],
    layout: { "icon-image": "rombe-comunitat", "icon-allow-overlap": true },
  });
  mapa.addLayer({
    id: "etiquetes",
    type: "symbol",
    source: "llocs",
    layout: {
      "text-field": ["get", "nom"],
      "text-font": FONT_ETIQUETES,
      "text-size": Number.parseFloat(llegeixToken(estil, "--marca-map-etiqueta-minim")),
      "text-anchor": "top",
      "text-offset": [0, 0.9],
      "text-optional": true,
    },
    paint: {
      "text-color": llegeixToken(estil, "--map-label"),
      "text-halo-color": llegeixToken(estil, "--marca-map-halo"),
      "text-halo-width": enPixels(estil, "--marca-map-halo-etiqueta", midaArrel) / 2,
    },
  });
}

const CAPES_DE_PUNTS = ["zones", "viquidites", "comunitat"] as const;

export function MapaAtles({
  punts,
  capa,
  resum,
}: {
  punts: readonly PuntDelMapa[];
  capa: Capa;
  resum: string;
}) {
  const [estat, setEstat] = useState<Estat>("carregant");
  const [puntsVisibles, setPuntsVisibles] = useState<number | null>(null);

  const contenidor = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const estil = getComputedStyle(node);
      const midaArrel = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      const limits = limitsDelsPunts(punts);
      const marge = enPixels(estil, "--space-12", midaArrel);
      const requadre = llegeixLimits(llegeixToken(estil, "--marca-map-bbox"));
      const mapa = new maplibregl.Map({
        container: node,
        style: ESTIL_BASE,
        ...(requadre ? { bounds: requadre } : {}),
        locale: { ...TEXTOS_MAPLIBRE, "Map.Title": resum },
        attributionControl: { compact: true },
        keyboard: false,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: false,
      });
      mapa.getCanvas().tabIndex = -1;
      mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      if (limits && punts.length === 1) {
        mapa.jumpTo({ center: [limits[0], limits[1]], zoom: ZOOM_UN_PUNT });
      } else if (limits) {
        mapa.fitBounds(limits, { padding: marge, maxZoom: ZOOM_MAXIM_AJUST, animate: false });
      }
      mapa.on("load", () => {
        pintaCapes(mapa, estil, punts, capa);
        const enAcabarDePintar = () => {
          mapa.off("idle", enAcabarDePintar);
          setPuntsVisibles(mapa.queryRenderedFeatures({ layers: [...CAPES_DE_PUNTS] }).length);
          setEstat("carregat");
        };
        mapa.on("idle", enAcabarDePintar);
      });
      mapa.on("error", () => {
        if (!mapa.isStyleLoaded()) setEstat("error");
      });
      return () => {
        mapa.remove();
      };
    },
    [punts, capa, resum],
  );

  return (
    <div className={estils.marcMapa} data-estat={estat} data-punts-visibles={puntsVisibles ?? undefined}>
      <div ref={contenidor} className={estils.mapa} />
      {estat === "error" ? (
        <p className={estils.error} role="status">
          No hem pogut carregar el mapa. La llista de llocs continua disponible.
        </p>
      ) : null}
    </div>
  );
}
