import "server-only";
import pg from "pg";
import { z } from "zod";
import { configuracioConnexio } from "@/domini/connexio";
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

export const RESULTATS_JO_TAMBE = ["rebut", "limit", "no-trobada", "poble-invalid", "invalid"] as const;
export type ResultatBdJoTambe = (typeof RESULTATS_JO_TAMBE)[number];

export interface RespostaJoTambe {
  dita: string;
  poblacio: number;
  versioAvis: string;
  xarxa: string;
}

export const RESULTATS_VARIANT = [
  "rebut",
  "limit",
  "no-trobada",
  "ja-existeix",
  "poble-invalid",
  "invalid",
] as const;
export type ResultatBdVariant = (typeof RESULTATS_VARIANT)[number];

export interface PropostaVariant {
  dita: string;
  text: string;
  poblacio: number | null;
  versioAvis: string;
  xarxa: string;
}

export const RESULTATS_REFRANY = ["rebut", "limit", "ja-existeix", "poble-invalid", "invalid"] as const;
export type ResultatBdRefrany = (typeof RESULTATS_REFRANY)[number];

export interface PropostaRefrany {
  text: string;
  poblacio: number | null;
  versioAvis: string;
  xarxa: string;
}

export interface BdParticipacio {
  salDeXarxa(): Promise<Buffer>;
  proposaSignificat(proposta: PropostaSignificat): Promise<ResultatBdSignificat>;
  diuTambe(resposta: RespostaJoTambe): Promise<ResultatBdJoTambe>;
  proposaVariant(proposta: PropostaVariant): Promise<ResultatBdVariant>;
  proposaRefrany(proposta: PropostaRefrany): Promise<ResultatBdRefrany>;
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
  async diuTambe({ dita, poblacio, versioAvis, xarxa }) {
    const { rows } = await pool().query<{ r: string }>(
      "select participacio.diu_tambe($1, $2, true, true, $3, $4) as r",
      [dita, poblacio, versioAvis, xarxa],
    );
    return z.enum(RESULTATS_JO_TAMBE).parse(rows[0]?.r);
  },
  async proposaVariant({ dita, text, poblacio, versioAvis, xarxa }) {
    const { rows } = await pool().query<{ r: string }>(
      "select participacio.proposa_variant($1, $2, $3, true, true, $4, $5) as r",
      [dita, text, poblacio, versioAvis, xarxa],
    );
    return z.enum(RESULTATS_VARIANT).parse(rows[0]?.r);
  },
  async proposaRefrany({ text, poblacio, versioAvis, xarxa }) {
    const { rows } = await pool().query<{ r: string }>(
      "select participacio.proposa_refrany($1, $2, true, true, $3, $4) as r",
      [text, poblacio, versioAvis, xarxa],
    );
    return z.enum(RESULTATS_REFRANY).parse(rows[0]?.r);
  },
  async consumeixEnllacPanell(xarxa) {
    const { rows } = await pool().query<{ r: boolean }>(
      "select participacio.consumeix_enllac_panell($1) as r",
      [xarxa],
    );
    return z.boolean().parse(rows[0]?.r);
  },
};
