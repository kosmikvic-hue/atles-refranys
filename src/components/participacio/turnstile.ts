"use client";

const URL_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export interface OpcionsWidget {
  sitekey: string;
  action: string;
  language: string;
  theme: "light";
  size: "flexible";
  "response-field-name": string;
  callback?: (testimoni: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
}

export interface ApiTurnstile {
  render(contenidor: HTMLElement, opcions: OpcionsWidget): string | undefined;
  remove(id: string): void;
}

declare global {
  interface Window {
    turnstile?: ApiTurnstile;
  }
}

let carrega: Promise<ApiTurnstile> | undefined;

/** Un sol <script> per pàgina; la CSP ('strict-dynamic') l'admet perquè el crea un script de confiança. */
export function carregaTurnstile(): Promise<ApiTurnstile> {
  carrega ??= new Promise<ApiTurnstile>((resol, rebutja) => {
    if (window.turnstile) {
      resol(window.turnstile);
      return;
    }
    const script = document.createElement("script");
    script.src = URL_SCRIPT;
    script.async = true;
    script.onload = () => {
      if (window.turnstile) resol(window.turnstile);
      else rebutja(new Error("Turnstile no s'ha inicialitzat."));
    };
    script.onerror = () => {
      carrega = undefined;
      rebutja(new Error("No s'ha pogut carregar Turnstile."));
    };
    document.head.append(script);
  });
  return carrega;
}
