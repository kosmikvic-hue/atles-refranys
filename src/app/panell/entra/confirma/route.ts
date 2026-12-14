import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { intercanviaCodi, moderadorDeLaSessio, tancaSessioAuth } from "@/servidor/panell/auth";
import { desaSessio, treuVerificador } from "@/servidor/panell/sessio";

const CODI = /^[0-9a-zA-Z-]{8,128}$/;

/** Location relativa: el navegador es queda al mateix host on s'han desat les galetes. */
const redirigeix = (desti: string): NextResponse =>
  new NextResponse(null, { status: 303, headers: { Location: desti } });

export async function GET(peticio: NextRequest): Promise<NextResponse> {
  const codi = peticio.nextUrl.searchParams.get("code") ?? "";
  const verificador = await treuVerificador();
  const fallada = redirigeix("/panell/entra?error=enllac");
  if (!CODI.test(codi) || !verificador) return fallada;
  const sessio = await intercanviaCodi(codi, verificador);
  if (!sessio) return fallada;
  if (!(await moderadorDeLaSessio(sessio.acces))) {
    await tancaSessioAuth(sessio.acces);
    return fallada;
  }
  await desaSessio(sessio);
  return redirigeix("/panell");
}
