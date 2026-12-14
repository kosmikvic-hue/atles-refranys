import "server-only";
import { unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { XifresPortada } from "@/domini/xifres";
import { descriuError, registra } from "./registre";
import { supabasePublic } from "./supabase-public";

const SEGONS_DE_REVALIDACIO = 3600;
export const ETIQUETA_XIFRES = "xifres-portada";
const RECOMPTE = { count: "exact", head: true } as const;

async function recompta(
  consulta: PromiseLike<{ count: number | null; error: { message: string } | null }>,
  que: string,
) {
  const r = await consulta;
  if (r.error) throw new Error(`No s'ha pogut comptar ${que}: ${r.error.message}`);
  if (r.count === null)
    throw new Error(`No s'ha pogut comptar ${que}: la base de dades no ha tornat cap recompte.`);
  return r.count;
}

/** «Localitzada» és el mateix criteri que /mapa: la capa «on es diu», en un lloc amb nom públic i coordenades. */
export async function comptaXifres(client: SupabaseClient): Promise<XifresPortada> {
  const [dites, localitzades, ambSignificat] = await Promise.all([
    recompta(client.from("dites").select("id", RECOMPTE), "les dites"),
    recompta(
      client
        .from("dites")
        .select("id, dites_llocs!inner(capa, poblacions!inner(lat, nom_public))", RECOMPTE)
        .eq("dites_llocs.capa", "on_es_diu")
        .not("dites_llocs.poblacions.lat", "is", null)
        .not("dites_llocs.poblacions.nom_public", "is", null),
      "les dites localitzades",
    ),
    recompta(
      client
        .from("dites")
        .select("id, explicacions!inner(estat)", RECOMPTE)
        .eq("explicacions.estat", "aprovada"),
      "les dites amb significat",
    ),
  ]);
  return { dites, localitzades, ambSignificat };
}

const xifresEnCache = unstable_cache(() => comptaXifres(supabasePublic()), [ETIQUETA_XIFRES], {
  revalidate: SEGONS_DE_REVALIDACIO,
  tags: [ETIQUETA_XIFRES],
});

export async function xifresPortada(
  llegeix: () => Promise<XifresPortada> = xifresEnCache,
): Promise<XifresPortada | null> {
  try {
    return await llegeix();
  } catch (error) {
    registra("error", { esdeveniment: "xifres-portada", error: descriuError(error) });
    return null;
  }
}
