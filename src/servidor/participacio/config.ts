import "server-only";
import { estatParticipacio, HOSTS_PROPIS } from "@/domini/participacio";
import type { EstatParticipacio } from "@/domini/participacio";
import { VerificadorTurnstile } from "../antibots/turnstile";
import { projecteDeLaConnexio } from "./bd";

export function estatActual(): EstatParticipacio {
  return estatParticipacio({
    activa: process.env["PARTICIPACIO_ACTIVA"],
    entorn: process.env["ATLES_ENTORN"],
    supabaseUrl: process.env["SUPABASE_URL"],
    connexio: projecteDeLaConnexio(),
  });
}

/** La clau de lloc és pública; es llegeix al servidor perquè cada entorn tingui la seva sense recompilar. */
export function clauDeLlocTurnstile(): string | null {
  const clau = process.env["TURNSTILE_SITE_KEY"] ?? "";
  return estatActual().oberta && clau !== "" ? clau : null;
}

export function verificadorTurnstile(
  estat: Extract<EstatParticipacio, { oberta: true }>,
): VerificadorTurnstile {
  return new VerificadorTurnstile({
    secret: process.env["TURNSTILE_SECRET_KEY"] ?? "",
    entorn: estat.entorn,
    hosts: HOSTS_PROPIS,
  });
}
