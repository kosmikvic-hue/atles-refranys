"use client";

import Link from "next/link";
import { useState } from "react";
import type { AccioAntibots } from "@/domini/participacio";
import { WidgetTurnstile } from "./WidgetTurnstile";
import estils from "./participacio.module.css";

const PER_A_QUE: Readonly<Record<AccioAntibots, string>> = {
  significat: "Per enviar-lo",
  jo_tambe: "Per enviar-ho",
  variant: "Per enviar-la",
  refrany_nou: "Per enviar-lo",
  panell: "Per demanar l’enllaç",
};

/** Cap petició a Cloudflare fins que la persona demana la verificació (lliurament de l'Advocat, 3.3). */
export function VerificacioAntirobots({ clauLloc, accio }: { clauLloc: string; accio: AccioAntibots }) {
  const [carregada, setCarregada] = useState(false);
  if (carregada) return <WidgetTurnstile clauLloc={clauLloc} accio={accio} />;
  return (
    <div className={estils.portaAntibots}>
      <p className={estils.ajuda}>
        {PER_A_QUE[accio]} cal la verificació antirobots de Cloudflare (EUA), que rep la teva adreça IP i
        dades tècniques del navegador i pot desar una entrada tècnica («cf.turnstile.u») a l’emmagatzematge
        local de challenges.cloudflare.com. Només serveix per comprovar que no ets un robot. No es carrega
        fins que premis «Carrega la verificació»; en prémer-lo, acceptes que es carregui i que Cloudflare desi
        aquesta entrada. <Link href="/privacitat">Més informació</Link>
      </p>
      <button
        type="button"
        className={estils.botoSecundari}
        onClick={() => {
          setCarregada(true);
        }}
      >
        Carrega la verificació
      </button>
    </div>
  );
}
