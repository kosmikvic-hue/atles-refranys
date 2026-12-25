import Link from "next/link";
import type { Metadata } from "next";
import Image from "next/image";
import { EnllacBoto } from "@/components/comuns/Comuns";
import { Pagina } from "@/components/marc/Marc";
import { TargetesXifres } from "@/components/xifres/TargetesXifres";
import { PARAGRAF_BENVINGUDA, TITOL_BENVINGUDA } from "@/domini/benvinguda";
import { nomPresentat, resumDelLloc } from "@/domini/llocs";
import { formatNombre } from "@/domini/text";
import { targetesXifres } from "@/domini/xifres";
import { categoriesPrincipals, ditaDelDia, llocsAmbMesDites } from "@/servidor/consultes";
import { xifresPortada } from "@/servidor/xifres";
import estils from "./pagines.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: { absolute: "Dites i refranys dels Països Catalans" } };

function avuiAMadrid(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

export default async function Inici() {
  const [delDia, temes, llocs, xifres] = await Promise.all([
    ditaDelDia(avuiAMadrid()),
    categoriesPrincipals(8),
    llocsAmbMesDites(8),
    xifresPortada(),
  ]);
  return (
    <Pagina>
      <div className={estils.blocs}>
        <section className={estils.benvinguda} aria-labelledby="titol-benvinguda">
          <Image
            className={estils.rosa}
            src="/marca/simbol-clar.svg"
            alt=""
            width={90}
            height={90}
            unoptimized
          />
          <h1 id="titol-benvinguda" className={estils.titolHero}>
            {TITOL_BENVINGUDA}
          </h1>
          <p className={estils.paragrafHero}>{PARAGRAF_BENVINGUDA}</p>
          <div className={estils.botons}>
            <EnllacBoto href="/mapa">Explora el mapa</EnllacBoto>
            <EnllacBoto href="/cerca" secundari>
              Cerca un refrany
            </EnllacBoto>
            <EnllacBoto href="/aporta" secundari>
              Aporta un refrany
            </EnllacBoto>
          </div>
        </section>

        <TargetesXifres targetes={targetesXifres(xifres)} />

        <section aria-labelledby="titol-del-dia">
          {delDia ? (
            <div className={estils.destacat}>
              <h2 id="titol-del-dia" className={estils.etiqueta}>
                ✦ Refrany del dia
              </h2>
              <p>
                <Link className={estils.refranyDelDia} href={`/dita/${delDia.id}`}>
                  {delDia.text}
                </Link>
              </p>
              {delDia.nota_font ? (
                <p className={estils.nota}>Nota de Viquidites: {delDia.nota_font}</p>
              ) : null}
              <div className={estils.destacatPeu}>
                <Link className={estils.enllacFitxa} href={`/dita/${delDia.id}`}>
                  Obre la fitxa →
                </Link>
              </div>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="titol-temes">
          <div className={estils.capSeccio}>
            <h2 id="titol-temes" className={estils.titolSeccio}>
              Explora per temes
            </h2>
            <Link className={estils.enllacSeccio} href="/cerca">
              Cerca per temes →
            </Link>
          </div>
          <ul className={estils.graellaTemes}>
            {temes.map((t) => (
              <li key={t.slug}>
                <Link className={estils.tema} href={`/cerca?tema=${t.slug}`}>
                  <strong>{t.nom}</strong>
                  <span className={estils.xifraTabular}>{formatNombre(t.n_dites)} dites i variants</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="titol-llocs">
          <div className={estils.capSeccio}>
            <h2 id="titol-llocs" className={estils.titolSeccio}>
              Llocs amb més dites
            </h2>
            <Link className={estils.enllacSeccio} href="/mapa">
              Obre el mapa general →
            </Link>
          </div>
          <ul className={estils.graellaTemes}>
            {llocs.map((l) => (
              <li key={l.slug}>
                <Link className={estils.tema} href={`/lloc/${l.slug}`}>
                  <strong>{nomPresentat(l.nom_ca)}</strong>
                  <span className={estils.xifraTabular}>
                    {resumDelLloc(
                      formatNombre(l.n_on_es_diu),
                      l.n_sobre_lloc > 0 ? formatNombre(l.n_sobre_lloc) : null,
                    )}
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
