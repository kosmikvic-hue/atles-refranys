import type { Entorn } from "./participacio";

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
