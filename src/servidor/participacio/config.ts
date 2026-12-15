import "server-only";
import { hostsAcceptatsTurnstile, tornadaDelPanell } from "@/domini/panell";
import { estatParticipacio } from "@/domini/participacio";
import type { Entorn, EstatParticipacio } from "@/domini/participacio";
import { VerificadorTurnstile } from "../antibots/turnstile";
import { projecteDeLaConnexio } from "./bd";

export function estatActual(): EstatParticipacio {
  return estatAmbInterruptor(process.env["PARTICIPACIO_ACTIVA"]);
}

/** El panell no depèn de l'interruptor de participació, però sí de la mateixa configuració coherent. */
export function estatPanell(): EstatParticipacio {
  return estatAmbInterruptor("si");
}

/** L'enllaç d'accés torna a l'URL de PANELL_URL_PUBLICA (validada a domini/panell.ts) o a la de l'entorn. */
export function tornadaActualDelPanell(entorn: Entorn, host: string | null): string | null {
  return tornadaDelPanell(entorn, host, process.env["PANELL_URL_PUBLICA"]);
}

function estatAmbInterruptor(activa: string | undefined): EstatParticipacio {
  return estatParticipacio({
    activa,
    entorn: process.env["ATLES_ENTORN"],
    supabaseUrl: process.env["SUPABASE_URL"],
    connexio: projecteDeLaConnexio(),
  });
}

/** La clau de lloc és pública; es llegeix al servidor perquè cada entorn tingui la seva sense recompilar. */
export function clauDeLlocTurnstile(estat: EstatParticipacio = estatActual()): string | null {
  const clau = process.env["TURNSTILE_SITE_KEY"] ?? "";
  return estat.oberta && clau !== "" ? clau : null;
}

export function verificadorTurnstile(
  estat: Extract<EstatParticipacio, { oberta: true }>,
): VerificadorTurnstile {
  return new VerificadorTurnstile({
    secret: process.env["TURNSTILE_SECRET_KEY"] ?? "",
    entorn: estat.entorn,
    hosts: hostsAcceptatsTurnstile(estat.entorn, process.env["PANELL_URL_PUBLICA"]),
  });
}
