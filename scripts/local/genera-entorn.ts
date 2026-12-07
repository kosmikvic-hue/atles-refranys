import { createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const FITXER_SECRET = ".local/jwt-secret";
const PORT_API = process.env["ATLES_API_PORT"] ?? "54321";
const PORT_BD = process.env["ATLES_PG_PORT"] ?? "54322";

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

writeFileSync(
  ".env.local",
  [
    "# GENERAT per scripts/local/genera-entorn.ts: claus NOMÉS LOCALS, signades amb un secret aleatori de .local/.",
    `SUPABASE_URL=http://127.0.0.1:${PORT_API}`,
    `SUPABASE_ANON_KEY=${token("anon")}`,
    `SUPABASE_SERVICE_ROLE_KEY=${token("service_role")}`,
    `DATABASE_URL=postgres://postgres@127.0.0.1:${PORT_BD}/atles`,
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY=",
    "TURNSTILE_SECRET_KEY=",
    `DISPOSITIU_SAL=${randomBytes(16).toString("hex")}`,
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
    `server-port = ${Number(PORT_API) + 10}`,
    "",
  ].join("\n"),
  { mode: 0o600 },
);
console.log("Escrits .env.local i .local/postgrest.conf (només per a ús local).");
