"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { demanaEnllacDelPanell } from "@/servidor/panell/entrada";
import { desaVerificador } from "@/servidor/panell/sessio";

export async function demanaEnllacAccio(dades: FormData): Promise<void> {
  const { resultat, verificador } = await demanaEnllacDelPanell(
    { correu: dades.get("correu"), token: dades.get("cf-turnstile-response") ?? "" },
    await headers(),
  );
  if (verificador) await desaVerificador(verificador);
  redirect(resultat === "enviat" ? "/panell/entra?enviat=1" : `/panell/entra?error=${resultat}`);
}
