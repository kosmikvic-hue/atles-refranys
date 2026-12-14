import "server-only";
import pg from "pg";
import { z } from "zod";
import { projecteDeLaUrl } from "@/domini/participacio";
import type { ProjecteDeLaConnexio } from "@/domini/participacio";

let connexio: pg.Pool | undefined;

export function projecteDeLaConnexio(): ProjecteDeLaConnexio {
  return projecteDeLaUrl(process.env["DATABASE_URL_PARTICIPACIO"]);
}

function pool(): pg.Pool {
  if (!connexio) {
    const url = process.env["DATABASE_URL_PARTICIPACIO"] ?? "";
    if (!url) throw new Error("Falta DATABASE_URL_PARTICIPACIO: la participació no està configurada.");
    connexio = new pg.Pool({
      connectionString: url,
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

export interface BdParticipacio {
  salDeXarxa(): Promise<Buffer>;
  proposaSignificat(dita: string, significat: string, xarxa: string): Promise<ResultatBdSignificat>;
}

export const bdParticipacio: BdParticipacio = {
  async salDeXarxa() {
    const { rows } = await pool().query<{ sal: Buffer }>("select participacio.sal_xarxa() as sal");
    return z.instanceof(Buffer).parse(rows[0]?.sal);
  },
  async proposaSignificat(dita, significat, xarxa) {
    const { rows } = await pool().query<{ r: string }>(
      "select participacio.proposa_significat($1, $2, true, $3) as r",
      [dita, significat, xarxa],
    );
    return z.enum(RESULTATS_SIGNIFICAT).parse(rows[0]?.r);
  },
};
