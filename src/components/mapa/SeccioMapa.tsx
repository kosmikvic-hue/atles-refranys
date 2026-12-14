import Link from "next/link";
import { ETIQUETA_CAPA, nomPresentat } from "@/domini/llocs";
import type { Capa, TipusPoblacio } from "@/domini/llocs";
import { puntsDelMapa, resumDelMapa } from "@/domini/mapa";
import type { LlocDelMapa } from "@/domini/mapa";
import { formatNombre } from "@/domini/text";
import { Pestanyes, TitolRotul } from "../comuns/Comuns";
import { MapaAtles } from "./MapaAtles";
import estils from "./mapa.module.css";

export interface LlocDeLaSeccio extends LlocDelMapa {
  comarca: string | null;
}

const NOM_TIPUS: Partial<Record<TipusPoblacio, string>> = {
  comarca: "comarca o regió",
  illa: "illa",
  territori: "territori",
  area_dialectal: "àrea dialectal",
};

type Forma = "cercle" | "anell" | "zona" | "rombe";

function Simbol({ forma }: { forma: Forma }) {
  return (
    <svg className={estils.simbol} viewBox="0 0 28 28" aria-hidden="true">
      {forma === "rombe" ? (
        <path className={estils.rombe} d="M14 4 24 14 14 24 4 14Z" />
      ) : (
        <circle className={estils[forma]} cx="14" cy="14" r="8" />
      )}
    </svg>
  );
}

export function SeccioMapa({
  capa,
  pestanyes,
  llocs,
  buit,
  titolVisible = true,
}: {
  capa: Capa;
  titolVisible?: boolean;
  pestanyes?: { hrefs: Record<Capa, string>; recomptes: Record<Capa, number> };
  llocs: readonly LlocDeLaSeccio[];
  buit: string;
}) {
  const punts = puntsDelMapa(llocs);
  const resum = resumDelMapa(
    capa,
    llocs.map((l) => l.nom),
  );
  const senseCoordenades = llocs.length - punts.length;
  return (
    <section
      className={estils.seccio}
      aria-labelledby={titolVisible ? "titol-mapa" : undefined}
      aria-label={titolVisible ? undefined : "Al mapa"}
      data-bloc="mapa"
    >
      {titolVisible ? <TitolRotul id="titol-mapa">Al mapa</TitolRotul> : null}
      {pestanyes ? (
        <Pestanyes
          etiqueta="Capes del mapa"
          pestanyes={(["on_es_diu", "sobre_lloc"] as const).map((c) => ({
            href: pestanyes.hrefs[c],
            text: `${ETIQUETA_CAPA[c]} (${formatNombre(pestanyes.recomptes[c])})`,
            activa: c === capa,
          }))}
        />
      ) : null}
      <div className={estils.graella}>
        <MapaAtles punts={punts} capa={capa} resum={resum} />
        <div className={estils.costat} data-llista-llocs>
          <ul className={estils.llegenda} aria-label="Llegenda del mapa">
            <li>
              <Simbol forma={capa === "on_es_diu" ? "cercle" : "anell"} /> Registrat a Viquidites
            </li>
            <li>
              <Simbol forma="zona" /> Zona (comarca, illa o àrea)
            </li>
            <li>
              <Simbol forma="rombe" /> Ho diu la comunitat
            </li>
          </ul>
          {pestanyes ? (
            <h3 className={estils.titolLlista}>
              {ETIQUETA_CAPA[capa]}: {formatNombre(llocs.length)} {llocs.length === 1 ? "lloc" : "llocs"}
            </h3>
          ) : null}
          {llocs.length === 0 ? (
            <p className={estils.nota}>{buit}</p>
          ) : (
            <ul className={estils.llocs}>
              {llocs.map((l) => (
                <li key={l.slug}>
                  <Link href={`/lloc/${l.slug}`}>{nomPresentat(l.nom)}</Link>
                  <span className={estils.nota}>
                    {[NOM_TIPUS[l.tipus], l.comarca, l.lat === null ? "sense punt al mapa" : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {senseCoordenades > 0 ? (
            <p className={estils.nota}>
              {formatNombre(senseCoordenades)}{" "}
              {senseCoordenades === 1 ? "lloc encara no té" : "llocs encara no tenen"} coordenades i només
              surten a la llista.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
