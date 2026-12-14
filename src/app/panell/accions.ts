"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { tancaSessioAuth } from "@/servidor/panell/auth";
import { DECISIONS, moderaExplicacio } from "@/servidor/panell/moderacio";
import { esborraSessio, moderadorActual } from "@/servidor/panell/sessio";
import { ETIQUETA_XIFRES } from "@/servidor/xifres";

const Decisio = z.strictObject({ id: z.coerce.number().int().positive(), decisio: z.enum(DECISIONS) });

export async function decideixAccio(dades: FormData): Promise<void> {
  const sessio = await moderadorActual();
  if (!sessio) redirect("/panell/entra");
  const entrada = Decisio.safeParse({ id: dades.get("id"), decisio: dades.get("decisio") });
  if (!entrada.success) redirect("/panell?resultat=error");
  const { resultat, dita_id: ditaId } = await moderaExplicacio(
    sessio.acces,
    entrada.data.id,
    entrada.data.decisio,
  );
  if (resultat === "acceptada" && ditaId) {
    revalidatePath(`/dita/${ditaId}`);
    updateTag(ETIQUETA_XIFRES);
  }
  revalidatePath("/panell");
  redirect(`/panell?resultat=${resultat}`);
}

export async function surtAccio(): Promise<void> {
  const sessio = await moderadorActual();
  if (sessio) await tancaSessioAuth(sessio.acces);
  await esborraSessio();
  redirect("/panell/entra");
}
