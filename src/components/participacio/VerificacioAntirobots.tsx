"use client";

import { useState } from "react";
import type { AccioAntibots } from "@/domini/participacio";
import { WidgetTurnstile } from "./WidgetTurnstile";
import estils from "./participacio.module.css";

/** Cap petició a Cloudflare fins que la persona demana la verificació (lliurament de l'Advocat, 3.3). */
export function VerificacioAntirobots({ clauLloc, accio }: { clauLloc: string; accio: AccioAntibots }) {
  const [carregada, setCarregada] = useState(false);
  if (carregada) return <WidgetTurnstile clauLloc={clauLloc} accio={accio} />;
  return (
    <div className={estils.portaAntibots}>
      <p className={estils.ajuda}>
        Per enviar-lo cal la verificació antirobots de Cloudflare (EUA), que rep la teva adreça IP i dades
        tècniques del navegador. No es carrega fins que la demanis.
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
