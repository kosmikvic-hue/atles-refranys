import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Molla, Pestanyes } from "@/components/comuns/Comuns";
import { LlistaDites } from "@/components/dites/LlistaDites";
import { Pagina } from "@/components/marc/Marc";
import { SeccioMapa } from "@/components/mapa/SeccioMapa";
import { ETIQUETA_CAPA, nomPresentat } from "@/domini/llocs";
import { metadadesPagina } from "@/domini/seo";
import { formatNombre } from "@/domini/text";
import { ditesDelLloc, lloc } from "@/servidor/consultes";
import { capaDelsParametres } from "../../capa";
import estils from "../../pagines.module.css";

export const revalidate = 3600;

const SLUG_VALID = /^[a-z0-9-]{1,120}$/;

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function carrega(slug: string) {
  if (!SLUG_VALID.test(slug)) notFound();
  const poblacio = await lloc(slug);
  if (!poblacio) notFound();
  return poblacio;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const poblacio = await carrega((await params).slug);
  return metadadesPagina(
    `/lloc/${encodeURIComponent(poblacio.slug)}`,
    nomPresentat(poblacio.nom_ca),
    `Dites i refranys que es diuen a ${poblacio.nom_ca} i que hi fan referència.`,
  );
}

export default async function PaginaDeLloc({ params, searchParams }: Props) {
  const poblacio = await carrega((await params).slug);
  const capa = capaDelsParametres(
    (await searchParams)["capa"],
    poblacio.n_on_es_diu > 0 ? "on_es_diu" : "sobre_lloc",
  );
  const dites = await ditesDelLloc(poblacio.id, capa);
  const base = `/lloc/${poblacio.slug}` as const;
  const explicacio =
    capa === "on_es_diu"
      ? `Dites que es diuen a ${poblacio.nom_ca} segons Viquidites. Inclou variants.`
      : `Dites que parlen de ${poblacio.nom_ca}, encara que es diguin en altres llocs.`;
  return (
    <Pagina>
      <Molla passos={[{ href: "/", text: "Inici" }, { text: nomPresentat(poblacio.nom_ca) }]} />
      <h1 className={estils.titol}>{nomPresentat(poblacio.nom_ca)}</h1>
      <p className={estils.subtitol}>{[poblacio.comarca, poblacio.territori].filter(Boolean).join(" · ")}</p>

      <SeccioMapa
        capa={capa}
        llocs={[
          {
            slug: poblacio.slug,
            nom: poblacio.nom_ca,
            tipus: poblacio.tipus,
            comarca: poblacio.comarca,
            lat: poblacio.lat,
            lon: poblacio.lon,
            origen: "viquidites",
          },
        ]}
        buit="Encara no tenim les coordenades d’aquest lloc."
      />

      <section className={estils.blocs} aria-labelledby="titol-dites">
        <div>
          <h2 id="titol-dites" className={estils.titolSeccio}>
            {ETIQUETA_CAPA[capa]} ({formatNombre(dites.length)})
          </h2>
          <Pestanyes
            etiqueta="Dites del lloc"
            pestanyes={(["on_es_diu", "sobre_lloc"] as const).map((c) => ({
              href: `${base}?capa=${c}`,
              text: `${ETIQUETA_CAPA[c]} (${formatNombre(c === "on_es_diu" ? poblacio.n_on_es_diu : poblacio.n_sobre_lloc)})`,
              activa: c === capa,
            }))}
          />
          <p className={estils.recompte}>{explicacio}</p>
          <LlistaDites
            dites={dites}
            buit={
              capa === "on_es_diu"
                ? `Encara no sabem cap dita que es digui a ${poblacio.nom_ca}.`
                : `Encara no tenim cap dita sobre ${poblacio.nom_ca}.`
            }
          />
        </div>
      </section>
    </Pagina>
  );
}
