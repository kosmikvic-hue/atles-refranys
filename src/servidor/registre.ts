import "server-only";

const CAMPS_PERMESOS = ["esdeveniment", "tipus", "resultat", "motiu", "entorn", "codi", "error"] as const;
export type CampRegistre = (typeof CAMPS_PERMESOS)[number];
export type Camps = Partial<Record<CampRegistre, string | number | boolean>>;

/** Només surten els camps de la llista blanca: mai IP, galetes, hashos, tokens ni capçaleres. */
export function filtraCamps(camps: Readonly<Record<string, unknown>>): Camps {
  const nets: Camps = {};
  for (const camp of CAMPS_PERMESOS) {
    const valor = camps[camp];
    if (typeof valor === "string") nets[camp] = valor.slice(0, 200);
    else if (typeof valor === "number" || typeof valor === "boolean") nets[camp] = valor;
  }
  return nets;
}

export function descriuError(error: unknown): string {
  if (error instanceof Error) {
    const codi = "code" in error && typeof error.code === "string" ? ` ${error.code}` : "";
    return `${error.name}${codi}`;
  }
  return typeof error;
}

export function registra(nivell: "avis" | "error", camps: Readonly<Record<string, unknown>>): void {
  const linia = JSON.stringify({ nivell, ...filtraCamps(camps) });
  if (nivell === "error") console.error(linia);
  else console.warn(linia);
}
