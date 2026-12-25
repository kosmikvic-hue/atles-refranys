"use client";

import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import Link from "next/link";
import { useCallback, useState } from "react";
import { puntsDinsLimits, RADI_MAXIM_PX, RADI_MINIM_PX } from "@/domini/mapa-general";
import type { PuntGeneral } from "@/domini/mapa-general";
import { nomPresentat } from "@/domini/llocs";
import { llegeixLimits } from "@/domini/mapa";
import { formatNombre } from "@/domini/text";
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

export interface PanellLlocInicial {
  slug: string;
  nom: string;
  nDites: number;
  dites: readonly { id: string; text: string }[];
}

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

function pintaPunts(
  mapa: maplibregl.Map,
  estil: CSSStyleDeclaration,
  punts: readonly PuntGeneral[],
  maxim: number,
) {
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
  const escala = (RADI_MAXIM_PX - RADI_MINIM_PX) / Math.sqrt(Math.max(maxim, 1));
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
      "circle-opacity": 0.65,
      "circle-stroke-color": llegeixToken(estil, "--map-pin-ring"),
      "circle-stroke-width": enPixels(estil, "--marca-map-punt-vora", midaArrel),
    },
  });
}

function llegeixPuntDePropietats(propietats: Record<string, unknown>): PuntGeneral {
  return {
    slug: String(propietats["slug"]),
    nom: String(propietats["nom"]),
    nDites: Number(propietats["n"]),
    lat: 0,
    lon: 0,
  };
}

export function MapaGeneral({
  punts,
  panellInicial = null,
}: {
  punts: readonly PuntGeneral[];
  panellInicial?: PanellLlocInicial | null;
}) {
  const [estatPrincipal, setEstatPrincipal] = useState<Estat>("carregant");
  const [estatRequadre, setEstatRequadre] = useState<Estat>("carregant");
  const [visiblesPrincipal, setVisiblesPrincipal] = useState<number | null>(null);
  const [visiblesRequadre, setVisiblesRequadre] = useState<number>(0);
  const [puntRequadreObert, setPuntRequadreObert] = useState<PuntGeneral | null>(null);
  const [puntPrincipalAlguer, setPuntPrincipalAlguer] = useState<PuntGeneral | null>(null);
  const [panell, setPanell] = useState<PanellLlocInicial | null>(panellInicial);
  const [carregantPanell, setCarregantPanell] = useState(false);

  const maxim = punts.reduce((m, p) => Math.max(m, p.nDites), 1);

  const seleccionaLloc = useCallback((punt: PuntGeneral) => {
    setPanell({ slug: punt.slug, nom: punt.nom, nDites: punt.nDites, dites: [] });
    setCarregantPanell(true);
    void fetch(`/api/llocs/${encodeURIComponent(punt.slug)}/dites`)
      .then((r) => (r.ok ? r.json() : null))
      .then((dades: { lloc?: { slug: string; nom: string; nDites: number }; dites?: { id: string; text: string }[] } | null) => {
        if (dades?.lloc && Array.isArray(dades.dites)) {
          setPanell({
            slug: dades.lloc.slug,
            nom: dades.lloc.nom,
            nDites: dades.lloc.nDites,
            dites: dades.dites,
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        setCarregantPanell(false);
      });
  }, []);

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
        pintaPunts(mapa, estil, punts, maxim);
        const enAcabarDePintar = () => {
          mapa.off("idle", enAcabarDePintar);
          const visibles = mapa.queryRenderedFeatures({ layers: [CAPA_PUNTS] });

          setVisiblesPrincipal(visibles.length);
          node.dataset["puntsPantalla"] = JSON.stringify(
            punts.flatMap((p) => {
              const { x, y } = mapa.project([p.lon, p.lat]);
              return mapa.queryRenderedFeatures(mapa.project([p.lon, p.lat]), { layers: [CAPA_PUNTS] })
                .length === 0
                ? []
                : [{ x: Math.round(x), y: Math.round(y), slug: p.slug }];
            }),
          );
          setEstatPrincipal("carregat");
        };
        mapa.on("idle", enAcabarDePintar);
      });
      mapa.on("error", () => {
        if (!mapa.isStyleLoaded()) setEstatPrincipal("error");
      });
      mapa.on("click", CAPA_PUNTS, (e) => {
        const propietats = e.features?.[0]?.properties;
        if (!propietats) return;
        const punt = llegeixPuntDePropietats(propietats);
        setPuntRequadreObert(null);
        seleccionaLloc(punt);
        new maplibregl.Popup({ closeButton: true, focusAfterOpen: true })
          .setLngLat(e.lngLat)
          .setDOMContent(finestraDelPunt(punt))
          .addTo(mapa);
      });
      return () => {
        mapa.remove();
      };
    },
    [punts, maxim, seleccionaLloc],
  );

  const contenidorRequadre = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const estil = getComputedStyle(node);
      const requadre = llegeixLimits(llegeixToken(estil, "--marca-map-inset-bbox"));
      const puntsRequadre = requadre ? puntsDinsLimits(punts, requadre) : [];
      setPuntPrincipalAlguer(puntsRequadre[0] ?? null);
      const mapa = new maplibregl.Map({
        container: node,
        style: ESTIL_BASE,
        ...(requadre ? { bounds: requadre } : {}),
        locale: { ...TEXTOS_MAPLIBRE, "Map.Title": "Requadre de l'Alguer (Sardenya)" },
        attributionControl: false,
        interactive: false,
        keyboard: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
      mapa.getCanvas().tabIndex = -1;
      mapa.on("load", () => {
        pintaPunts(mapa, estil, puntsRequadre, maxim);
        const enAcabarDePintar = () => {
          mapa.off("idle", enAcabarDePintar);
          const visibles = mapa.queryRenderedFeatures({ layers: [CAPA_PUNTS] });
          setVisiblesRequadre(visibles.length);
          node.dataset["puntsPantalla"] = JSON.stringify(
            puntsRequadre.flatMap((p) => {
              const { x, y } = mapa.project([p.lon, p.lat]);
              return mapa.queryRenderedFeatures(mapa.project([p.lon, p.lat]), { layers: [CAPA_PUNTS] })
                .length === 0
                ? []
                : [{ x: Math.round(x), y: Math.round(y), slug: p.slug }];
            }),
          );
          setEstatRequadre("carregat");
        };
        mapa.on("idle", enAcabarDePintar);
      });
      mapa.on("error", () => {
        if (!mapa.isStyleLoaded()) setEstatRequadre("error");
      });
      mapa.on("click", CAPA_PUNTS, (e) => {
        const propietats = e.features?.[0]?.properties;
        if (!propietats) return;
        const punt = llegeixPuntDePropietats(propietats);
        setPuntRequadreObert(punt);
        seleccionaLloc(punt);
      });
      return () => {
        mapa.remove();
      };
    },
    [punts, maxim, seleccionaLloc],
  );

  const estat: Estat =
    estatPrincipal === "error"
      ? "error"
      : estatPrincipal === "carregat" && estatRequadre !== "carregant"
        ? "carregat"
        : "carregant";
  const puntsVisibles = visiblesPrincipal === null ? undefined : visiblesPrincipal + visiblesRequadre;

  return (
    <div className={estils.graella}>
      <div className={estils.marcMapa} data-estat={estat} data-punts-visibles={puntsVisibles}>
        <div ref={contenidor} className={estils.mapa} data-mapa-general="" />
        <div className={estils.requadreAlguer} data-requadre-alguer="">
          <div ref={contenidorRequadre} className={estils.mapaAlguer} data-mapa-alguer="" />
          {puntPrincipalAlguer ? (
            <button
              type="button"
              className={estils.etiquetaAlguer}
              aria-expanded={puntRequadreObert !== null}
              onClick={() => {
                setPuntRequadreObert((actual) => (actual ? null : puntPrincipalAlguer));
                seleccionaLloc(puntPrincipalAlguer);
              }}
            >
              L’Alguer
            </button>
          ) : (
            <span className={estils.etiquetaAlguer}>L’Alguer</span>
          )}
        </div>
        {puntRequadreObert ? (
          <div className={estils.finestraAlguer} role="dialog" aria-label={nomPresentat(puntRequadreObert.nom)}>
            <div className={estils.finestraAlguerCap}>
              <strong>{nomPresentat(puntRequadreObert.nom)}</strong>
              <button
                type="button"
                className={estils.tancaFinestra}
                aria-label="Tanca"
                onClick={() => {
                  setPuntRequadreObert(null);
                }}
              >
                ×
              </button>
            </div>
            <p>
              {String(puntRequadreObert.nDites)} {puntRequadreObert.nDites === 1 ? "dita" : "dites"}
            </p>
            <Link href={`/lloc/${encodeURIComponent(puntRequadreObert.slug)}`}>
              Vegeu les dites d&apos;aquest lloc
            </Link>
          </div>
        ) : null}
        {estat === "error" ? (
          <p className={estils.error} role="status">
            No hem pogut carregar el mapa.
          </p>
        ) : null}
      </div>

      <aside className={estils.costat} aria-label="Informació del lloc seleccionat">
        {panell ? (
          <>
            <div className={estils.panellCap}>
              <p className={estils.panellEtiqueta}>Lloc seleccionat · Capa «On es diu»</p>
              <div className={estils.panellTitolFila}>
                <h2 className={estils.titolLlista}>{nomPresentat(panell.nom)}</h2>
                <span className={estils.panellRecompte}>
                  {formatNombre(panell.nDites)} {panell.nDites === 1 ? "dita" : "dites"}
                </span>
              </div>
              <p className={estils.nota}>Dites localitzades segons Viquidites i la comunitat.</p>
            </div>

            {carregantPanell ? (
              <p className={estils.nota} role="status">
                Carregant les dites…
              </p>
            ) : panell.dites.length > 0 ? (
              <ul className={estils.panellDites}>
                {panell.dites.map((d) => (
                  <li key={d.id}>
                    <Link className={estils.panellDitaCard} href={`/dita/${d.id}`}>
                      <span>{d.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={estils.nota}>Obre la pàgina del lloc per consultar totes les dites registrades.</p>
            )}

            <Link className={estils.panellEnllacTotes} href={`/lloc/${encodeURIComponent(panell.slug)}`}>
              Vegeu totes les dites de {nomPresentat(panell.nom)} →
            </Link>
          </>
        ) : (
          <p className={estils.nota}>Fes clic en un cercle del mapa per consultar-ne les dites.</p>
        )}

        <div className={estils.panellAporta}>
          <p>
            <strong>Tens un refrany del teu poble?</strong>
          </p>
          <Link href="/aporta">Afegeix-lo a l’Atles →</Link>
        </div>
      </aside>
    </div>
  );
}
