export type Capa = "on_es_diu" | "sobre_lloc";
export type EstatRevisio = "aprovada" | "en_revisio";
export type TipusPoblacio =
  "territori" | "illa" | "comarca" | "municipi" | "entitat" | "nucli" | "barri" | "area_dialectal" | "altres";

export const ETIQUETA_CAPA: Record<Capa, string> = {
  on_es_diu: "On es diu",
  sobre_lloc: "Dites sobre aquest lloc",
};

/** Majúscula inicial quan el nom obre una etiqueta (títols, targetes, llistes); a la BD es desa tal com és. */
export function nomPresentat(nom: string): string {
  const [primera = "", ...resta] = Array.from(nom);
  return primera.toLocaleUpperCase("ca") + resta.join("");
}

export function resumDelLloc(onEsDiu: string, sobreLloc: string | null): string {
  return sobreLloc === null
    ? `${onEsDiu} es diuen aquí`
    : `${onEsDiu} es diuen aquí · ${sobreLloc} hi fan referència`;
}

export function esCapa(valor: string): valor is Capa {
  return valor === "on_es_diu" || valor === "sobre_lloc";
}

export function estatDeLaRevisio(decisio: string): EstatRevisio {
  return decisio.trim() === "" ? "aprovada" : "en_revisio";
}

export function tipusDeLloc(tipusFont: string): TipusPoblacio {
  if (tipusFont.startsWith("municipi") || tipusFont.startsWith("ciutat")) return "municipi";
  if (tipusFont.startsWith("nucli")) return "nucli";
  if (tipusFont.startsWith("comarca")) return "comarca";
  if (tipusFont.startsWith("illa")) return "illa";
  if (tipusFont.startsWith("territori")) return "territori";
  if (tipusFont.startsWith("àrea dialectal")) return "area_dialectal";
  return "altres";
}

export function esZona(tipus: TipusPoblacio): boolean {
  return tipus === "territori" || tipus === "illa" || tipus === "comarca" || tipus === "area_dialectal";
}

export const TERRITORIS = [
  { slug: "catalunya", nom: "Catalunya", formes: ["Catalunya"] },
  { slug: "pais-valencia", nom: "País Valencià", formes: ["País Valencià"] },
  { slug: "illes-balears", nom: "Illes Balears", formes: ["Illes Balears"] },
  { slug: "franja", nom: "Franja de Ponent", formes: ["Franja de Ponent"] },
  { slug: "andorra", nom: "Andorra", formes: ["Andorra"] },
  { slug: "catalunya-nord", nom: "Catalunya del Nord", formes: ["Catalunya del Nord"] },
  { slug: "alguer", nom: "l'Alguer", formes: ["l'Alguer", "L'Alguer (Sardenya)"] },
  { slug: "carxe", nom: "el Carxe", formes: ["el Carxe", "Carxe (Múrcia)"] },
] as const;

export type SlugTerritori = (typeof TERRITORIS)[number]["slug"];

export function territoriDeLaForma(forma: string): SlugTerritori | null {
  const t = TERRITORIS.find((x) => (x.formes as readonly string[]).includes(forma.trim()));
  return t ? t.slug : null;
}
