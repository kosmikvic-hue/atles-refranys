import type { Metadata } from "next";
import { FormulariCerca } from "@/components/cerca/FormulariCerca";
import { EnllacBoto, Molla } from "@/components/comuns/Comuns";
import { LlistaDites } from "@/components/dites/LlistaDites";
import { Pagina } from "@/components/marc/Marc";
import { formatNombre } from "@/domini/text";
import { categoria, cercaDites } from "@/servidor/consultes";
import estils from "../pagines.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Cerca", robots: { index: false } };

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
  const tema = slugTema ? await categoria(slugTema) : null;
  const resultats = q || tema ? await cercaDites(q, tema?.slug ?? null) : [];
  const titol = tema ? `Dites sobre ${tema.nom.toLowerCase()}` : "Resultats de la cerca";
  return (
    <Pagina>
      <div className={estils.estret}>
        <Molla passos={[{ href: "/", text: "Inici" }, { text: tema ? tema.nom : "Cerca" }]} />
        <h1 className={estils.titol}>{titol}</h1>
        <FormulariCerca valor={q} />
        <p className={estils.recompte} role="status">
          {q || tema
            ? `${formatNombre(resultats.length)}${resultats.length === 100 ? " o més" : ""} ${resultats.length === 1 ? "resultat" : "resultats"}`
            : "Escriu alguna paraula per cercar."}
        </p>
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
    </Pagina>
  );
}
