import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const ORIGEN = process.argv[2];
if (!ORIGEN) {
  throw new Error(
    "Indica el camí de llocs-wikidata.json (identitat/definitiva/mapa/dades/llocs-wikidata.json del Dissenyador gràfic).",
  );
}
const DESTI = join(import.meta.dirname, "..", "..", "dades", "font", "llocs_coordenades_wikidata.csv");

const Lloc = z.object({ qid: z.string(), lat: z.number(), lon: z.number() });
const Fitxer = z.object({ pagines: z.record(z.string(), Lloc), extra: z.record(z.string(), Lloc) });

const cella = (valor: string): string => (/[",\r\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor);

const perClau = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : a > b ? 1 : 0);

const dades = Fitxer.parse(JSON.parse(readFileSync(ORIGEN, "utf8")));
const files = [
  ["clau", "origen_clau", "qid", "lat", "lon"],
  ...Object.entries(dades.pagines)
    .sort(perClau)
    .map(([clau, l]) => [clau, "pagina_viquidites", l.qid, String(l.lat), String(l.lon)]),
  ...Object.entries(dades.extra)
    .sort(perClau)
    .map(([clau, l]) => [clau, "nom", l.qid, String(l.lat), String(l.lon)]),
];
writeFileSync(DESTI, files.map((f) => f.map(cella).join(",")).join("\r\n") + "\r\n");
console.log(`Escrites ${String(files.length - 1)} coordenades de Wikidata (CC0) a ${DESTI}`);
