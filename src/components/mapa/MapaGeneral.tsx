"use client";

import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useState } from "react";
import { RADI_MAXIM_PX, RADI_MINIM_PX } from "@/domini/mapa-general";
import type { PuntGeneral } from "@/domini/mapa-general";
import { nomPresentat } from "@/domini/llocs";
import { llegeixLimits } from "@/domini/mapa";
import { enPixels, llegeixToken } from "./tokens";
import estils from "./mapa.module.css";

const ESTIL_BASE = "https://tiles.openfreemap.org/styles/liberty";
const CAPA_PUNTS = "punts-generals";

const TEXTOS_MAPLIBRE = {
  "NavigationControl.ZoomIn": "Apropa",
  "NavigationControl.ZoomOut": "Allunya",
  "NavigationControl.ResetBearing": "Orienta al nord",
  "AttributionControl.ToggleAttribution": "Mostra o amaga l'atribució",
  "AttributionControl.MapFeedback": "Comenta el mapa",
};

type Estat = "carregant" | "carregat" | "error";

function finestraDelPunt(punt: PuntGeneral): HTMLElement {
  const contingut = document.createElement("div");
  contingut.className = estils.finestra ?? "";
  const titol = document.createElement("strong");
  titol.textContent = nomPresentat(punt.nom);
  const recompte = document.createElement("p");
  recompte.textContent = `${String(punt.nDites)} ${punt.nDites === 1 ? "dita" : "dites"}`;
  const enllac = document.createElement("a");
  enllac.textContent = "Vegeu les dites d'aquest lloc";
  enllac.href = `/lloc/${encodeURIComponent(punt.slug)}`;
  contingut.append(titol, recompte, enllac);
  return contingut;
}

function pintaPunts(mapa: maplibregl.Map, estil: CSSStyleDeclaration, punts: readonly PuntGeneral[]) {
  const midaArrel = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  for (const c of mapa.getStyle().layers) {
    if (c.type === "background")
      mapa.setPaintProperty(c.id, "background-color", llegeixToken(estil, "--map-bg"));
    if (c.type === "fill" && /water|ocean/.test(c.id))
      mapa.setPaintProperty(c.id, "fill-color", llegeixToken(estil, "--map-water"));
  }
  mapa.addSource("punts-generals", {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      features: punts.map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lon, p.lat] },
        properties: { slug: p.slug, nom: p.nom, n: p.nDites },
      })),
    },
  });
  const maxim = punts.reduce((m, p) => Math.max(m, p.nDites), 1);
  const escala = (RADI_MAXIM_PX - RADI_MINIM_PX) / Math.sqrt(maxim);
  mapa.addLayer({
    id: CAPA_PUNTS,
    type: "circle",
    source: "punts-generals",
    layout: { "circle-sort-key": ["*", -1, ["get", "n"]] },
    paint: {
      "circle-radius": [
        "min",
        RADI_MAXIM_PX,
        ["max", RADI_MINIM_PX, ["+", RADI_MINIM_PX, ["*", escala, ["sqrt", ["get", "n"]]]]],
      ],
      "circle-color": llegeixToken(estil, "--map-pin"),
      "circle-opacity": 0.55,
      "circle-stroke-color": llegeixToken(estil, "--map-pin"),
      "circle-stroke-width": enPixels(estil, "--marca-map-punt-vora", midaArrel),
    },
  });
}

export function MapaGeneral({ punts }: { punts: readonly PuntGeneral[] }) {
  const [estat, setEstat] = useState<Estat>("carregant");
  const [puntsVisibles, setPuntsVisibles] = useState<number | null>(null);

  const contenidor = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const estil = getComputedStyle(node);
      const requadre = llegeixLimits(llegeixToken(estil, "--marca-map-bbox"));
      const mapa = new maplibregl.Map({
        container: node,
        style: ESTIL_BASE,
        ...(requadre ? { bounds: requadre } : {}),
        locale: { ...TEXTOS_MAPLIBRE, "Map.Title": "Mapa general: on es diuen les dites" },
        attributionControl: { compact: true },
        keyboard: false,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: false,
      });
      mapa.getCanvas().tabIndex = -1;
      mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      mapa.on("load", () => {
        pintaPunts(mapa, estil, punts);
        const enAcabarDePintar = () => {
          mapa.off("idle", enAcabarDePintar);
          const visibles = mapa.queryRenderedFeatures({ layers: [CAPA_PUNTS] });

          setPuntsVisibles(visibles.length);
          node.dataset["puntsPantalla"] = JSON.stringify(
            punts.flatMap((p) => {
              const { x, y } = mapa.project([p.lon, p.lat]);
              return mapa.queryRenderedFeatures(mapa.project([p.lon, p.lat]), { layers: [CAPA_PUNTS] })
                .length === 0
                ? []
                : [{ x: Math.round(x), y: Math.round(y), slug: p.slug }];
            }),
          );
          setEstat("carregat");
        };
        mapa.on("idle", enAcabarDePintar);
      });
      mapa.on("error", () => {
        if (!mapa.isStyleLoaded()) setEstat("error");
      });
      mapa.on("click", CAPA_PUNTS, (e) => {
        const propietats = e.features?.[0]?.properties;
        if (!propietats) return;
        const punt = {
          slug: String(propietats["slug"]),
          nom: String(propietats["nom"]),
          nDites: Number(propietats["n"]),
          lat: 0,
          lon: 0,
        };
        const posicio = e.lngLat;
        new maplibregl.Popup({ closeButton: true, focusAfterOpen: true })
          .setLngLat(posicio)
          .setDOMContent(finestraDelPunt(punt))
          .addTo(mapa);
      });
      return () => {
        mapa.remove();
      };
    },
    [punts],
  );

  return (
    <div className={estils.marcMapa} data-estat={estat} data-punts-visibles={puntsVisibles ?? undefined}>
      <div ref={contenidor} className={estils.mapa} data-mapa-general="" />
      {estat === "error" ? (
        <p className={estils.error} role="status">
          No hem pogut carregar el mapa.
        </p>
      ) : null}
    </div>
  );
}
