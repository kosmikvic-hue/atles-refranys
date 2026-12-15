"use server";

import { headers } from "next/headers";
import type { ResultatEnviament } from "@/domini/participacio";
import { proposaRefrany } from "@/servidor/participacio/refrany";

export async function aportaRefrany(
  _previ: ResultatEnviament | null,
  dades: FormData,
): Promise<ResultatEnviament> {
  return proposaRefrany(
    {
      refrany: dades.get("refrany"),
      poble: dades.get("poble"),
      edat: dades.get("edat"),
      llicencia: dades.get("llicencia"),
      token: dades.get("cf-turnstile-response") ?? "",
    },
    await headers(),
  );
}
