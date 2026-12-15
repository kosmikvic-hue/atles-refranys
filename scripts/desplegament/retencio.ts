import pg from "pg";
import { z } from "zod";
import { configuracioConnexio } from "../../src/domini/connexio";

export type Consulta = (sql: string) => Promise<Record<string, unknown>[]>;

export const TASQUES_ESPERADES = [
  { jobname: "atles-purga-xarxa", schedule: "7 * * * *", command: "select participacio.purga_xarxa()" },
  {
    jobname: "atles-purga-propostes",
    schedule: "17 3 * * *",
    command: "select participacio.purga_propostes()",
  },
  {
    jobname: "atles-purga-moderadors",
    schedule: "27 3 * * *",
    command: "select participacio.purga_moderadors()",
  },
] as const;

export const CONFIGURACIO_DE_LOGS = "log_parameter_max_length_on_error=0";

const COM_INSTAL_LAR_CRON =
  "Activa pg_cron al projecte (Database > Extensions) i torna a aplicar la migració 20261214220000, o programa les tasques de docs/desplegament.md.";

async function filesOError(
  consulta: Consulta,
  sql: string,
  que: string,
): Promise<Record<string, unknown>[] | string> {
  try {
    return await consulta(sql);
  } catch (e) {
    return `${que}: la consulta ha fallat (${e instanceof Error ? e.message : "error desconegut"}).`;
  }
}

async function errorsCron(consulta: Consulta): Promise<string[]> {
  const extensio = await filesOError(
    consulta,
    "select 1 as n from pg_extension where extname = 'pg_cron'",
    "pg_cron",
  );
  if (typeof extensio === "string") return [extensio];
  if (extensio.length === 0)
    return [`pg_cron no està instal·lat: no hi ha purga programada. ${COM_INSTAL_LAR_CRON}`];
  const tasques = await filesOError(
    consulta,
    "select jobname, schedule, command, active from cron.job where jobname like 'atles-%'",
    "cron.job",
  );
  if (typeof tasques === "string") return [tasques];
  return TASQUES_ESPERADES.flatMap((esperada) => {
    const trobada = tasques.find((t) => t["jobname"] === esperada.jobname);
    if (!trobada) return [`Falta la tasca ${esperada.jobname} a cron.job. ${COM_INSTAL_LAR_CRON}`];
    const errors: string[] = [];
    if (trobada["schedule"] !== esperada.schedule)
      errors.push(
        `La tasca ${esperada.jobname} té l'horari «${String(trobada["schedule"])}» i hauria de ser «${esperada.schedule}».`,
      );
    if (trobada["command"] !== esperada.command)
      errors.push(
        `La tasca ${esperada.jobname} executa «${String(trobada["command"])}» i hauria d'executar «${esperada.command}».`,
      );
    if (trobada["active"] !== true) errors.push(`La tasca ${esperada.jobname} no és activa.`);
    return errors;
  });
}

async function errorsLogs(consulta: Consulta): Promise<string[]> {
  const files = await filesOError(
    consulta,
    "select unnest(setconfig) as valor from pg_db_role_setting where setrole = 'atles_participacio'::regrole",
    "configuració del rol atles_participacio",
  );
  if (typeof files === "string") return [files];
  if (files.some((f) => f["valor"] === CONFIGURACIO_DE_LOGS)) return [];
  return [
    `El rol atles_participacio no té ${CONFIGURACIO_DE_LOGS}: els registres d'error de Postgres poden copiar el text i el hash dels paràmetres. Aplica-ho amb un rol que pugui fer-ho: alter role atles_participacio set log_parameter_max_length_on_error = 0;`,
  ];
}

async function errorsEstat(consulta: Consulta): Promise<string[]> {
  const files = await filesOError(
    consulta,
    "select comptadors_antics, sals_antigues, propostes_caducades, moderadors_caducats from participacio.estat_retencio()",
    "estat_retencio()",
  );
  if (typeof files === "string") return [files];
  const fila = files[0];
  if (!fila) return ["estat_retencio() no ha tornat cap fila."];
  return Object.entries(fila)
    .filter(([, valor]) => valor !== 0)
    .map(
      ([nom, valor]) =>
        `estat_retencio().${nom} és ${String(valor)} i ha de ser 0: la purga no s'està fent. Si el canvi de dia és d'ara fa menys d'una hora, torna-ho a provar.`,
    );
}

export interface OpcionsRetencio {
  /** Només en local: Postgres local no té pg_cron. Es diu a la sortida; mai a remot. */
  senseCron: boolean;
}

export async function errorsRetencio(consulta: Consulta, opcions: OpcionsRetencio): Promise<string[]> {
  return [
    ...(opcions.senseCron ? [] : await errorsCron(consulta)),
    ...(await errorsLogs(consulta)),
    ...(await errorsEstat(consulta)),
  ];
}

const Entorns = z.enum(["local", "proves", "produccio"]);

/** Connecta amb la BD de l'entorn (només lectura: no escriu res) i torna els errors de retenció. */
export async function comprovaRetencioBd(
  entornDelProces: Readonly<Record<string, string | undefined>>,
  opcions: OpcionsRetencio,
): Promise<string[]> {
  const entorn = Entorns.safeParse(entornDelProces["ATLES_ENTORN"]);
  if (!entorn.success) return ["Falta ATLES_ENTORN (local, proves o produccio)."];
  if (opcions.senseCron && entorn.data !== "local")
    return [
      "--sense-cron només es pot fer servir amb ATLES_ENTORN=local: a proves i producció pg_cron és obligatori.",
    ];
  const url =
    entornDelProces["DATABASE_URL_RETENCIO"] ??
    (entorn.data === "local" ? entornDelProces["DATABASE_URL"] : undefined);
  if (!url)
    return [
      "Falta DATABASE_URL_RETENCIO (una connexió d'administració de només lectura a la BD de l'entorn).",
    ];
  let configuracio;
  try {
    configuracio = configuracioConnexio(
      url,
      entorn.data,
      entornDelProces["DATABASE_CA_RETENCIO"] ?? entornDelProces["DATABASE_CA_PARTICIPACIO"],
    );
  } catch (e) {
    return [e instanceof Error ? e.message : "La connexió no és vàlida."];
  }
  const client = new pg.Client({
    ...configuracio,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 10_000,
  });
  try {
    await client.connect();
  } catch (e) {
    return [
      `No m'he pogut connectar a la BD de retenció: ${e instanceof Error ? e.message : "error desconegut"}.`,
    ];
  }
  try {
    return await errorsRetencio(
      async (sql) => (await client.query<Record<string, unknown>>(sql)).rows,
      opcions,
    );
  } finally {
    await client.end();
  }
}

/** Porta de comprova:publicacio: /privacitat afirma una purga horària, que només és certa si comprova:retencio passa. */
export async function errorsPortaRetencio(
  opcions: { senseRetencio: boolean },
  executa: () => Promise<string[]>,
): Promise<string[]> {
  if (opcions.senseRetencio) return [];
  const errors = await executa();
  return errors.map((e) => `comprova:retencio: ${e}`);
}
