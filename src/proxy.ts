import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { CAPCALERES_SEGURETAT, creaNonce, politicaCsp } from "@/seguretat/capcaleres";

export function proxy(request: NextRequest): NextResponse {
  const nonce = creaNonce();
  const csp = politicaCsp(nonce, process.env.NODE_ENV === "development");
  const capcaleresPeticio = new Headers(request.headers);
  capcaleresPeticio.set("x-nonce", nonce);
  capcaleresPeticio.set("Content-Security-Policy", csp);

  const resposta = NextResponse.next({ request: { headers: capcaleresPeticio } });
  resposta.headers.set("Content-Security-Policy", csp);
  for (const [nom, valor] of Object.entries(CAPCALERES_SEGURETAT)) resposta.headers.set(nom, valor);
  return resposta;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|marca/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
