import "server-only";
import { z } from "zod";
import type { Capa } from "@/domini/llocs";
import type { LlocResum } from "@/domini/mapa-general";
import type { LlocDelMapa } from "@/domini/mapa";
import { supabasePublic } from "./supabase-public";

const TipusPoblacio = z.enum([
  "territori",
  "illa",
  "comarca",
  "municipi",
  "entitat",
  "nucli",
  "barri",
  "area_dialectal",
  "altres",
]);

function comprova<T>(
  esquema: z.ZodType<T>,
  resultat: { data: unknown; error: { message: string } | null },
  que: string,
): T {
  if (resultat.error) throw new Error(`No s'ha pogut llegir ${que}: ${resultat.error.message}`);
  return esquema.parse(resultat.data);
}

const DitaBreu = z.object({ id: z.string(), text: z.string() });
export type DitaBreu = z.infer<typeof DitaBreu>;

const ResultatCerca = z.object({
  id: z.string(),
  text: z.string(),
  tipus: z.enum(["principal", "variant"]),
  n_llocs_on_es_diu: z.number(),
});
export type ResultatCerca = z.infer<typeof ResultatCerca>;

export async function recompteDites(): Promise<number> {
  const r = await supabasePublic().from("dites").select("id", { count: "exact", head: true });
  if (r.error) throw new Error(`No s'ha pogut comptar les dites: ${r.error.message}`);
  return r.count ?? 0;
}

export async function ditaDelDia(data: string): Promise<(DitaBreu & { nota_font: string | null }) | null> {
  const files = comprova(
    z.array(DitaBreu.extend({ nota_font: z.string().nullable() })),
    await supabasePublic().rpc("dita_del_dia", { p_data: data }),
    "la dita del dia",
  );
  return files[0] ?? null;
}

export async function cercaDites(q: string, categoria: string | null): Promise<ResultatCerca[]> {
  return comprova(
    z.array(ResultatCerca),
    await supabasePublic().rpc("cerca_dites", { p_q: q, p_categoria: categoria, p_limit: 100 }),
    "els resultats de la cerca",
  );
}

const Categoria = z.object({ slug: z.string(), nom: z.string(), n_dites: z.number() });
export type Categoria = z.infer<typeof Categoria>;

export async function categoriesPrincipals(limit: number): Promise<Categoria[]> {
  return comprova(
    z.array(Categoria),
    await supabasePublic()
      .from("v_categories_resum")
      .select("slug, nom, n_dites")
      .order("n_dites", { ascending: false })
      .order("slug")
      .limit(limit),
    "els temes",
  );
}

export async function categoria(slug: string): Promise<Categoria | null> {
  const files = comprova(
    z.array(Categoria),
    await supabasePublic().from("v_categories_resum").select("slug, nom, n_dites").eq("slug", slug).limit(1),
    "el tema",
  );
  return files[0] ?? null;
}

const ResumLloc = z.object({
  id: z.number(),
  slug: z.string(),
  nom_ca: z.string(),
  tipus: TipusPoblacio,
  comarca: z.string().nullable(),
  territori: z.string().nullable(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  n_on_es_diu: z.number(),
  n_sobre_lloc: z.number(),
});
export type ResumLloc = z.infer<typeof ResumLloc>;

const CAMPS_LLOC = "id, slug, nom_ca, tipus, comarca, territori, lat, lon, n_on_es_diu, n_sobre_lloc";

export async function llocsAmbMesDites(limit: number): Promise<ResumLloc[]> {
  return comprova(
    z.array(ResumLloc),
    await supabasePublic()
      .from("v_poblacions_resum")
      .select(CAMPS_LLOC)
      .order("n_on_es_diu", { ascending: false })
      .order("slug")
      .limit(limit),
    "els llocs",
  );
}

const PoblacioEmbegida = z.object({
  slug: z.string(),
  nom_ca: z.string().nullable(),
  tipus: TipusPoblacio,
  comarca: z.string().nullable(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
});

const Fitxa = z.object({
  id: z.string(),
  text: z.string(),
  tipus: z.enum(["principal", "variant"]),
  principal_id: z.string().nullable(),
  variant_de_id: z.string().nullable(),
  nota_font: z.string().nullable(),
  origen: z.string(),
  dites_categories: z.array(z.object({ categories: z.object({ slug: z.string(), nom: z.string() }) })),
  dites_atribucions: z.array(
    z.object({ pagina: z.string().nullable(), url: z.string(), oldid: z.number().nullable() }),
  ),
  dites_llocs: z.array(
    z.object({
      capa: z.enum(["on_es_diu", "sobre_lloc"]),
      lloc_text_font: z.string(),
      origen: z.string(),
      poblacions: PoblacioEmbegida,
    }),
  ),
  explicacions: z.array(
    z.object({
      significat: z.string(),
      exemple_us: z.string().nullable(),
      origen: z.enum(["ia", "usuari", "moderacio"]),
    }),
  ),
});

export interface LlocDeLaFitxa extends LlocDelMapa {
  comarca: string | null;
}

export interface FitxaDita {
  id: string;
  text: string;
  tipus: "principal" | "variant";
  notaFont: string | null;
  deLaComunitat: boolean;
  explicacio: { significat: string; exempleUs: string | null; deLaComunitat: boolean } | null;
  categories: { slug: string; nom: string }[];
  atribucions: { pagina: string | null; url: string; oldid: number | null }[];
  llocs: Record<Capa, LlocDeLaFitxa[]>;
  personesComunitat: number;
  principal: DitaBreu | null;
  variants: DitaBreu[];
}

const LlocComunitat = z.object({
  slug: z.string(),
  nom: z.string(),
  tipus: TipusPoblacio,
  comarca: z.string().nullable(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  persones: z.number().int().positive(),
});

const origenDelLloc = (origen: string): LlocDelMapa["origen"] =>
  origen === "usuari" ? "comunitat" : "viquidites";

const ordenaPerNom = <T extends { nom: string }>(a: T, b: T) => a.nom.localeCompare(b.nom, "ca");

export async function fitxaDita(id: string): Promise<FitxaDita | null> {
  const bd = supabasePublic();
  const files = comprova(
    z.array(Fitxa),
    await bd
      .from("dites")
      .select(
        `id, text, tipus, principal_id, variant_de_id, nota_font, origen,
         dites_categories(categories(slug, nom)),
         dites_atribucions(pagina, url, oldid),
         dites_llocs(capa, lloc_text_font, origen, poblacions(slug, nom_ca:nom_public, tipus, comarca, lat, lon)),
         explicacions(significat, exemple_us, origen)`,
      )
      .eq("id", id)
      .limit(1),
    "la fitxa",
  );
  const d = files[0];
  if (!d) return null;

  const arrel = d.principal_id ?? d.id;
  const [familia, revisio, recompte] = await Promise.all([
    bd.from("dites").select("id, text").or(`id.eq.${arrel},principal_id.eq.${arrel}`).order("text"),
    bd
      .from("dites")
      .select("id, text")
      .or(
        [
          `variant_de_id.eq.${d.id}`,
          ...(d.variant_de_id ? [`id.eq.${d.variant_de_id}`, `variant_de_id.eq.${d.variant_de_id}`] : []),
        ].join(","),
      )
      .order("text"),
    bd.rpc("llocs_comunitat", { p_dita: d.id }),
  ]);
  const germanes = [
    ...new Map(
      [
        ...comprova(z.array(DitaBreu), familia, "les variants"),
        ...comprova(z.array(DitaBreu), revisio, "les variants de la revisió"),
      ].map((g) => [g.id, g]),
    ).values(),
  ];
  const comunitat = comprova(z.array(LlocComunitat), recompte, "el «Jo també ho dic»");

  const llocsDe = (capa: Capa): LlocDeLaFitxa[] =>
    [
      ...new Map(
        d.dites_llocs
          .filter((l) => l.capa === capa && l.poblacions.nom_ca !== null)
          .map((l) => [
            l.poblacions.slug,
            { ...l.poblacions, nom_ca: l.poblacions.nom_ca ?? "", origen: origenDelLloc(l.origen) },
          ]),
      ).values(),
    ]
      .map((p) => ({
        slug: p.slug,
        nom: p.nom_ca,
        tipus: p.tipus,
        comarca: p.comarca,
        lat: p.lat,
        lon: p.lon,
        origen: p.origen,
      }))
      .sort(ordenaPerNom);
  const onEsDiu = llocsDe("on_es_diu");
  const llocsComunitat = comunitat
    .filter((l) => !onEsDiu.some((v) => v.slug === l.slug))
    .map((l) => ({
      slug: l.slug,
      nom: l.nom,
      tipus: l.tipus,
      comarca: l.comarca,
      lat: l.lat,
      lon: l.lon,
      origen: "comunitat" as const,
    }));

  const explicacio = d.explicacions[0];
  return {
    id: d.id,
    text: d.text,
    tipus: d.tipus,
    notaFont: d.nota_font,
    deLaComunitat: d.origen === "usuari",
    explicacio: explicacio
      ? {
          significat: explicacio.significat,
          exempleUs: explicacio.exemple_us,
          deLaComunitat: explicacio.origen === "usuari",
        }
      : null,
    categories: d.dites_categories.map((c) => c.categories).sort((a, b) => a.nom.localeCompare(b.nom, "ca")),
    atribucions: d.dites_atribucions,
    llocs: {
      on_es_diu: [...onEsDiu, ...llocsComunitat].sort(ordenaPerNom),
      sobre_lloc: llocsDe("sobre_lloc"),
    },
    personesComunitat: comunitat.reduce((suma, p) => suma + p.persones, 0),
    principal: d.principal_id ? (germanes.find((g) => g.id === d.principal_id) ?? null) : null,
    variants: germanes.filter((g) => g.id !== d.id && g.id !== d.principal_id),
  };
}

export async function lloc(slug: string): Promise<ResumLloc | null> {
  const files = comprova(
    z.array(ResumLloc),
    await supabasePublic().from("v_poblacions_resum").select(CAMPS_LLOC).eq("slug", slug).limit(1),
    "el lloc",
  );
  return files[0] ?? null;
}

export async function ditesDelLloc(poblacioId: number, capa: Capa): Promise<DitaBreu[]> {
  const files = comprova(
    z.array(z.object({ dites: DitaBreu })),
    await supabasePublic()
      .from("dites_llocs")
      .select("dites(id, text)")
      .eq("poblacio_id", poblacioId)
      .eq("capa", capa)
      .limit(500),
    "les dites del lloc",
  );
  return files.map((f) => f.dites).sort((a, b) => a.text.localeCompare(b.text, "ca"));
}

const LlocDelMapaGeneral = z.object({
  slug: z.string(),
  nom_ca: z.string(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  n_on_es_diu: z.number(),
});

export async function llocsDelMapaGeneral(): Promise<LlocResum[]> {
  const files = comprova(
    z.array(LlocDelMapaGeneral),
    await supabasePublic()
      .from("v_poblacions_resum")
      .select("slug, nom_ca, lat, lon, n_on_es_diu")
      .gt("n_on_es_diu", 0)
      .order("slug"),
    "els llocs del mapa general",
  );
  return files.map((f) => ({
    slug: f.slug,
    nom: f.nom_ca,
    lat: f.lat,
    lon: f.lon,
    nDites: f.n_on_es_diu,
  }));
}

const PobleTrobat = z.object({
  id: z.number().int().positive(),
  nom: z.string(),
  comarca: z.string().nullable(),
});
export type PobleTrobat = z.infer<typeof PobleTrobat>;

/** Autocompletat: sense accents i amb els àlies en castellà o francès (la BD fa la feina). */
export async function cercaPoblacions(text: string): Promise<PobleTrobat[]> {
  return comprova(
    z.array(PobleTrobat),
    await supabasePublic().rpc("cerca_poblacions", { p_text: text }),
    "les poblacions",
  );
}
