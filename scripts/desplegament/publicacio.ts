import { COM_CONFIGURAR_PAYPAL, enllacPaypalValid } from "../../src/domini/donacions";
import { marquesPendents } from "../../src/domini/privacitat";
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

const HSTS = "strict-transport-security";
const HSTS_MINIM_NETLIFY_APP = 31_536_000;

export const VARIABLES_SECRETES: readonly string[] = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "TURNSTILE_SECRET_KEY",
  "DATABASE_URL",
  "DATABASE_URL_PARTICIPACIO",
];

const URL_POSTGRES_AMB_CONTRASENYA = /postgres(?:ql)?:\/\/[^\s"'`/@:]+:[^\s"'`/@]+@/;

/** Cerca dins el contingut publicat una connexió amb contrasenya o el valor d'una variable secreta. */
export function secretsAlContingut(
  contingut: string,
  secrets: Readonly<Record<string, string | undefined>>,
): string[] {
  const trobats = Object.entries(secrets)
    .filter(([, valor]) => valor !== undefined && valor.length >= 12 && contingut.includes(valor))
    .map(([nom]) => nom);
  return URL_POSTGRES_AMB_CONTRASENYA.test(contingut)
    ? [...trobats, "connexió postgres:// amb contrasenya"]
    : trobats;
}

export const esHostNetlifyApp = (hostname: string): boolean => hostname.endsWith(".netlify.app");

export const DOMINI_PROPI = "atlesderefranys.cat";
export const HOSTS_DOMINI_PROPI: readonly string[] = [DOMINI_PROPI, `www.${DOMINI_PROPI}`];
export const esHostDominiPropi = (hostname: string): boolean => HOSTS_DOMINI_PROPI.includes(hostname);

const ESTATS_REDIRECCIO = [301, 302, 307, 308];

export interface ResultatHostPropi {
  errors: string[];
  /** URL https de l'altre host propi a la qual redirigeix l'arrel; `null` si no redirigeix. */
  seguiment: URL | null;
}

/** Al domini propi s'exigeix https. Si l'arrel redirigeix, només s'accepta cap a https d'un host propi i es retorna la destinació per comprovar-la. */
export function errorsHostDominiPropi(base: URL, resposta: Response): ResultatHostPropi {
  if (base.protocol !== "https:")
    return {
      errors: [
        `${base.href}: el domini propi s'ha de comprovar per https. Fes servir https://${base.hostname}/.`,
      ],
      seguiment: null,
    };
  if (!ESTATS_REDIRECCIO.includes(resposta.status)) return { errors: [], seguiment: null };
  const desti = resposta.headers.get("location");
  const urlDesti = desti === null ? null : new URL(desti, base);
  if (urlDesti === null || urlDesti.protocol !== "https:" || !esHostDominiPropi(urlDesti.hostname))
    return {
      errors: [
        `${base.hostname} redirigeix a «${desti ?? "(sense Location)"}», que no és https ni un dels hosts propis (${HOSTS_DOMINI_PROPI.join(", ")}). Com corregir-ho: al domini de Netlify, el domini principal i www han de redirigir només entre ells (vegeu docs/domini-atlesderefranys.md).`,
      ],
      seguiment: null,
    };
  return { errors: [], seguiment: urlDesti };
}

/** Comprova una URL de publicació. Al domini propi, segueix una redirecció entre els hosts propis i comprova la destinació amb els mateixos criteris (HSTS exacte inclòs). */
export async function errorsUrlPublicacio(
  base: URL,
  fetchSenseRedireccio: (url: URL) => Promise<Response>,
  opcions: OpcionsPublicacio = {},
): Promise<string[]> {
  let actual = base;
  const errors: string[] = [];
  for (let salts = 0; ; salts++) {
    const obte: Obtenidor = (ruta) => fetchSenseRedireccio(new URL(ruta, actual));
    if (esHostDominiPropi(actual.hostname)) {
      const host = errorsHostDominiPropi(actual, await obte("/"));
      errors.push(...host.errors);
      if (host.errors.length > 0) return errors;
      if (host.seguiment !== null) {
        if (salts >= 3 || host.seguiment.hostname === actual.hostname)
          return [
            ...errors,
            `${base.href}: bucle de redireccions entre els hosts propis. Com corregir-ho: un dels dos hosts (${HOSTS_DOMINI_PROPI.join(", ")}) ha de ser el domini principal i l'altre hi ha de redirigir una sola vegada (vegeu docs/domini-atlesderefranys.md).`,
          ];
        actual = host.seguiment;
        continue;
      }
    }
    errors.push(
      ...(await errorsPublicacio(obte, { ...opcions, hostNetlifyApp: esHostNetlifyApp(actual.hostname) })),
    );
    return errors;
  }
}

const ENLLAC_PAYPAL_DONACIONS = /<a\b[^>]*\sdata-enllac-paypal(?:=""|\s|>)[^>]*>/;

export function errorsEnllacPaypal(html: string, ruta: string): string[] {
  const etiqueta = ENLLAC_PAYPAL_DONACIONS.exec(html)?.[0];
  const href = etiqueta === undefined ? undefined : /\shref="([^"]*)"/.exec(etiqueta)?.[1];
  if (enllacPaypalValid(href?.replaceAll("&amp;", "&")) !== null) return [];
  return [
    `${ruta}: no hi ha un enllaç de PayPal vàlid (${href === undefined ? "només hi ha el marcador" : `href «${href}»`}). Sense l'enllaç real no es pot publicar. ${COM_CONFIGURAR_PAYPAL}`,
  ];
}

export function errorsHstsNetlifyApp(capcaleres: Headers, context: string): string[] {
  const valor = capcaleres.get(HSTS);
  const com =
    "Netlify posa l'HSTS als hosts *.netlify.app i substitueix el nostre; ha de tenir un únic valor amb max-age d'un any o més i includeSubDomains (https://answers.netlify.com/t/19706). Si no és així, revisa si una altra capa (netlify.toml, next.config.ts) en posa un de segon.";
  if (valor === null) return [`${context}: falta ${HSTS}. ${com}`];
  const maxAge = /(?:^|;)\s*max-age=(\d+)\s*(?:;|$)/i.exec(valor)?.[1];
  const errors: string[] = [];
  if (valor.includes(",")) errors.push(`${context}: ${HSTS} surt duplicat («${valor}»). ${com}`);
  else {
    if (maxAge === undefined || Number(maxAge) < HSTS_MINIM_NETLIFY_APP)
      errors.push(
        `${context}: ${HSTS} val «${valor}» i el max-age ha de ser almenys ${String(HSTS_MINIM_NETLIFY_APP)}. ${com}`,
      );
    if (!/(?:^|;)\s*includeSubDomains\s*(?:;|$)/i.test(valor))
      errors.push(`${context}: ${HSTS} val «${valor}» i li falta includeSubDomains. ${com}`);
  }
  return errors;
}

export function errorsCapcaleres(
  capcaleres: Headers,
  context: string,
  ambCsp: boolean,
  hostNetlifyApp = false,
): string[] {
  const errors: string[] = hostNetlifyApp ? errorsHstsNetlifyApp(capcaleres, context) : [];
  for (const [nom, esperat] of Object.entries(CAPCALERES_SEGURETAT)) {
    if (hostNetlifyApp && nom.toLowerCase() === HSTS) continue;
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

const esMarcadorDeNext = (cos: string): boolean => {
  try {
    return JSON.stringify(JSON.parse(cos)) === JSON.stringify({ type: "commonjs" });
  } catch {
    return false;
  }
};

export const CAMI_HUD_NETLIFY = "/.netlify/scripts/hud";
const SRC_HUD_NETLIFY = /\ssrc="\/\.netlify\/scripts\/hud(?:\?[^"#]*)?"/;
const COM_HUD =
  "L'excepció de l'insígnia «Powered by Netlify» és PROVISIONAL i només val a *.netlify.app, per a un sol <script src=\"/.netlify/scripts/hud…\"> per pàgina (vegeu docs/desplegament.md, «Insígnia de Netlify»). Es treu quan Daniel apagui l'insígnia al tauler o quan hi hagi domini propi.";

export const esScriptHudNetlify = (etiqueta: string): boolean => SRC_HUD_NETLIFY.test(etiqueta);

export function errorsNonceScripts(
  html: string,
  nonce: string,
  context: string,
  hostNetlifyApp = false,
): string[] {
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  if (scripts.length === 0) return [`${context}: no hi ha cap <script> per comprovar el nonce.`];
  const sense = scripts.filter((s) => !s.includes(`nonce="${nonce}"`));
  const hud = sense.filter(esScriptHudNetlify);
  const errors: string[] = [];
  if (hud.length > 0 && !hostNetlifyApp)
    errors.push(
      `${context}: hi ha ${String(hud.length)} <script> de l'insígnia de Netlify sense nonce fora d'un host *.netlify.app. ${COM_HUD}`,
    );
  if (hostNetlifyApp && hud.length > 1)
    errors.push(
      `${context}: hi ha ${String(hud.length)} <script> de l'insígnia de Netlify; se n'accepta com a màxim un. ${COM_HUD}`,
    );
  const altres = sense.filter((s) => !esScriptHudNetlify(s));
  if (altres.length > 0)
    errors.push(
      `${context}: ${String(altres.length)} de ${String(scripts.length)} <script> no porten el nonce de la capçalera CSP («${nonce}»), i el navegador els bloquejarà. El nonce de l'HTML ha de sortir del mateix proxy que posa la capçalera: src/proxy.ts s'ha d'executar una sola vegada per petició (a Netlify, només a la funció edge; vegeu docs/desplegament.md).`,
    );
  return errors;
}

const COM_OMPLIR_PENDENTS =
  "Omple la dada a src/domini/privacitat.ts (decisió de Daniel o de l'Advocat Tecnològic) abans de publicar; no l'inventis.";

const ENTITATS: Readonly<Record<string, string>> = {
  "&#x27;": "'",
  "&#39;": "'",
  "&quot;": '"',
  "&amp;": "&",
};

export function errorsMarquesPendents(text: string, on: string): string[] {
  return marquesPendents(text.replace(/&(?:#x27|#39|quot|amp);/g, (e) => ENTITATS[e] ?? e)).map(
    (m) => `${on}: queda la dada pendent «${m}». ${COM_OMPLIR_PENDENTS}`,
  );
}

export interface OpcionsPublicacio {
  /** Només contra `netlify serve`: vegeu docs/desplegament.md, «Llista obligatòria», pas 5. */
  readonly emuladorNetlifyServe?: boolean;
  /** Host *.netlify.app: l'HSTS és el de Netlify (vegeu docs/desplegament.md, «HSTS»). */
  readonly hostNetlifyApp?: boolean;
  /** Només en local i a la CI: deixa passar les dades legals pendents (vegeu docs/desplegament.md). */
  readonly ambPendentsLegals?: boolean;
}

async function errorsFitxersFontEmulador(obte: Obtenidor): Promise<string[]> {
  const errors: string[] = [];
  for (const error of await errorsFitxersFont(obte)) {
    if (!error.startsWith("/package.json ")) {
      errors.push(error);
      continue;
    }
    if (!esMarcadorDeNext(await (await obte("/package.json")).text())) errors.push(error);
  }
  return errors;
}

async function errorsPagina(obte: Obtenidor, ruta: string, opcions: OpcionsPublicacio): Promise<string[]> {
  const resposta = await obte(ruta);
  if (resposta.status !== 200) return [`${ruta} respon ${String(resposta.status)} en lloc de 200.`];
  const errors = errorsCapcaleres(resposta.headers, `${ruta} (HTML)`, true, opcions.hostNetlifyApp === true);
  const nonce = nonceDe(resposta.headers);
  const html = await resposta.text();
  if (nonce !== null && opcions.emuladorNetlifyServe !== true)
    errors.push(...errorsNonceScripts(html, nonce, ruta, opcions.hostNetlifyApp === true));
  if (opcions.ambPendentsLegals !== true) errors.push(...errorsMarquesPendents(html, ruta));
  return errors;
}

export const PAGINES_HTML: readonly string[] = ["/", "/privacitat", "/donacions"];

export async function errorsPublicacio(obte: Obtenidor, opcions: OpcionsPublicacio = {}): Promise<string[]> {
  const errors =
    opcions.emuladorNetlifyServe === true
      ? await errorsFitxersFontEmulador(obte)
      : await errorsFitxersFont(obte);
  for (const ruta of PAGINES_HTML) errors.push(...(await errorsPagina(obte, ruta, opcions)));
  errors.push(...errorsEnllacPaypal(await (await obte("/donacions")).text(), "/donacions"));
  const primera = await obte("/");
  const segona = await obte("/");
  const nonce = nonceDe(primera.headers);
  if (nonce !== null && nonce === nonceDe(segona.headers))
    errors.push(
      "Dues peticions a la portada reben el mateix nonce: la CSP ha de generar-ne un de nou a cada petició (src/proxy.ts).",
    );
  const html = await primera.text();
  const estatic = /["'](\/_next\/static\/[^"']+\.(?:js|css))["']/.exec(html)?.[1];
  if (estatic === undefined) return [...errors, "No s'ha trobat cap fitxer de /_next/static a la portada."];
  for (const ruta of [estatic, "/marca/favicon-32.png"]) {
    const resposta = await obte(ruta);
    if (resposta.status !== 200) errors.push(`${ruta} respon ${String(resposta.status)} en lloc de 200.`);
    errors.push(...errorsCapcaleres(resposta.headers, ruta, false, opcions.hostNetlifyApp === true));
  }
  return errors;
}

const PROJECTE_SUPABASE = "ekzvwdvgasyuhdtmtahn";
const COM_TANCAR_REGISTRE =
  "Com corregir-ho: al tauler de Supabase (projecte ekzvwdvgasyuhdtmtahn), Authentication > Sign In / Providers > Email, desactiva «Allow new users to sign up» i desa. Daniel és qui ho pot canviar.";

export type FetchSupabase = (
  url: string,
  init: { method: "GET"; headers: Record<string, string> },
) => Promise<Response>;

export async function errorsRegistreSupabase(
  supabaseUrl: string | undefined,
  clauPublicable: string | undefined,
  fetchSupabase: FetchSupabase,
): Promise<string[]> {
  if (
    supabaseUrl === undefined ||
    supabaseUrl === "" ||
    clauPublicable === undefined ||
    clauPublicable === ""
  )
    return [
      `Falten SUPABASE_URL o SUPABASE_ANON_KEY (la clau publicable) a l'entorn: no es pot comprovar que el registre de Supabase Auth és tancat. Carrega-les abans d'executar «pnpm comprova:publicacio».`,
    ];
  const url = new URL(supabaseUrl);
  if (url.hostname !== `${PROJECTE_SUPABASE}.supabase.co`)
    return [
      `SUPABASE_URL apunta a «${url.hostname}» i no al projecte ${PROJECTE_SUPABASE}: no es comprova el registre d'un altre projecte. Fes servir https://${PROJECTE_SUPABASE}.supabase.co.`,
    ];
  let resposta: Response;
  try {
    resposta = await fetchSupabase(new URL("/auth/v1/settings", url).href, {
      method: "GET",
      headers: { apikey: clauPublicable },
    });
  } catch {
    return [`No s'ha pogut llegir /auth/v1/settings de Supabase (error de xarxa). ${COM_TANCAR_REGISTRE}`];
  }
  if (!resposta.ok)
    return [
      `/auth/v1/settings de Supabase respon ${String(resposta.status)}: no es pot confirmar que el registre és tancat. ${COM_TANCAR_REGISTRE}`,
    ];
  const cos: unknown = await resposta.json().catch(() => null);
  const tancat =
    typeof cos === "object" && cos !== null && "disable_signup" in cos ? cos.disable_signup : undefined;
  if (tancat === true) return [];
  return [
    `El registre de Supabase Auth no consta com a tancat (disable_signup = ${tancat === undefined ? "absent" : JSON.stringify(tancat)}). ${COM_TANCAR_REGISTRE}`,
  ];
}
