import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  VARIABLES_SECRETES,
  errorsMarquesPendents,
  errorsRegistreSupabase,
  errorsUrlPublicacio,
  fitxersFontPublicats,
  secretsAlContingut,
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
const OPCIO_PENDENTS = "--amb-pendents-legals";
const ambPendentsLegals = process.argv.includes(OPCIO_PENDENTS);
const OPCIONS = [OPCIO_EMULADOR, OPCIO_SENSE_REGISTRE, OPCIO_PENDENTS];
const arguments_ = process.argv.slice(2).filter((a) => !OPCIONS.includes(a));
if (arguments_.length === 0) {
  console.error(
    `Ús: pnpm comprova:publicacio [${OPCIO_EMULADOR}] [${OPCIO_SENSE_REGISTRE}] [${OPCIO_PENDENTS}] <URL> | <carpeta>…\n${OPCIO_EMULADOR}: només contra \`netlify serve\` en local.\n${OPCIO_SENSE_REGISTRE}: només a la CI i en local, sense el Supabase Auth remot (vegeu docs/desplegament.md).\n${OPCIO_PENDENTS}: només a la CI i en local, mentre falten les dades legals de src/domini/privacitat.ts.`,
  );
  process.exit(2);
}

const errors: string[] = [];
for (const desti of arguments_) {
  if (/^https?:\/\//.test(desti)) {
    errors.push(
      ...(await errorsUrlPublicacio(
        new URL(desti),
        (url) => fetch(url, { redirect: "manual", headers: { "accept-encoding": "identity" } }),
        { emuladorNetlifyServe, ambPendentsLegals },
      )),
    );
  } else {
    const secrets = Object.fromEntries(VARIABLES_SECRETES.map((nom) => [nom, process.env[nom]]));
    for (const f of fitxers(desti)) {
      for (const secret of secretsAlContingut(readFileSync(f, "latin1"), secrets))
        errors.push(
          `${f}: la carpeta publicada conté ${secret}. Els secrets només poden viure a les variables d'entorn del servidor.`,
        );
      if (!ambPendentsLegals && /\.(?:html|rsc|txt|json|js)$/.test(f))
        errors.push(...errorsMarquesPendents(readFileSync(f, "utf8"), f));
    }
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
  `Publicació correcta: ${arguments_.join(", ")}${emuladorNetlifyServe ? ` (${OPCIO_EMULADOR}: sense comprovar la coincidència del nonce)` : ""}${senseRegistreSupabase ? ` (${OPCIO_SENSE_REGISTRE}: registre de Supabase Auth no comprovat)` : ""}${ambPendentsLegals ? ` (${OPCIO_PENDENTS}: NO publicable, queden dades legals pendents)` : ""}`,
);
