/*
  Capçaleres de seguretat (revisió P1 del Director de Seguretat, B2). El proxy (src/proxy.ts) posa un
  nonce nou a cada petició i aplica aquestes capçaleres a totes les respostes de pàgina.
  OpenFreeMap (https://tiles.openfreemap.org) serveix l'estil, les teseles, les fonts i els sprites del mapa.
  Cloudflare Turnstile (https://challenges.cloudflare.com) dibuixa el seu iframe dins els formularis de participació.
*/

export const ORIGEN_OPENFREEMAP = "https://tiles.openfreemap.org";
export const ORIGEN_TURNSTILE = "https://challenges.cloudflare.com";

export function creaNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

export function capcaleresDePeticioAmbNonce(base: Headers, nonce: string, csp: string): Headers {
  const capcaleres = new Headers(base);
  capcaleres.set("x-nonce", nonce);
  capcaleres.set("Content-Security-Policy", csp);
  return capcaleres;
}

export function politicaCsp(nonce: string, desenvolupament: boolean): string {
  const directives: Record<string, readonly string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(desenvolupament ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ORIGEN_OPENFREEMAP],
    "connect-src": ["'self'", ORIGEN_OPENFREEMAP],
    "frame-src": [ORIGEN_TURNSTILE],
    "worker-src": ["blob:"],
    "font-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(([nom, valors]) => `${nom} ${valors.join(" ")}`);
  parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

export const CAPCALERES_SEGURETAT: Readonly<Record<string, string>> = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};
