"use client";

import { useCallback, useState } from "react";
import { carregaTurnstile } from "./turnstile";
import estils from "./participacio.module.css";

export const CAMP_TOKEN = "cf-turnstile-response";

export function WidgetTurnstile({ clauLloc, accio }: { clauLloc: string; accio: string }) {
  const [error, setError] = useState(false);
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
      {error ? (
        <p className={estils.error} role="alert">
          No s’ha pogut carregar la verificació antirobots. Recarrega la pàgina i torna-hi.
        </p>
      ) : null}
    </div>
  );
}
