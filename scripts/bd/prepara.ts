import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("Falta DATABASE_URL (vegeu .env.example).");
const desti = new URL(url);
const HOSTS_LOCALS = new Set(["localhost", "127.0.0.1", "[::1]"]);
if (!HOSTS_LOCALS.has(desti.hostname)) {
  throw new Error(
    `prepara.ts esborra i recrea la base de dades: només es pot fer servir en local o a la CI, no a «${desti.hostname}».`,
  );
}
const nom = desti.pathname.replace(/^\//, "");
if (!/^[a-z_][a-z0-9_]*$/.test(nom)) throw new Error(`Nom de base de dades no vàlid: «${nom}».`);

const admin = new URL(url);
admin.pathname = "/postgres";
const clientAdmin = new pg.Client({ connectionString: admin.toString() });
await clientAdmin.connect();
await clientAdmin.query(`drop database if exists ${nom} with (force)`);
await clientAdmin.query(`create database ${nom}`);
await clientAdmin.end();

const clientAuth = new pg.Client({ connectionString: url });
await clientAuth.connect();
await clientAuth.query("create schema if not exists auth");
await clientAuth.end();
execFileSync("./scripts/local/gotrue.sh", ["migra"], { stdio: "inherit" });
console.log("Aplicat: esquema auth de Supabase Auth (GoTrue)");

const fitxers = [
  "supabase/local/emula-supabase.sql",
  ...readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => join("supabase/migrations", f)),
];
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  for (const fitxer of fitxers) {
    await client.query(readFileSync(fitxer, "utf8"));
    console.log(`Aplicat: ${fitxer}`);
  }
  await client.query("alter role atles_participacio login");
  console.log(
    "Rol atles_participacio amb accés local (sense contrasenya: el Postgres local és de confiança).",
  );
} finally {
  await client.end();
}
