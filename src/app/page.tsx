import Link from "next/link";
import type { Metadata } from "next";
import Image from "next/image";
import { EnllacBoto } from "@/components/comuns/Comuns";
import { IconaTema, SiluetaTerritori } from "@/components/comuns/IconesAtles";
import { DadesEstructurades } from "@/components/marc/DadesEstructurades";
import { Pagina } from "@/components/marc/Marc";
import { TargetesXifres } from "@/components/xifres/TargetesXifres";
import { PARAGRAF_BENVINGUDA, TITOL_BENVINGUDA } from "@/domini/benvinguda";
import { nomPresentat, resumDelLloc } from "@/domini/llocs";
import { metadadesPortada } from "@/domini/seo";
import { formatNombre } from "@/domini/text";
import { targetesXifres } from "@/domini/xifres";
import { categoriesPrincipals, ditaDelDia, llocsAmbMesDites } from "@/servidor/consultes";
import { xifresPortada } from "@/servidor/xifres";
import estils from "./pagines.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = metadadesPortada();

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
      <DadesEstructurades />
      <div className={estils.blocs}>
        <div className={estils.heroGraella}>
          <section className={estils.benvinguda} aria-labelledby="titol-benvinguda">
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

          <div className={estils.heroMapa}>
            <Image
              className={estils.heroMapaImatge}
              src="/marca/mapa-portada.svg"
              alt="Mapa il·lustrat dels Països Catalans amb el requadre de l'Alguer"
              width={640}
              height={540}
              unoptimized
              preload
            />
          </div>

          <div className={estils.heroXifres}>
            <TargetesXifres targetes={targetesXifres(xifres)} />
          </div>
        </div>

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
              Totes les categories →
            </Link>
          </div>
          <ul className={estils.graellaTemes}>
            {temes.map((t) => (
              <li key={t.slug}>
                <Link className={estils.tema} href={`/cerca?tema=${t.slug}`}>
                  <span className={estils.iconaTema}>
                    <IconaTema slug={t.slug} className={estils.iconaTemaSvg} />
                  </span>
                  <span className={estils.temaText}>
                    <strong>{t.nom}</strong>
                    <span className={estils.xifraTabular}>{formatNombre(t.n_dites)} dites i variants</span>
                  </span>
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
      </div>
    </Pagina>
  );
}
