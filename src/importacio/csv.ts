import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

export type Fila = Record<string, string>;

export function llegeixCsv(carpeta: string, fitxer: string): Fila[] {
  return parse(readFileSync(join(carpeta, fitxer), "utf8"), {
    columns: true,
    skip_empty_lines: true,
    bom: true,
  });
}

export function camp(fila: Fila, nom: string): string {
  const valor = fila[nom];
  if (valor === undefined) throw new Error(`Falta la columna «${nom}» al CSV.`);
  return valor;
}

export function llista(valor: string): string[] {
  return valor
    .split(";")
    .map((x) => x.trim())
    .filter((x) => x !== "");
}
