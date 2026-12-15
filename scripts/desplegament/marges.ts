import type { Page } from "@playwright/test";

export interface RutaPublica {
  readonly nom: string;
  /** Ruta de l'App Router de la carpeta `src/app` (p. ex. `/dita/[id]`); `null` per a la pàgina 404. */
  readonly patro: string | null;
  readonly cami: string;
}

export const RUTES_PUBLIQUES: readonly RutaPublica[] = [
  { nom: "portada", patro: "/", cami: "/" },
  { nom: "cerca", patro: "/cerca", cami: "/cerca?q=pages" },
  { nom: "poble", patro: "/lloc/[slug]", cami: "/lloc/manresa" },
  { nom: "fitxa", patro: "/dita/[id]", cami: "/dita/vq-1e5e2aec15" },
  { nom: "privacitat", patro: "/privacitat", cami: "/privacitat" },
  { nom: "donacions", patro: "/donacions", cami: "/donacions" },
  { nom: "aporta", patro: "/aporta", cami: "/aporta" },
  { nom: "mapa", patro: "/mapa", cami: "/mapa" },
  { nom: "panell-entrada", patro: "/panell/entra", cami: "/panell/entra" },
  { nom: "panell", patro: "/panell", cami: "/panell" },
  { nom: "404", patro: null, cami: "/aquesta-ruta-no-existeix" },
];

export interface FinestraMarges {
  readonly nom: string;
  readonly amplada: number;
  readonly alcada: number;
}

export const FINESTRES_MARGES: readonly FinestraMarges[] = [
  { nom: "320", amplada: 320, alcada: 640 },
  { nom: "360", amplada: 360, alcada: 740 },
  { nom: "390", amplada: 390, alcada: 844 },
  { nom: "430", amplada: 430, alcada: 932 },
  { nom: "844x390", amplada: 844, alcada: 390 },
];

export const TOLERANCIA_MARGES_PX = 2;

export interface Vora {
  readonly element: string;
  /** Distància en px entre la vora de la pantalla i l'element més proper a aquesta vora. */
  readonly marge: number;
}

export interface MesuraMarges {
  readonly pantalla: number;
  readonly contingut: number;
  readonly esquerra: Vora | null;
  readonly dreta: Vora | null;
}

export async function mesuraMarges(page: Page): Promise<MesuraMarges> {
  return page.evaluate(() => {
    const arrel = document.documentElement;
    const elements = [...document.querySelectorAll("main *")].filter((e) => {
      const caixa = e.getBoundingClientRect();
      const posicio = getComputedStyle(e).position;
      return caixa.width > 0 && caixa.height > 0 && posicio !== "absolute" && posicio !== "fixed";
    });
    let esquerra: { element: string; marge: number } | null = null;
    let dreta: { element: string; marge: number } | null = null;
    for (const e of elements) {
      const caixa = e.getBoundingClientRect();
      const etiqueta = `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(" ")[0] ?? ""}`;
      if (esquerra === null || caixa.left < esquerra.marge)
        esquerra = {
          element: etiqueta,
          marge: caixa.left,
        };
      const marge = arrel.clientWidth - caixa.right;
      if (dreta === null || marge < dreta.marge)
        dreta = {
          element: etiqueta,
          marge,
        };
    }
    return { pantalla: arrel.clientWidth, contingut: arrel.scrollWidth, esquerra, dreta };
  });
}

const COM_CORREGIR =
  "Un element del contingut és més ample que la columna que li toca. Cerca-la amb les eines del navegador (element amb dreta fora de la pantalla) i fes-la fluida: a una graella o fila de CSS (display: grid) posa-hi grid-template-columns: minmax(0, 1fr) perquè la pista no creixi fins al contingut mínim dels fills; als camps i a les files flexibles, min-width: 0. No amaguis el desbordament (overflow, 100vw): només l'amagaries.";

export function errorsMarges(mesura: MesuraMarges, context: string): string[] {
  const errors: string[] = [];
  if (mesura.contingut > mesura.pantalla)
    errors.push(
      `${context}: la pàgina fa ${String(mesura.contingut)} px d'ample i la pantalla ${String(mesura.pantalla)} px (desplaçament horitzontal). ${COM_CORREGIR}`,
    );
  const { esquerra, dreta } = mesura;
  if (esquerra === null || dreta === null)
    return [...errors, `${context}: el <main> no té cap contingut per mesurar.`];
  if (Math.abs(esquerra.marge - dreta.marge) > TOLERANCIA_MARGES_PX)
    errors.push(
      `${context}: el contingut té ${String(Math.round(esquerra.marge))} px de marge a l'esquerra (${esquerra.element}) i ${String(Math.round(dreta.marge))} px a la dreta (${dreta.element}); la diferència màxima és ${String(TOLERANCIA_MARGES_PX)} px. ${COM_CORREGIR}`,
    );
  return errors;
}
