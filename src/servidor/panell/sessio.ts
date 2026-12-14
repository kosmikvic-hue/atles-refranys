import "server-only";
import { cookies } from "next/headers";
import { moderadorDeLaSessio } from "./auth";
import type { Moderador, SessioAuth } from "./auth";

const GALETA_ACCES = "__Host-atles-panell";
const GALETA_REFRESC = "__Host-atles-panell-refresc";
const GALETA_VERIFICADOR = "__Host-atles-panell-pkce";
const DEU_MINUTS = 600;
const OPCIONS = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

export async function desaVerificador(verificador: string): Promise<void> {
  (await cookies()).set(GALETA_VERIFICADOR, Buffer.from(verificador).toString("base64url"), {
    ...OPCIONS,
    maxAge: DEU_MINUTS,
  });
}

export async function treuVerificador(): Promise<string | null> {
  const galetes = await cookies();
  const valor = galetes.get(GALETA_VERIFICADOR)?.value;
  galetes.delete({ name: GALETA_VERIFICADOR, ...OPCIONS });
  return valor ? Buffer.from(valor, "base64url").toString("utf8") : null;
}

export async function desaSessio(sessio: SessioAuth): Promise<void> {
  const galetes = await cookies();
  galetes.set(GALETA_ACCES, sessio.acces, { ...OPCIONS, maxAge: sessio.caducaEnSegons });
  galetes.set(GALETA_REFRESC, sessio.refresc, { ...OPCIONS, maxAge: sessio.caducaEnSegons });
}

export async function accesDeLaSessio(): Promise<string | null> {
  return (await cookies()).get(GALETA_ACCES)?.value ?? null;
}

export async function esborraSessio(): Promise<void> {
  const galetes = await cookies();
  galetes.delete({ name: GALETA_ACCES, ...OPCIONS });
  galetes.delete({ name: GALETA_REFRESC, ...OPCIONS });
}

export async function moderadorActual(): Promise<{ moderador: Moderador; acces: string } | null> {
  const acces = await accesDeLaSessio();
  if (!acces) return null;
  const moderador = await moderadorDeLaSessio(acces);
  return moderador ? { moderador, acces } : null;
}
