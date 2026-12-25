import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Molla, TitolRotul, Xips } from "@/components/comuns/Comuns";
import { Pagina } from "@/components/marc/Marc";
import { SeccioMapa } from "@/components/mapa/SeccioMapa";
import { AccionsFitxa } from "@/components/participacio/AccionsFitxa";
import { AportaSignificat } from "@/components/participacio/AportaSignificat";
import { DialegParticipacio } from "@/components/participacio/DialegParticipacio";
import { DIALEGS } from "@/components/participacio/dialegs";
import { JoTambeHoDic } from "@/components/participacio/JoTambeHoDic";
import { ObreDialeg } from "@/components/participacio/ObreDialeg";
import { ProposaVariant } from "@/components/participacio/ProposaVariant";
import { metadadesPagina } from "@/domini/seo";
import { formatNombre } from "@/domini/text";
import { fitxaDita } from "@/servidor/consultes";
import { clauDeLlocTurnstile } from "@/servidor/participacio/config";
import { capaDelsParametres } from "../../capa";
import estils from "../../pagines.module.css";
import { aportaJoTambe, aportaSignificat, aportaVariant } from "./accions";

export const revalidate = 3600;

const ID_VALID = /^[a-z]{2}-[0-9a-z-]{4,40}$/;

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function carrega(id: string) {
  if (!ID_VALID.test(id)) notFound();
  const fitxa = await fitxaDita(id);
  if (!fitxa) notFound();
  return fitxa;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const fitxa = await carrega(id);
  return metadadesPagina(
    `/dita/${encodeURIComponent(id)}`,
    fitxa.text,
    `${fitxa.text} On es diu i què vol dir. Font: ${fitxa.deLaComunitat ? "aportació de la comunitat" : "Viquidites"} (CC BY-SA 4.0).`,
  );
}

export default async function FitxaDeRefrany({ params, searchParams }: Props) {
  const { id } = await params;
  const capa = capaDelsParametres((await searchParams)["capa"], "on_es_diu");
  const fitxa = await carrega(id);
  const llocsViquidites = fitxa.llocs.on_es_diu.filter((l) => l.origen === "viquidites").length;
  const primeraCategoria = fitxa.categories[0];
  const clauLloc = clauDeLlocTurnstile();
  return (
    <Pagina>
      <article className={estils.fitxa} data-pagina="fitxa">
        <div data-bloc="ruta">
          <Molla
            passos={[
              { href: "/", text: "Inici" },
              ...(primeraCategoria
                ? [{ href: `/cerca?tema=${primeraCategoria.slug}`, text: primeraCategoria.nom }]
                : []),
              { text: "Fitxa" },
            ]}
          />
        </div>
        <h1 className={estils.refrany} data-bloc="titol">
          {fitxa.text}
        </h1>
        <p className={estils.recompte} data-bloc="recompte">
          Ho han dit {formatNombre(llocsViquidites)} {llocsViquidites === 1 ? "lloc" : "llocs"} segons
          Viquidites i {formatNombre(fitxa.personesComunitat)}{" "}
          {fitxa.personesComunitat === 1 ? "persona" : "persones"} de la comunitat.
        </p>

        {clauLloc ? <AccionsFitxa /> : null}

        <SeccioMapa
          titolVisible={false}
          capa={capa}
          pestanyes={{
            hrefs: { on_es_diu: `/dita/${fitxa.id}`, sobre_lloc: `/dita/${fitxa.id}?capa=sobre_lloc` },
            recomptes: { on_es_diu: fitxa.llocs.on_es_diu.length, sobre_lloc: fitxa.llocs.sobre_lloc.length },
          }}
          llocs={fitxa.llocs[capa]}
          buit={
            capa === "on_es_diu" ? "Encara no sabem on es diu." : "Aquesta dita no parla de cap lloc concret."
          }
        />

        <div data-bloc="temes">
          <Xips elements={fitxa.categories.map((c) => ({ href: `/cerca?tema=${c.slug}`, text: c.nom }))} />
        </div>
        <section className={estils.explicacio} aria-labelledby="titol-explicacio" data-bloc="explicacio">
          <TitolRotul id="titol-explicacio">Què vol dir?</TitolRotul>
          {fitxa.explicacio ? (
            <>
              <p className={estils.significat}>{fitxa.explicacio.significat}</p>
              {fitxa.explicacio.exempleUs ? (
                <p className={estils.nota}>Exemple: {fitxa.explicacio.exempleUs}</p>
              ) : null}
              {fitxa.explicacio.deLaComunitat ? (
                <p className={estils.nota}>Significat aportat per la comunitat i revisat per l’Atles.</p>
              ) : null}
            </>
          ) : (
            <>
              <p className={estils.buida}>Encara no tenim l’explicació. Saps què vol dir?</p>
              {clauLloc ? (
                <ObreDialeg idDialeg={DIALEGS.significat} aspecte="secundari">
                  Aporta el significat
                </ObreDialeg>
              ) : null}
            </>
          )}
          {fitxa.notaFont ? <p className={estils.nota}>Nota de Viquidites: {fitxa.notaFont}</p> : null}
        </section>

        {fitxa.principal || fitxa.variants.length > 0 || clauLloc ? (
          <section aria-labelledby="titol-variants" data-bloc="variants">
            <TitolRotul id="titol-variants">Altres maneres de dir-ho</TitolRotul>
            {fitxa.principal || fitxa.variants.length > 0 ? (
              <ul className={estils.variants}>
                {[...(fitxa.principal ? [fitxa.principal] : []), ...fitxa.variants].map((v) => (
                  <li key={v.id}>
                    <Link href={`/dita/${v.id}`}>{v.text}</Link>
                    {v.id === fitxa.principal?.id ? " (forma principal)" : ""}
                  </li>
                ))}
              </ul>
            ) : null}
            {clauLloc ? (
              <ObreDialeg idDialeg={DIALEGS.variant} aspecte="enllac">
                Proposa una variant
              </ObreDialeg>
            ) : null}
          </section>
        ) : null}

        {fitxa.deLaComunitat ? (
          <p className={estils.font}>
            Font: aportació anònima de la comunitat, revisada per l’Atles. Text sota llicència{" "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ca">CC BY-SA 4.0</a>.
          </p>
        ) : (
          <p className={estils.font}>
            Font:{" "}
            {fitxa.atribucions.map((a, i) => (
              <span key={a.url}>
                {i > 0 ? ", " : ""}
                <a href={a.oldid ? `https://ca.wikiquote.org/w/index.php?oldid=${a.oldid}` : a.url}>
                  Viquidites, pàgina «{a.pagina ?? a.url}»
                </a>
              </span>
            ))}
            . Text sota llicència{" "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ca">CC BY-SA 4.0</a>.
          </p>
        )}
        {clauLloc ? (
          <>
            <DialegParticipacio id={DIALEGS.joTambe} titol="Jo també ho dic">
              <JoTambeHoDic ditaId={fitxa.id} accio={aportaJoTambe} clauLloc={clauLloc} />
            </DialegParticipacio>
            <DialegParticipacio id={DIALEGS.variant} titol="Proposa una variant">
              <ProposaVariant ditaId={fitxa.id} accio={aportaVariant} clauLloc={clauLloc} />
            </DialegParticipacio>
            {fitxa.explicacio ? null : (
              <DialegParticipacio id={DIALEGS.significat} titol="Aporta el significat">
                <AportaSignificat ditaId={fitxa.id} accio={aportaSignificat} clauLloc={clauLloc} />
              </DialegParticipacio>
            )}
          </>
        ) : null}
      </article>
    </Pagina>
  );
}
