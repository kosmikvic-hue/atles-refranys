export type TipusParticipacio = "refrany_nou" | "jo_tambe" | "explicacio" | "variant";

export interface ResultatAntibots {
  correcte: boolean;
  motiu?: string;
}

export interface VerificadorAntibots {
  verifica(token: string, accio: AccioAntibots): Promise<ResultatAntibots>;
}

export type AccioAntibots = "significat" | "jo_tambe" | "variant" | "refrany_nou" | "panell";

export type Entorn = "local" | "proves" | "produccio";

export const REF_PRODUCCIO = "ekzvwdvgasyuhdtmtahn";

export const HOSTS_PROPIS: readonly string[] = [
  "atlesderefranys.cat",
  "www.atlesderefranys.cat",
  "atles-refranys.netlify.app",
];

export type ProjecteDeLaConnexio = "sense" | "produccio" | "altre";

export interface ConfiguracioParticipacio {
  activa: string | undefined;
  entorn: string | undefined;
  supabaseUrl: string | undefined;
  connexio: ProjecteDeLaConnexio;
}

export function projecteDeLaUrl(url: string | undefined): ProjecteDeLaConnexio {
  if (!url) return "sense";
  return url.includes(REF_PRODUCCIO) ? "produccio" : "altre";
}

export type EstatParticipacio = { oberta: true; entorn: Entorn } | { oberta: false; motiu: string };

const ENTORNS: readonly Entorn[] = ["local", "proves", "produccio"];

function esEntorn(valor: string | undefined): valor is Entorn {
  return ENTORNS.some((e) => e === valor);
}

/** Falla en tancat: només s'obre amb tota la configuració coherent amb l'entorn. */
export function estatParticipacio(c: ConfiguracioParticipacio): EstatParticipacio {
  if (c.activa !== "si") return { oberta: false, motiu: "PARTICIPACIO_ACTIVA no és «si»" };
  if (!esEntorn(c.entorn))
    return { oberta: false, motiu: "ATLES_ENTORN ha de ser local, proves o produccio" };
  const supabase = projecteDeLaUrl(c.supabaseUrl);
  if (supabase === "sense" || c.connexio === "sense")
    return { oberta: false, motiu: "falten SUPABASE_URL o DATABASE_URL_PARTICIPACIO" };
  const apuntaAProduccio = [supabase, c.connexio].map((p) => p === "produccio");
  if (c.entorn === "produccio" && !apuntaAProduccio.every(Boolean))
    return {
      oberta: false,
      motiu: "a producció, Supabase i la connexió han de ser del projecte de producció",
    };
  if (c.entorn !== "produccio" && apuntaAProduccio.some(Boolean))
    return { oberta: false, motiu: "un entorn que no és de producció apunta al projecte de producció" };
  return { oberta: true, entorn: c.entorn };
}

export const MIDA_SIGNIFICAT = { minim: 15, maxim: 1200, bytesMaxims: 4800 } as const;

/** Text de la targeta d'èxit, igual per a tots els formularis de participació. */
export const MISSATGE_EXIT =
  "Moltes gràcies per la teva aportació! La revisarem i, si tot és correcte, la publicarem a l'Atles.";

export type MotiuTextInvalid = "curt" | "llarg" | "sense-lletres" | "caracters" | "dades-personals";

export type TextValidat = { valid: true; text: string } | { valid: false; motiu: MotiuTextInvalid };

const CONTROL_O_FORMAT = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/u;
const LLETRA = /\p{L}/u;
const DADES_PERSONALS: readonly RegExp[] = [
  /[^\s@]@[^\s@]+\.[^\s@]/u,
  /(?:^|\s)@[\p{L}\d_]{2}/u,
  /\bhttps?:\/\/|\bwww\./iu,
  /\b[a-z\d-]+\.(?:cat|com|es|org|net|eu|info|io|me|ly)\b/iu,
  /(?:\d[\s.-]?){8}\d/u,
  /\b[xyz]?\d{7,8}[a-z]\b/iu,
];

/** NFC, salts de línia unificats, mida en caràcters i bytes abans de cap expressió regular. */
export function validaTextLliure(
  cru: string,
  mida: { minim: number; maxim: number; bytesMaxims: number } = MIDA_SIGNIFICAT,
): TextValidat {
  if (new TextEncoder().encode(cru).length > mida.bytesMaxims * 2) return { valid: false, motiu: "llarg" };
  const text = cru.normalize("NFC").replace(/\r\n?/g, "\n").trim();
  const sensesalts = text.replaceAll("\n", " ");
  if (CONTROL_O_FORMAT.test(sensesalts)) return { valid: false, motiu: "caracters" };
  const caracters = Array.from(text).length;
  if (caracters < mida.minim) return { valid: false, motiu: "curt" };
  if (caracters > mida.maxim || new TextEncoder().encode(text).length > mida.bytesMaxims)
    return { valid: false, motiu: "llarg" };
  if (!LLETRA.test(text)) return { valid: false, motiu: "sense-lletres" };
  if (DADES_PERSONALS.some((re) => re.test(text))) return { valid: false, motiu: "dades-personals" };
  return { valid: true, text };
}

export type CampFormulari = "text" | "poble" | "edat" | "llicencia";

export type ResultatEnviament =
  { estat: "rebut" } | { estat: "error"; camp?: CampFormulari; missatge: string };

/** Text d'una dita (variant o refrany nou): una sola línia, curta. */
export const MIDA_DITA = { minim: 5, maxim: 300, bytesMaxims: 1200 } as const;

/** Text d'una dita validat i en una sola línia (la BD no admet salts de línia en una dita). */
export function validaTextDeDita(cru: string): TextValidat {
  const validat = validaTextLliure(cru, MIDA_DITA);
  return validat.valid ? { valid: true, text: validat.text.replace(/\s+/gu, " ") } : validat;
}

/**
 * El text cercat que arriba a /aporta per l'adreça: només serveix per omplir el camp. Passa pel mateix
 * filtre que el refrany (mida, caràcters invisibles, dades personals); si no el supera, el camp queda buit.
 */
export function textCercatPerAportar(valor: string | string[] | undefined): string {
  const cru = Array.isArray(valor) ? valor[0] : valor;
  const validat = validaTextDeDita(cru ?? "");
  return validat.valid ? validat.text : "";
}

/** Missatges que tot formulari de participació ha de tenir; `edat` només si el formulari demana l'edat. */
export interface MissatgesFormulari {
  rebut: string;
  edat?: string;
  llicencia: string;
  robot: string;
  limit: string;
  tancat: string;
  noTrobada: string;
  error: string;
}

export const MISSATGES_ENVIAMENT = {
  rebut:
    "Gràcies! Hem rebut el significat. El revisarem abans de publicar-lo. Si més endavant vols que l’esborrem, escriu-nos amb el refrany i el text exacte.",
  edat: "Has de tenir 14 anys o més. Si en tens menys, demana a una persona adulta que enviï el significat per tu.",
  llicencia: "Per enviar-lo, has de declarar que l’has escrit tu i cedir-lo amb la llicència CC BY-SA 4.0.",
  robot: "No hem pogut comprovar que no ets un robot. Torna-hi.",
  limit: "Avui ja s'han enviat molts significats des d'aquesta connexió. Torna-hi demà.",
  tancat: "Ara mateix no es poden enviar aportacions. Torna-hi més tard.",
  noTrobada: "Aquest refrany ja no està disponible.",
  jaTeSignificat: "Aquest refrany ja té un significat publicat.",
  error: "No hem pogut enviar el significat. Torna-hi d'aquí a una estona.",
  text: {
    curt: `El significat ha de tenir com a mínim ${String(MIDA_SIGNIFICAT.minim)} caràcters.`,
    llarg: `El significat pot tenir com a màxim ${String(MIDA_SIGNIFICAT.maxim)} caràcters.`,
    "sense-lletres": "Escriu el significat amb paraules.",
    caracters: "El text porta caràcters invisibles o de control. Escriu-lo de nou sense enganxar-lo.",
    "dades-personals":
      "No hi posis correus, telèfons, enllaços, noms d'usuari ni documents d'identitat: només el significat.",
  } satisfies Record<MotiuTextInvalid, string>,
} as const satisfies MissatgesFormulari & Readonly<Record<string, unknown>>;

export const MISSATGES_JO_TAMBE = {
  rebut:
    "Gràcies! Ho revisarem i, si és correcte, el teu poble sortirà al mapa d’aquest refrany. No hem desat cap dada que t’identifiqui.",
  llicencia: "Per enviar-ho, has d’acceptar que aquesta dada es publiqui amb la llicència CC BY-SA 4.0.",
  robot: MISSATGES_ENVIAMENT.robot,
  limit: "Avui ja s'han enviat moltes respostes des d'aquesta connexió. Torna-hi demà.",
  tancat: MISSATGES_ENVIAMENT.tancat,
  noTrobada: MISSATGES_ENVIAMENT.noTrobada,
  error: "No hem pogut enviar la resposta. Torna-hi d'aquí a una estona.",
  poble: "Tria el poble de la llista que surt mentre escrius.",
} as const satisfies MissatgesFormulari & Readonly<Record<string, unknown>>;

/** IPv4 sencera; IPv6 reduïda al prefix /64 (la unitat d'un abonat). Res més surt d'aquí. */
export function xarxaDeLaIp(ip: string): string | null {
  const neta = ip.trim().toLowerCase();
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(neta);
  if (v4)
    return v4.slice(1).every((o) => Number(o) <= 255) ? `v4:${v4.slice(1).map(Number).join(".")}` : null;
  const mapejada = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(neta);
  if (mapejada?.[1]) return xarxaDeLaIp(mapejada[1]);
  if (!/^[0-9a-f:]+$/.test(neta) || !neta.includes(":") || neta.split("::").length > 2) return null;
  const meitats = neta.split("::");
  const grupsDe = (tros: string | undefined) => (tros ?? "").split(":").filter((g) => g !== "");
  const inici = grupsDe(meitats[0]);
  const final = grupsDe(meitats[1]);
  const cua = meitats[1];
  const falten = 8 - inici.length - final.length;
  if (falten < 0 || (cua === undefined && falten !== 0)) return null;
  const grups = [...inici, ...Array<string>(falten).fill("0"), ...final];
  if (grups.length !== 8 || grups.some((g) => g.length > 4)) return null;
  return `v6:${grups
    .slice(0, 4)
    .map((g) => g.padStart(4, "0"))
    .join(":")}::/64`;
}

export interface RespostaTurnstile {
  success: boolean;
  "error-codes": readonly string[];
  hostname?: string | undefined;
  action?: string | undefined;
  metadata?: { result_with_testing_key?: boolean | undefined } | undefined;
}

/** Clau de prova de Cloudflare: només fora de producció, i llavors no porta ni host ni acció reals. */
export function avaluaTurnstile(
  r: RespostaTurnstile,
  esperat: { accio: AccioAntibots; entorn: Entorn; hosts: readonly string[] },
): ResultatAntibots {
  if (!r.success) return { correcte: false, motiu: r["error-codes"].join(",") || "rebutjat" };
  const deProva = r.metadata?.result_with_testing_key === true;
  if (deProva) {
    return esperat.entorn === "produccio"
      ? { correcte: false, motiu: "clau-de-prova-a-produccio" }
      : { correcte: true };
  }
  if (!r.hostname || !esperat.hosts.includes(r.hostname)) return { correcte: false, motiu: "host" };
  if (r.action !== esperat.accio) return { correcte: false, motiu: "accio" };
  return { correcte: true };
}

export const MISSATGES_VARIANT = {
  rebut:
    "Gràcies! Revisarem la variant i, si és correcta, la publicarem a l’Atles. Si més endavant vols que l’esborrem, escriu-nos amb el text exacte.",
  edat: "Has de tenir 14 anys o més. Si en tens menys, demana a una persona adulta que l’enviï per tu.",
  llicencia:
    "Per enviar-la, has de declarar que és una forma que coneixes i cedir-la amb la llicència CC BY-SA 4.0.",
  robot: MISSATGES_ENVIAMENT.robot,
  limit: "Avui ja s'han enviat moltes variants des d'aquesta connexió. Torna-hi demà.",
  tancat: MISSATGES_ENVIAMENT.tancat,
  noTrobada: MISSATGES_ENVIAMENT.noTrobada,
  error: "No hem pogut enviar la variant. Torna-hi d'aquí a una estona.",
  jaExisteix: "Aquesta forma ja és a l’Atles. La pots trobar amb el cercador.",
  poble: "Si indiques el poble, tria’l de la llista que surt mentre escrius.",
  text: {
    curt: `La variant ha de tenir com a mínim ${String(MIDA_DITA.minim)} caràcters.`,
    llarg: `La variant pot tenir com a màxim ${String(MIDA_DITA.maxim)} caràcters.`,
    "sense-lletres": "Escriu la variant amb paraules.",
    caracters: MISSATGES_ENVIAMENT.text.caracters,
    "dades-personals":
      "No hi posis correus, telèfons, enllaços, noms d'usuari ni documents d'identitat: només la variant.",
  } satisfies Record<MotiuTextInvalid, string>,
} as const satisfies MissatgesFormulari & Readonly<Record<string, unknown>>;

export const MISSATGES_REFRANY = {
  rebut:
    "Gràcies! Revisarem el refrany i, si és correcte, el publicarem a l’Atles. Si més endavant vols que l’esborrem, escriu-nos amb el text exacte.",
  edat: "Has de tenir 14 anys o més. Si en tens menys, demana a una persona adulta que ho enviï per tu.",
  llicencia:
    "Per enviar-lo, has de declarar que és un refrany que coneixes i cedir-lo amb la llicència CC BY-SA 4.0.",
  robot: MISSATGES_ENVIAMENT.robot,
  limit: "Avui ja s'han enviat molts refranys des d'aquesta connexió. Torna-hi demà.",
  tancat: MISSATGES_ENVIAMENT.tancat,
  noTrobada: MISSATGES_ENVIAMENT.noTrobada,
  error: "No hem pogut enviar el refrany. Torna-hi d'aquí a una estona.",
  jaExisteix: "Aquest refrany ja és a l’Atles. El pots trobar amb el cercador.",
  poble: MISSATGES_VARIANT.poble,
  text: {
    curt: `El refrany ha de tenir com a mínim ${String(MIDA_DITA.minim)} caràcters.`,
    llarg: `El refrany pot tenir com a màxim ${String(MIDA_DITA.maxim)} caràcters.`,
    "sense-lletres": "Escriu el refrany amb paraules.",
    caracters: MISSATGES_ENVIAMENT.text.caracters,
    "dades-personals":
      "No hi posis correus, telèfons, enllaços, noms d'usuari ni documents d'identitat: només el refrany.",
  } satisfies Record<MotiuTextInvalid, string>,
} as const satisfies MissatgesFormulari & Readonly<Record<string, unknown>>;
