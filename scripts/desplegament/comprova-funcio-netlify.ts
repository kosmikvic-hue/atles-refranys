import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { BlobsServer } from "@netlify/blobs/server";
import { creaNonce } from "../../src/seguretat/capcaleres";
import {
  CARPETA_FUNCIO,
  MANIFEST_FUNCIO,
  RUTES_FUNCIO,
  errorsManifestFuncio,
  errorsRespostaFuncio,
  peticioDeLEdge,
} from "./funcio-netlify";

type Gestor = (peticio: Request, context: unknown) => Promise<Response>;

function esModulDeGestor(modul: unknown): modul is { default: Gestor } {
  return (
    typeof modul === "object" && modul !== null && "default" in modul && typeof modul.default === "function"
  );
}

const CONTEXT_FUNCIO = {
  account: { id: "local" },
  deploy: { id: "local" },
  site: { id: "local" },
  requestId: "local",
  waitUntil: () => undefined,
  geo: {},
  ip: "127.0.0.1",
  cookies: { get: () => undefined, set: () => undefined, delete: () => undefined },
  server: { region: "local" },
};

const funcio = join(resolve(process.argv[2] ?? "."), CARPETA_FUNCIO);
const errors = errorsManifestFuncio(JSON.parse(readFileSync(join(funcio, MANIFEST_FUNCIO), "utf8")));

const carpetaBlobs = mkdtempSync(join(tmpdir(), "atles-blobs-"));
const token = crypto.randomUUID();
const blobs = new BlobsServer({ directory: carpetaBlobs, token });
const { port } = await blobs.start();
const urlBlobs = `http://127.0.0.1:${String(port)}`;
process.env["NETLIFY_BLOBS_CONTEXT"] = Buffer.from(
  JSON.stringify({
    edgeURL: urlBlobs,
    uncachedEdgeURL: urlBlobs,
    siteID: "atles-local",
    deployID: "local",
    primaryRegion: "us-east-1",
    token,
  }),
).toString("base64");

process.chdir(funcio);
const modul: unknown = await import(pathToFileURL(join(funcio, "___netlify-server-handler.mjs")).href);
if (!esModulDeGestor(modul))
  throw new Error(`${CARPETA_FUNCIO}/___netlify-server-handler.mjs no exporta cap gestor.`);

for (const ruta of RUTES_FUNCIO) {
  const nonce = creaNonce();
  const peticio = peticioDeLEdge(new URL(ruta, "https://atles-refranys.netlify.app"), nonce);
  const resposta = await modul.default(peticio, CONTEXT_FUNCIO);
  errors.push(
    ...errorsRespostaFuncio(
      { ruta, estat: resposta.status, capcaleres: resposta.headers, html: await resposta.text() },
      nonce,
    ),
  );
}

await blobs.stop();
rmSync(carpetaBlobs, { recursive: true, force: true });

if (errors.length > 0) {
  console.error(
    `La funció de Netlify no respecta el nonce de l'edge (${String(errors.length)} problemes):\n- ${errors.join("\n- ")}`,
  );
  process.exit(1);
}
console.log(
  `Funció de Netlify correcta: proxy desactivat a la funció i nonce de l'edge a tots els <script> (${RUTES_FUNCIO.join(", ")}).`,
);
process.exit(0);
