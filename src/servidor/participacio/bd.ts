import "server-only";
import pg from "pg";
import { z } from "zod";
import { projecteDeLaUrl } from "@/domini/participacio";
import type { Entorn, ProjecteDeLaConnexio } from "@/domini/participacio";

let connexio: pg.Pool | undefined;

export function projecteDeLaConnexio(): ProjecteDeLaConnexio {
  return projecteDeLaUrl(process.env["DATABASE_URL_PARTICIPACIO"]);
}

const HOSTS_LOCALS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const PARAMETRES_TLS = ["sslmode", "ssl", "sslcert", "sslkey", "sslrootcert", "sslpassword"];

export interface ConfiguracioConnexio {
  connectionString: string;
  ssl: false | { rejectUnauthorized: true; ca: string };
}

/**
 * En local, només Postgres a la mateixa màquina i sense TLS. Fora de local, TLS obligatori i verificat amb
 * la CA de Supabase (DATABASE_CA_PARTICIPACIO); els paràmetres TLS de la URL es treuen perquè no la rebaixin.
 */
export function configuracioConnexio(
  url: string,
  entorn: Entorn,
  ca: string | undefined,
): ConfiguracioConnexio {
  if (!URL.canParse(url)) throw new Error("DATABASE_URL_PARTICIPACIO no és una URL de Postgres vàlida.");
  const adreca = new URL(url);
  if (adreca.protocol !== "postgres:" && adreca.protocol !== "postgresql:")
    throw new Error("DATABASE_URL_PARTICIPACIO ha de començar per postgres://.");
  if (entorn === "local") {
    if (!HOSTS_LOCALS.has(adreca.hostname))
      throw new Error("En local, la participació només es connecta al Postgres local (127.0.0.1).");
    return { connectionString: url, ssl: false };
  }
  if (adreca.searchParams.get("sslmode") === "disable")
    throw new Error("Fora de local, la connexió a Postgres ha d'anar xifrada (TLS): treu sslmode=disable.");
  if (!ca?.includes("BEGIN CERTIFICATE"))
    throw new Error(
      "Falta DATABASE_CA_PARTICIPACIO: fora de local, el certificat de Postgres es verifica amb la CA de Supabase.",
    );
  for (const p of PARAMETRES_TLS) adreca.searchParams.delete(p);
  return { connectionString: adreca.href, ssl: { rejectUnauthorized: true, ca } };
}

function pool(): pg.Pool {
  if (!connexio) {
    const url = process.env["DATABASE_URL_PARTICIPACIO"] ?? "";
    if (!url) throw new Error("Falta DATABASE_URL_PARTICIPACIO: la participació no està configurada.");
    const entorn = z.enum(["local", "proves", "produccio"]).parse(process.env["ATLES_ENTORN"]);
    connexio = new pg.Pool({
      ...configuracioConnexio(url, entorn, process.env["DATABASE_CA_PARTICIPACIO"]),
      max: 1,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 5_000,
    });
  }
  return connexio;
}

export const RESULTATS_SIGNIFICAT = ["rebut", "limit", "no-trobada", "ja-te-significat", "invalid"] as const;
export type ResultatBdSignificat = (typeof RESULTATS_SIGNIFICAT)[number];

export interface PropostaSignificat {
  dita: string;
  significat: string;
  versioAvis: string;
  xarxa: string;
}

export interface BdParticipacio {
  salDeXarxa(): Promise<Buffer>;
  proposaSignificat(proposta: PropostaSignificat): Promise<ResultatBdSignificat>;
  consumeixEnllacPanell(xarxa: string): Promise<boolean>;
}

export const bdParticipacio: BdParticipacio = {
  async salDeXarxa() {
    const { rows } = await pool().query<{ sal: Buffer }>("select participacio.sal_xarxa() as sal");
    return z.instanceof(Buffer).parse(rows[0]?.sal);
  },
  async proposaSignificat({ dita, significat, versioAvis, xarxa }) {
    const { rows } = await pool().query<{ r: string }>(
      "select participacio.proposa_significat($1, $2, true, true, $3, $4) as r",
      [dita, significat, versioAvis, xarxa],
    );
    return z.enum(RESULTATS_SIGNIFICAT).parse(rows[0]?.r);
  },
  async consumeixEnllacPanell(xarxa) {
    const { rows } = await pool().query<{ r: boolean }>(
      "select participacio.consumeix_enllac_panell($1) as r",
      [xarxa],
    );
    return z.boolean().parse(rows[0]?.r);
  },
};
