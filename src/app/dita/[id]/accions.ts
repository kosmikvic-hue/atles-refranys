"use server";

import { headers } from "next/headers";
import type { ResultatEnviament } from "@/domini/participacio";
import { diuTambe } from "@/servidor/participacio/jo-tambe";
import { proposaSignificat } from "@/servidor/participacio/significat";
import { proposaVariant } from "@/servidor/participacio/variant";

const token = (dades: FormData) => dades.get("cf-turnstile-response") ?? "";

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
      token: token(dades),
    },
    await headers(),
  );
}

export async function aportaJoTambe(
  _previ: ResultatEnviament | null,
  dades: FormData,
): Promise<ResultatEnviament> {
  return diuTambe(
    {
      dita: dades.get("dita"),
      poble: dades.get("poble"),
      edat: dades.get("edat"),
      llicencia: dades.get("llicencia"),
      token: token(dades),
    },
    await headers(),
  );
}

export async function aportaVariant(
  _previ: ResultatEnviament | null,
  dades: FormData,
): Promise<ResultatEnviament> {
  return proposaVariant(
    {
      dita: dades.get("dita"),
      variant: dades.get("variant"),
      poble: dades.get("poble"),
      edat: dades.get("edat"),
      llicencia: dades.get("llicencia"),
      token: token(dades),
    },
    await headers(),
  );
}
