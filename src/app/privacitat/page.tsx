import type { Metadata } from "next";
import { Pagina } from "@/components/marc/Marc";
import estils from "../pagines.module.css";

export const metadata: Metadata = {
  title: "Privacitat i galetes",
  robots: { index: false, follow: false },
};

export default function Privacitat() {
  return (
    <Pagina>
      <div className={estils.estret}>
        <p className={estils.esborrany} role="note">
          <strong>Esborrany pendent de revisió.</strong> Aquest text encara no està aprovat.
        </p>
        <h1 className={estils.titol}>Privacitat i galetes</h1>
        <p className={estils.subtitol}>
          Aquesta pàgina descriu què carrega avui el lloc i quines dades hi intervenen, a partir del que s’ha
          comprovat al codi i en funcionament.
        </p>

        <section className={estils.seccioText}>
          <h2 className={estils.titolSeccio}>Galetes i emmagatzematge al navegador</h2>
          <p>
            El lloc no fa servir galetes pròpies ni desa res a l’emmagatzematge del navegador (
            <code>localStorage</code>, <code>sessionStorage</code> o IndexedDB). S’ha comprovat amb un
            navegador a la portada, la cerca, una fitxa i una pàgina de poble del servidor de producció en
            local. No hi ha eines d’analítica ni de publicitat.
          </p>
        </section>

        <section className={estils.seccioText}>
          <h2 className={estils.titolSeccio}>Allotjament: Netlify</h2>
          <p>
            El lloc s’allotjarà a Netlify. Com qualsevol servidor web, Netlify rep l’adreça IP i les dades
            tècniques de cada petició (navegador, pàgina demanada) per servir el lloc i protegir-lo.
          </p>
        </section>

        <section className={estils.seccioText}>
          <h2 className={estils.titolSeccio}>Mapa: OpenFreeMap</h2>
          <p>
            El mapa de les fitxes i dels pobles carrega l’estil i les teseles de{" "}
            <a href="https://openfreemap.org">OpenFreeMap</a> (<code>tiles.openfreemap.org</code>) directament
            des del navegador. Per fer-ho, OpenFreeMap rep l’adreça IP del visitant.
          </p>
        </section>

        <section className={estils.seccioText}>
          <h2 className={estils.titolSeccio}>Base de dades: Supabase</h2>
          <p>
            Les dites i els llocs es llegeixen de Supabase des del servidor del lloc. El navegador del
            visitant no es connecta directament a Supabase. Ara mateix el lloc no té cap formulari de registre
            ni d’inici de sessió, ni cap funció de participació activa (ni aportacions, ni «Jo també ho dic»,
            ni butlletí). El servei d’autenticació de Supabase té el registre obert, però el lloc no hi
            ofereix cap accés.
          </p>
        </section>

        <section className={estils.seccioText}>
          <h2 className={estils.titolSeccio}>Donacions: PayPal</h2>
          <p>
            La pàgina de donacions té un enllaç a PayPal. Només en clicar-lo s’obre PayPal, que tracta les
            teves dades segons la seva pròpia política de privacitat. L’Atles no rep ni desa cap dada de
            pagament, i aquest enllaç no afegeix cap galeta al lloc.
          </p>
        </section>

        <section className={estils.seccioText}>
          <h2 className={estils.titolSeccio}>Fonts</h2>
          <p>
            Les dites venen de <a href="https://ca.wikiquote.org">Viquidites</a> i es publiquen amb la
            llicència CC BY-SA 4.0. Les fonts tipogràfiques es serveixen des del mateix lloc.
          </p>
        </section>
      </div>
    </Pagina>
  );
}
