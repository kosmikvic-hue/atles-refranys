"use server";

import { headers } from "next/headers";
import type { ResultatEnviament } from "@/domini/participacio";
import { proposaSignificat } from "@/servidor/participacio/significat";

export async function aportaSignificat(
  _previ: ResultatEnviament | null,
  dades: FormData,
): Promise<ResultatEnviament> {
  return proposaSignificat(
    {
      dita: dades.get("dita"),
      significat: dades.get("significat"),
      edat: dades.get("edat"),
      llicencia: dades.get("llicencia"),
      token: dades.get("cf-turnstile-response") ?? "",
    },
    await headers(),
  );
}
