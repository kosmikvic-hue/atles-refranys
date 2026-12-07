import { resolve } from "node:path";
import { importa } from "@/importacio/escriu";
import { preparaDades } from "@/importacio/prepara";

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("Falta DATABASE_URL (vegeu .env.example).");
const carpeta = resolve(process.argv[2] ?? "dades/font");
const dades = preparaDades(carpeta);
const recomptes = await importa(url, carpeta, dades);
console.log(JSON.stringify({ preparacio: dades.informe, base_de_dades: recomptes }, null, 2));
