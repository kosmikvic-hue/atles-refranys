import type { Metadata } from "next";
import { Pagina } from "@/components/marc/Marc";
import { MapaGeneral } from "@/components/mapa/MapaGeneral";
import { agregaMapaGeneral } from "@/domini/mapa-general";
import { metadadesPagina } from "@/domini/seo";
import { formatNombre } from "@/domini/text";
import { ditesDelLloc, lloc, llocsDelMapaGeneral } from "@/servidor/consultes";
import estils from "../pagines.module.css";
import mapa from "./mapa-general.module.css";

export const revalidate = 3600;

export const metadata: Metadata = metadadesPagina(
  "/mapa",
  "Mapa general",
  "Mapa dels llocs dels Països Catalans on es diuen els refranys i les dites en català, amb les Illes Balears i l'Alguer.",
);

export default async function PaginaMapa() {
  const { punts, senseCoordenades } = agregaMapaGeneral(await llocsDelMapaGeneral());
  const destacat = [...punts].sort((a, b) => b.nDites - a.nDites)[0];
  let panellInicial = null;
  if (destacat) {
    const detall = await lloc(destacat.slug);
    if (detall) {
      const dites = await ditesDelLloc(detall.id, "on_es_diu");
      panellInicial = {
        slug: detall.slug,
        nom: detall.nom_ca,
        nDites: detall.n_on_es_diu,
        dites: dites.slice(0, 4).map((d) => ({ id: d.id, text: d.text })),
      };
    }
  }
  return (
    <Pagina>
      <h1 className={estils.titol}>Mapa general</h1>
      <p className={estils.subtitol}>On es diuen les dites, segons Viquidites.</p>
      <MapaGeneral punts={punts} panellInicial={panellInicial} />
      <section className={mapa.llegenda} aria-labelledby="titol-llegenda">
        <h2 id="titol-llegenda" className={estils.titolSeccio}>
          Llegenda
        </h2>
        <p>
          Cada cercle és un lloc on es diuen dites. Com més gran és el cercle, més dites hi ha registrades en
          aquell lloc: <strong>la mida indica el nombre de dites, no l’abast geogràfic real</strong> del lloc.
        </p>
        <p data-sense-coordenades={senseCoordenades}>
          {punts.length === 1 ? "Surt 1 lloc" : `Surten ${formatNombre(punts.length)} llocs`} al mapa.{" "}
          {senseCoordenades === 0
            ? "Tots els llocs de la capa «on es diu» tenen coordenades."
            : senseCoordenades === 1
              ? "1 lloc de la capa «on es diu» no surt perquè no en tenim les coordenades."
              : `${formatNombre(senseCoordenades)} llocs de la capa «on es diu» no surten perquè no en tenim les coordenades.`}
        </p>
        <p className={estils.nota}>Fes clic en un cercle per veure el nom del lloc i les seves dites.</p>
      </section>
    </Pagina>
  );
}
