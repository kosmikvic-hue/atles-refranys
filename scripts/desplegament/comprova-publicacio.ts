import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  errorsHostDominiPropi,
  errorsPublicacio,
  errorsRegistreSupabase,
  esHostDominiPropi,
  esHostNetlifyApp,
  fitxersFontPublicats,
} from "./publicacio";

function fitxers(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nom) => {
    const cami = join(carpeta, nom);
    return statSync(cami).isDirectory() ? fitxers(cami) : [cami];
  });
}

const OPCIO_EMULADOR = "--emulador-netlify-serve";
const emuladorNetlifyServe = process.argv.includes(OPCIO_EMULADOR);
const OPCIO_SENSE_REGISTRE = "--sense-registre-supabase";
const senseRegistreSupabase = process.argv.includes(OPCIO_SENSE_REGISTRE);
const arguments_ = process.argv.slice(2).filter((a) => a !== OPCIO_EMULADOR && a !== OPCIO_SENSE_REGISTRE);
if (arguments_.length === 0) {
  console.error(
    `Ús: pnpm comprova:publicacio [${OPCIO_EMULADOR}] [${OPCIO_SENSE_REGISTRE}] <URL> | <carpeta>…\n${OPCIO_EMULADOR}: només contra \`netlify serve\` en local.\n${OPCIO_SENSE_REGISTRE}: només a la CI, que fa servir el Supabase local (sense Auth) (vegeu docs/desplegament.md).`,
  );
  process.exit(2);
}

const errors: string[] = [];
for (const desti of arguments_) {
  if (/^https?:\/\//.test(desti)) {
    const base = new URL(desti);
    const obte = (ruta: string) =>
      fetch(new URL(ruta, base), { redirect: "manual", headers: { "accept-encoding": "identity" } });
    if (esHostDominiPropi(base.hostname)) {
      const host = errorsHostDominiPropi(base, await obte("/"));
      errors.push(...host.errors);
      if (host.errors.length > 0 || host.redirigeix) continue;
    }
    errors.push(
      ...(await errorsPublicacio(obte, {
        emuladorNetlifyServe,
        hostNetlifyApp: esHostNetlifyApp(base.hostname),
      })),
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

if (!senseRegistreSupabase)
  errors.push(
    ...(await errorsRegistreSupabase(
      process.env["SUPABASE_URL"],
      process.env["SUPABASE_ANON_KEY"],
      (url, init) => fetch(url, init),
    )),
  );

if (errors.length > 0) {
  console.error(`La publicació no és segura (${String(errors.length)} problemes):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(
  `Publicació correcta: ${arguments_.join(", ")}${emuladorNetlifyServe ? ` (${OPCIO_EMULADOR}: sense comprovar la coincidència del nonce)` : ""}${senseRegistreSupabase ? ` (${OPCIO_SENSE_REGISTRE}: registre de Supabase Auth no comprovat)` : ""}`,
);
