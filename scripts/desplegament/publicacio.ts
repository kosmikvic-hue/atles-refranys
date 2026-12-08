import { CAPCALERES_SEGURETAT } from "../../src/seguretat/capcaleres";

export type Obtenidor = (ruta: string) => Promise<Response>;

export const RUTES_FONT: readonly string[] = [
  "/package.json",
  "/pnpm-lock.yaml",
  "/README.md",
  "/SECURITY.md",
  "/AGENTS.md",
  "/netlify.toml",
  "/next.config.ts",
  "/tsconfig.json",
  "/src/proxy.ts",
  "/src/seguretat/capcaleres.ts",
  "/src/app/page.tsx",
  "/supabase/migrations/20261207212010_esquema_inicial.sql",
  "/docs/desplegament.md",
  "/.env",
  "/.env.local",
  "/.env.example",
  "/.env.production",
  "/.next/BUILD_ID",
];

const FITXER_FONT =
  /(^|\/)(\.env[^/]*|package\.json|pnpm-lock\.yaml|README\.md|tsconfig\.json)$|\.(tsx?|sql|mts|cts)$/;

const COM_CORREGIR =
  "Com corregir-ho: publica només la sortida de `pnpm build` (netlify.toml: publish = \".next\" amb l'adaptador de Next.js) i desplega sempre des d'una exportació neta (`git archive`), mai des de la carpeta de treball.";

export function fitxersFontPublicats(fitxers: readonly string[]): string[] {
  return fitxers.filter((f) => FITXER_FONT.test(f) && !f.endsWith(".d.ts"));
}

export async function errorsFitxersFont(obte: Obtenidor): Promise<string[]> {
  const errors: string[] = [];
  for (const ruta of RUTES_FONT) {
    const resposta = await obte(ruta);
    if (resposta.status < 400) {
      errors.push(
        `${ruta} respon ${String(resposta.status)}: s'està publicant un fitxer font. ${COM_CORREGIR}`,
      );
    }
  }
  return errors;
}

export function errorsCapcaleres(capcaleres: Headers, context: string, ambCsp: boolean): string[] {
  const errors: string[] = [];
  for (const [nom, esperat] of Object.entries(CAPCALERES_SEGURETAT)) {
    const valor = capcaleres.get(nom);
    if (valor === null)
      errors.push(`${context}: falta ${nom}. Ha de valer «${esperat}» (src/seguretat/capcaleres.ts).`);
    else if (valor !== esperat)
      errors.push(
        `${context}: ${nom} val «${valor}» i hauria de valer «${esperat}». Si surt repetit o barrejat, una altra capa (netlify.toml, Netlify o next.config.ts) també l'afegeix: deixa-la només a src/seguretat/capcaleres.ts.`,
      );
  }
  const csp = capcaleres.get("content-security-policy");
  if (!ambCsp) {
    if (csp !== null && /,\s*default-src/.test(csp)) errors.push(`${context}: la CSP surt duplicada.`);
    return errors;
  }
  if (csp === null) return [...errors, `${context}: falta Content-Security-Policy (la posa src/proxy.ts).`];
  const nonces = csp.match(/'nonce-[A-Za-z0-9+/=]+'/g) ?? [];
  if (nonces.length !== 1)
    errors.push(`${context}: la CSP ha de tenir exactament un nonce i en té ${String(nonces.length)}.`);
  if (!/(^|;)\s*frame-ancestors 'none'(;|$)/.test(csp))
    errors.push(`${context}: la CSP no té «frame-ancestors 'none'».`);
  if (/,\s*default-src/.test(csp)) errors.push(`${context}: la CSP surt duplicada.`);
  return errors;
}

export const nonceDe = (capcaleres: Headers): string | null =>
  /'nonce-([^']+)'/.exec(capcaleres.get("content-security-policy") ?? "")?.[1] ?? null;

export async function errorsPublicacio(obte: Obtenidor): Promise<string[]> {
  const errors = await errorsFitxersFont(obte);
  const portada = await obte("/");
  if (portada.status !== 200)
    return [...errors, `La portada respon ${String(portada.status)} en lloc de 200.`];
  errors.push(...errorsCapcaleres(portada.headers, "portada (HTML)", true));
  const html = await portada.text();
  const segona = await obte("/");
  const nonce = nonceDe(portada.headers);
  if (nonce !== null && nonce === nonceDe(segona.headers))
    errors.push(
      "Dues peticions a la portada reben el mateix nonce: la CSP ha de generar-ne un de nou a cada petició (src/proxy.ts).",
    );
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  if (nonce !== null && scripts.some((s) => !s.includes(`nonce="${nonce}"`)))
    errors.push("Hi ha scripts de la portada sense el nonce de la CSP.");
  const estatic = /["'](\/_next\/static\/[^"']+\.(?:js|css))["']/.exec(html)?.[1];
  if (estatic === undefined) return [...errors, "No s'ha trobat cap fitxer de /_next/static a la portada."];
  for (const ruta of [estatic, "/marca/favicon-32.png"]) {
    const resposta = await obte(ruta);
    if (resposta.status !== 200) errors.push(`${ruta} respon ${String(resposta.status)} en lloc de 200.`);
    errors.push(...errorsCapcaleres(resposta.headers, ruta, false));
  }
  return errors;
}
