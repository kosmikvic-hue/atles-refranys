"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { demanaEnllac } from "@/servidor/panell/auth";
import { desaVerificador } from "@/servidor/panell/sessio";

const Correu = z.email().max(254);

export async function demanaEnllacAccio(dades: FormData): Promise<void> {
  const correu = Correu.safeParse(dades.get("correu"));
  const origen = (await headers()).get("origin");
  if (correu.success && origen && URL.canParse(origen)) {
    const verificador = await demanaEnllac(correu.data, new URL("/panell/entra/confirma", origen).href);
    if (verificador) await desaVerificador(verificador);
  }
  redirect("/panell/entra?enviat=1");
}
