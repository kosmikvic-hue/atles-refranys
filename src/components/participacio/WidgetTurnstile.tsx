"use client";

import { useCallback, useState } from "react";
import { carregaTurnstile } from "./turnstile";
import estils from "./participacio.module.css";

export const CAMP_TOKEN = "cf-turnstile-response";

export function WidgetTurnstile({ clauLloc, accio }: { clauLloc: string; accio: string }) {
  const [error, setError] = useState(false);
  const [verificat, setVerificat] = useState(false);
  const munta = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      let viu = true;
      let id: string | undefined;
      carregaTurnstile()
        .then((api) => {
          if (viu)
            id = api.render(node, {
              sitekey: clauLloc,
              action: accio,
              language: "ca",
              theme: "light",
              size: "flexible",
              "response-field-name": CAMP_TOKEN,
              callback: () => {
                if (viu) setVerificat(true);
              },
              "expired-callback": () => {
                if (viu) setVerificat(false);
              },
              "error-callback": () => {
                if (viu) setVerificat(false);
              },
            });
        })
        .catch(() => {
          if (viu) setError(true);
        });
      return () => {
        viu = false;
        if (id) window.turnstile?.remove(id);
      };
    },
    [clauLloc, accio],
  );
  return (
    <div className={estils.antibots} role="group" aria-label="Verificació antirobots (Cloudflare Turnstile)">
      <div ref={munta} data-turnstile="" />
      {verificat ? (
        <p className={estils.verificat} role="status" data-verificat="">
          <span aria-hidden="true">✓</span> Verificat: ja pots prémer «Envia».
        </p>
      ) : null}
      {error ? (
        <p className={estils.error} role="alert">
          No s’ha pogut carregar la verificació antirobots. Recarrega la pàgina i torna-hi.
        </p>
      ) : null}
    </div>
  );
}
