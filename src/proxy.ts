import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  CAPCALERES_SEGURETAT,
  capcaleresDePeticioAmbNonce,
  creaNonce,
  politicaCsp,
} from "@/seguretat/capcaleres";

export function proxy(request: NextRequest): NextResponse {
  const nonce = creaNonce();
  const csp = politicaCsp(nonce, process.env.NODE_ENV === "development");
  const resposta = NextResponse.next({
    request: { headers: capcaleresDePeticioAmbNonce(request.headers, nonce, csp) },
  });
  resposta.headers.set("Content-Security-Policy", csp);
  for (const [nom, valor] of Object.entries(CAPCALERES_SEGURETAT)) resposta.headers.set(nom, valor);
  return resposta;
}

export const config = {
  matcher: ["/:path*"],
};
