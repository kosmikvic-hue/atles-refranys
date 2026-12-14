import "server-only";
import { createHmac } from "node:crypto";
import { xarxaDeLaIp } from "@/domini/participacio";
import type { Entorn } from "@/domini/participacio";

const CAPCALERA_IP_NETLIFY = "x-nf-client-connection-ip";
const IP_LOCAL = "127.0.0.1";

/** Netlify posa la IP del client en aquesta capçalera; X-Forwarded-For el pot enviar el client i no es fa servir. */
export function ipDeLaPeticio(capcaleres: Headers, entorn: Entorn): string | null {
  const ip = capcaleres.get(CAPCALERA_IP_NETLIFY);
  if (ip) return ip;
  return entorn === "produccio" ? null : IP_LOCAL;
}

export function hashDeXarxa(ip: string | null, sal: Buffer): string | null {
  const xarxa = ip === null ? null : xarxaDeLaIp(ip);
  return xarxa === null ? null : createHmac("sha256", sal).update(xarxa).digest("hex");
}
