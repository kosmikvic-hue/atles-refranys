import Link from "next/link";
import type { Metadata } from "next";
import { FormulariCerca } from "@/components/cerca/FormulariCerca";
import { EnllacBoto, Molla } from "@/components/comuns/Comuns";
import { SiluetaTerritori } from "@/components/comuns/IconesAtles";
import { LlistaDites } from "@/components/dites/LlistaDites";
import { Pagina } from "@/components/marc/Marc";
import { nomPresentat, resumDelLloc } from "@/domini/llocs";
import { metadadesPagina } from "@/domini/seo";
import { formatNombre } from "@/domini/text";
import { categoria, categoriesPrincipals, cercaDites, llocsAmbMesDites } from "@/servidor/consultes";
import estils from "../pagines.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...metadadesPagina(
    "/cerca",
    "Cerca",
    "Cerca refranys i dites populars en català per paraula, per tema o per significat a l'Atles de refranys dels Països Catalans.",
  ),
  robots: { index: false },
};

function primer(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim().slice(0, 200) ?? "";
}

export default async function Cerca({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = primer(params["q"]);
  const slugTema = primer(params["tema"]);
  const [tema, categories, territoris] = await Promise.all([
    slugTema ? categoria(slugTema) : Promise.resolve(null),
    categoriesPrincipals(6),
    llocsAmbMesDites(4),
  ]);
  const resultats = q || tema ? await cercaDites(q, tema?.slug ?? null) : [];
  const titol = tema ? `Dites sobre ${tema.nom.toLowerCase()}` : "Cerca dites i refranys";
  const primera = resultats[0] ?? null;

  return (
    <Pagina>
      <Molla passos={[{ href: "/", text: "Inici" }, { text: tema ? tema.nom : "Cerca" }]} />
      <h1 className={estils.titol}>{titol}</h1>
      <FormulariCerca valor={q} />

      <ul className={estils.cercaFiltres} aria-label="Filtra per tema">
        <li>
          <Link
            className={tema === null ? `${estils.pindola} ${estils.pindolaActiva}` : estils.pindola}
            href={q ? `/cerca?q=${encodeURIComponent(q)}` : "/cerca"}
          >
            Tots els temes
          </Link>
        </li>
        {categories.map((c) => {
          const activa = tema?.slug === c.slug;
          const desti = q
            ? `/cerca?q=${encodeURIComponent(q)}&tema=${encodeURIComponent(c.slug)}`
            : `/cerca?tema=${encodeURIComponent(c.slug)}`;
          return (
            <li key={c.slug}>
              <Link
                className={activa ? `${estils.pindola} ${estils.pindolaActiva}` : estils.pindola}
                href={desti}
                aria-current={activa ? "true" : undefined}
              >
                {c.nom}
              </Link>
            </li>
          );
        })}
      </ul>

      <section className={estils.cercaTerritoris} aria-label="Territoris destacats">
        <ul className={estils.graellaTemes}>
          {territoris.map((l) => (
            <li key={l.slug}>
              <Link className={estils.tema} href={`/lloc/${l.slug}`}>
                <span className={estils.iconaTerritori}>
                  <SiluetaTerritori slug={l.slug} nom={l.nom_ca} className={estils.iconaTerritoriSvg} />
                </span>
                <span className={estils.temaText}>
                  <strong>{nomPresentat(l.nom_ca)}</strong>
                  <span className={estils.xifraTabular}>
                    {resumDelLloc(
                      formatNombre(l.n_on_es_diu),
                      l.n_sobre_lloc > 0 ? formatNombre(l.n_sobre_lloc) : null,
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className={estils.recompte} role="status">
        {q || tema
          ? `${formatNombre(resultats.length)}${resultats.length === 100 ? " o més" : ""} ${resultats.length === 1 ? "resultat" : "resultats"}`
          : "Escriu alguna paraula per cercar o tria un tema."}
      </p>

      <div className={primera ? estils.cercaResultatsGraella : undefined}>
        <div>
          <LlistaDites
            dites={resultats.map((r) => ({
              id: r.id,
              text: r.text,
              detall: [
                r.tipus === "variant" ? "Variant" : null,
                r.n_llocs_on_es_diu > 0
                  ? `Es diu a ${formatNombre(r.n_llocs_on_es_diu)} ${r.n_llocs_on_es_diu === 1 ? "lloc" : "llocs"}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
            }))}
            buit={q || tema ? "No hem trobat cap refrany. Prova amb menys paraules o sense el final." : ""}
          />
          {q ? (
            <div className={estils.aportaDesDeCerca}>
              <p>No hi has trobat el refrany que busques?</p>
              <EnllacBoto href={`/aporta?text=${encodeURIComponent(q)}`} secundari>
                Aporta aquest refrany
              </EnllacBoto>
            </div>
          ) : null}
        </div>

        {primera ? (
          <aside className={estils.fitxaResum} aria-label="Fitxa destacada">
            <p className={estils.etiqueta}>✦ Fitxa del refrany</p>
            <p className={estils.fitxaResumText}>{primera.text}</p>
            <p className={estils.nota}>
              {primera.n_llocs_on_es_diu > 0
                ? `Localitzat a ${formatNombre(primera.n_llocs_on_es_diu)} ${primera.n_llocs_on_es_diu === 1 ? "lloc" : "llocs"} al mapa.`
                : "Encara sense localització al mapa. Digues on es diu!"}
            </p>
            <EnllacBoto href={`/dita/${primera.id}`}>Obre la fitxa completa →</EnllacBoto>
          </aside>
        ) : null}
      </div>
    </Pagina>
  );
}
