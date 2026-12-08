import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { errorsPublicacio, esHostNetlifyApp, fitxersFontPublicats } from "./publicacio";

function fitxers(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nom) => {
    const cami = join(carpeta, nom);
    return statSync(cami).isDirectory() ? fitxers(cami) : [cami];
  });
}

const OPCIO_EMULADOR = "--emulador-netlify-serve";
const emuladorNetlifyServe = process.argv.includes(OPCIO_EMULADOR);
const arguments_ = process.argv.slice(2).filter((a) => a !== OPCIO_EMULADOR);
if (arguments_.length === 0) {
  console.error(
    `Ús: pnpm comprova:publicacio [${OPCIO_EMULADOR}] <URL> | <carpeta>…\n${OPCIO_EMULADOR}: només contra \`netlify serve\` en local (vegeu docs/desplegament.md).`,
  );
  process.exit(2);
}

const errors: string[] = [];
for (const desti of arguments_) {
  if (/^https?:\/\//.test(desti)) {
    const base = new URL(desti);
    errors.push(
      ...(await errorsPublicacio(
        (ruta) =>
          fetch(new URL(ruta, base), { redirect: "manual", headers: { "accept-encoding": "identity" } }),
        { emuladorNetlifyServe, hostNetlifyApp: esHostNetlifyApp(base.hostname) },
      )),
    );
  } else {
    errors.push(
      ...fitxersFontPublicats(fitxers(desti).map((f) => relative(desti, f))).map(
        (f) =>
          `${desti}/${f}: la carpeta publicada conté un fitxer font o d'entorn. Publica només la sortida de \`pnpm build\`.`,
      ),
    );
  }
}

if (errors.length > 0) {
  console.error(`La publicació no és segura (${String(errors.length)} problemes):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(
  `Publicació correcta: ${arguments_.join(", ")}${emuladorNetlifyServe ? ` (${OPCIO_EMULADOR}: sense comprovar la coincidència del nonce)` : ""}`,
);
