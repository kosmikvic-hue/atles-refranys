import type { Metadata } from "next";
import { EnllacBoto } from "@/components/comuns/Comuns";
import { Pagina } from "@/components/marc/Marc";
import { VARIABLE_ENLLAC_PAYPAL } from "@/domini/donacions";
import { metadadesPagina } from "@/domini/seo";
import { enllacPaypal } from "@/servidor/donacions";
import estils from "../pagines.module.css";

export const metadata: Metadata = metadadesPagina(
  "/donacions",
  "Donacions",
  "Ajuda amb una donació l'Associació KOSMIK a mantenir i fer créixer l'Atles de refranys dels Països Catalans.",
);

export default function Donacions() {
  const paypal = enllacPaypal();
  return (
    <Pagina>
      <div className={estils.estret}>
        <h1 className={estils.titol}>Donacions</h1>
        <p className={estils.subtitol}>
          L'Atles de refranys dels Països Catalans és un projecte de l'Associació KOSMIK. Si t'agrada el que
          veus i vols que arribi més lluny, pots ajudar-nos amb una donació.
        </p>

        <section className={estils.seccioText} aria-labelledby="titol-paypal">
          <h2 id="titol-paypal" className={estils.titolSeccio}>
            PayPal
          </h2>
          {paypal === null ? (
            <p className={estils.esborrany} role="note" data-paypal-pendent="">
              <strong>Marcador:</strong> l'enllaç de PayPal encara no està configurat (variable{" "}
              <code>{VARIABLE_ENLLAC_PAYPAL}</code>).
            </p>
          ) : (
            <>
              <p>
                En clicar el botó s'obrirà PayPal en una pestanya nova. PayPal tracta les teves dades segons
                la seva pròpia política de privacitat; l'Atles no rep ni desa cap dada de pagament.
              </p>
              <p>
                <EnllacBoto href={paypal} extern data-enllac-paypal="">
                  Dona amb PayPal
                </EnllacBoto>
              </p>
            </>
          )}
        </section>

        <section className={estils.seccioText} aria-labelledby="titol-cripto">
          <h2 id="titol-cripto" className={estils.titolSeccio}>
            Bitcoin i Lightning
          </h2>
          <p>Properament.</p>
        </section>
      </div>
    </Pagina>
  );
}
