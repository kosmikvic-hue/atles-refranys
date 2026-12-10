import { formatNombre } from "./text";

export interface XifresPortada {
  dites: number;
  localitzades: number;
  ambSignificat: number;
}

export interface TargetaXifra {
  id: keyof XifresPortada;
  etiqueta: string;
  /** Enllaç a la pàgina on es poden veure les dites comptades; sense enllaç, la targeta és informativa. */
  href: string | null;
  /** Text de la xifra, o null si no s'ha pogut llegir. */
  valor: string | null;
}

const TARGETES: readonly Pick<TargetaXifra, "id" | "etiqueta" | "href">[] = [
  { id: "dites", etiqueta: "dites i refranys registrats", href: "/cerca" },
  { id: "localitzades", etiqueta: "dites localitzades al mapa", href: "/mapa" },
  { id: "ambSignificat", etiqueta: "dites amb significat", href: null },
];

export function targetesXifres(xifres: XifresPortada | null): TargetaXifra[] {
  return TARGETES.map((t) => ({ ...t, valor: xifres === null ? null : formatNombre(xifres[t.id]) }));
}
