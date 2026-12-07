import Link from "next/link";
import type { Metadata } from "next";
import { FormulariCerca } from "@/components/cerca/FormulariCerca";
import { Pagina } from "@/components/marc/Marc";
import { formatNombre } from "@/domini/text";
import { categoriesPrincipals, ditaDelDia, llocsAmbMesDites, recompteDites } from "@/servidor/consultes";
import estils from "./pagines.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: { absolute: "Dites i refranys dels Països Catalans" } };

function avuiAMadrid(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

export default async function Inici() {
  const [total, delDia, temes, llocs] = await Promise.all([
    recompteDites(),
    ditaDelDia(avuiAMadrid()),
    categoriesPrincipals(8),
    llocsAmbMesDites(8),
  ]);
  return (
    <Pagina>
      <div className={estils.blocs}>
        <section className={estils.estret} aria-labelledby="titol-cerca">
          <h1 id="titol-cerca" className={estils.titol}>
            Cerca un refrany
          </h1>
          <p className={estils.subtitol}>{formatNombre(total)} dites i refranys en català, i on es diuen.</p>
          <FormulariCerca />
          {delDia ? (
            <div className={estils.destacat}>
              <h2 className={estils.etiqueta}>Refrany del dia</h2>
              <p>
                <Link className={estils.refranyDelDia} href={`/dita/${delDia.id}`}>
                  {delDia.text}
                </Link>
              </p>
              {delDia.nota_font ? (
                <p className={estils.nota}>Nota de Viquidites: {delDia.nota_font}</p>
              ) : null}
            </div>
          ) : null}
        </section>

        <section aria-labelledby="titol-temes">
          <h2 id="titol-temes" className={estils.titolSeccio}>
            Explora per temes
          </h2>
          <ul className={estils.graellaTemes}>
            {temes.map((t) => (
              <li key={t.slug}>
                <Link className={estils.tema} href={`/cerca?tema=${t.slug}`}>
                  <strong>{t.nom}</strong>
                  <span>{formatNombre(t.n_dites)} dites i variants</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="titol-llocs">
          <h2 id="titol-llocs" className={estils.titolSeccio}>
            Què es diu al teu poble?
          </h2>
          <ul className={estils.graellaTemes}>
            {llocs.map((l) => (
              <li key={l.slug}>
                <Link className={estils.tema} href={`/lloc/${l.slug}`}>
                  <strong>{l.nom_ca}</strong>
                  <span>
                    {formatNombre(l.n_on_es_diu)} es diuen aquí · {formatNombre(l.n_sobre_lloc)} en parlen
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Pagina>
  );
}
