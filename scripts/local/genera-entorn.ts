import { createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const FITXER_SECRET = ".local/jwt-secret";
const FITXER_ENTORN = ".env.local";
const PORT_API = Number(process.env["ATLES_API_PORT"] ?? 54321);
const PORT_BD = process.env["ATLES_PG_PORT"] ?? "54322";
const PORT_AUTH = PORT_API + 11;
const PORT_CORREU = Number(process.env["ATLES_CORREU_PORT"] ?? 54325);
const PORT_WEB = process.env["PORT"] ?? "3000";

const TURNSTILE_PROVA = {
  lloc: "1x00000000000000000000AA",
  secret: "1x0000000000000000000000000000000AA", // nosemgrep: clau de prova pública de Cloudflare (docs/seguretat/excepcions-semgrep.md)
};

mkdirSync(".local", { recursive: true });
const secret = existsSync(FITXER_SECRET)
  ? readFileSync(FITXER_SECRET, "utf8").trim()
  : randomBytes(32).toString("hex");
writeFileSync(FITXER_SECRET, secret, { mode: 0o600 });

const b64 = (valor: object | string) =>
  Buffer.from(typeof valor === "string" ? valor : JSON.stringify(valor)).toString("base64url");

function token(rol: string): string {
  const cos = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role: rol, iss: "atles-local", iat: 1765065600 })}`;
  return `${cos}.${createHmac("sha256", secret).update(cos).digest("base64url")}`;
}

const generades: Record<string, string> = {
  SUPABASE_URL: `http://127.0.0.1:${PORT_API}`,
  SUPABASE_ANON_KEY: token("anon"),
  SUPABASE_SERVICE_ROLE_KEY: token("service_role"),
  DATABASE_URL: `postgres://postgres@127.0.0.1:${PORT_BD}/atles`,
  DATABASE_URL_PARTICIPACIO: `postgres://atles_participacio@127.0.0.1:${PORT_BD}/atles`,
  ATLES_ENTORN: "local",
  PARTICIPACIO_ACTIVA: "si",
  TURNSTILE_SITE_KEY: TURNSTILE_PROVA.lloc,
  TURNSTILE_SECRET_KEY: TURNSTILE_PROVA.secret,
};

const conservades = existsSync(FITXER_ENTORN)
  ? readFileSync(FITXER_ENTORN, "utf8")
      .split("\n")
      .filter((l) => /^[A-Z0-9_]+=/.test(l) && !(l.slice(0, l.indexOf("=")) in generades))
      .filter((l) => !l.startsWith("NEXT_PUBLIC_TURNSTILE_SITE_KEY="))
  : [];

writeFileSync(
  FITXER_ENTORN,
  [
    "# GENERAT per scripts/local/genera-entorn.ts: claus NOMÉS LOCALS, signades amb un secret aleatori de .local/.",
    "# Turnstile: claus de prova públiques de Cloudflare (sempre passen).",
    ...Object.entries(generades).map(([nom, valor]) => `${nom}=${valor}`),
    ...conservades,
    "",
  ].join("\n"),
  { mode: 0o600 },
);
writeFileSync(
  ".local/postgrest.conf",
  [
    `db-uri = "postgres://authenticator@127.0.0.1:${PORT_BD}/atles"`,
    'db-schemas = "public"',
    'db-anon-role = "anon"',
    `jwt-secret = "${secret}"`,
    'server-host = "127.0.0.1"',
    `server-port = ${PORT_API + 10}`,
    "",
  ].join("\n"),
  { mode: 0o600 },
);
writeFileSync(
  ".local/gotrue.env",
  [
    "GOTRUE_API_HOST=127.0.0.1",
    `PORT=${PORT_AUTH}`,
    `API_EXTERNAL_URL=http://127.0.0.1:${PORT_API}/auth/v1`,
    "GOTRUE_DB_DRIVER=postgres",
    `DATABASE_URL=postgres://postgres@127.0.0.1:${PORT_BD}/atles?search_path=auth`,
    "GOTRUE_DB_MIGRATIONS_PATH=.local/gotrue/migrations",
    `GOTRUE_SITE_URL=http://127.0.0.1:${PORT_WEB}`,
    "GOTRUE_URI_ALLOW_LIST=http://127.0.0.1:*/**,http://localhost:*/**",
    "GOTRUE_DISABLE_SIGNUP=true",
    `GOTRUE_JWT_SECRET=${secret}`,
    "GOTRUE_JWT_EXP=3600",
    "GOTRUE_JWT_AUD=authenticated",
    "GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated",
    "GOTRUE_JWT_ADMIN_ROLES=service_role",
    "GOTRUE_EXTERNAL_EMAIL_ENABLED=true",
    "GOTRUE_MAILER_AUTOCONFIRM=false",
    ...["INVITE", "CONFIRMATION", "RECOVERY", "EMAIL_CHANGE"].map(
      (cami) => `GOTRUE_MAILER_URLPATHS_${cami}=/auth/v1/verify`,
    ),
    "GOTRUE_SMTP_HOST=127.0.0.1",
    `GOTRUE_SMTP_PORT=${PORT_CORREU}`,
    "GOTRUE_SMTP_ADMIN_EMAIL=atles@localhost",
    "GOTRUE_SMTP_SENDER_NAME=Atles",
    "GOTRUE_SMTP_MAX_FREQUENCY=1s",
    "GOTRUE_RATE_LIMIT_EMAIL_SENT=1000",
    "GOTRUE_LOG_LEVEL=warn",
    "",
  ].join("\n"),
  { mode: 0o600 },
);
console.log("Escrits .env.local, .local/postgrest.conf i .local/gotrue.env (només per a ús local).");
