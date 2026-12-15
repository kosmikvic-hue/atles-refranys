"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { ReactNode } from "react";
import type { AccioAntibots, CampFormulari, ResultatEnviament } from "@/domini/participacio";
import { RESPONSABLE } from "@/domini/privacitat";
import { VerificacioAntirobots } from "./VerificacioAntirobots";
import estils from "./participacio.module.css";

export type AccioParticipacio = (
  previ: ResultatEnviament | null,
  dades: FormData,
) => Promise<ResultatEnviament>;

type Estat = (ResultatEnviament & { intent: number }) | null;

export type ErrorDe = (camp: CampFormulari) => string | null;

export const LLICENCIA = "https://creativecommons.org/licenses/by-sa/4.0/deed.ca";

/**
 * La base comuna de tots els formularis de participació: obre i tanca, edat de 14 anys, cessió,
 * avís de protecció de dades, Turnstile després d'un clic i l'estat de l'enviament. Cada formulari hi
 * posa només els seus camps.
 */
export function FormulariParticipacio({
  prefix,
  titol,
  obertInicial = false,
  accio,
  clauLloc,
  accioAntibots,
  ocults,
  cessio,
  finalitat,
  gracies,
  camps,
}: {
  prefix: string;
  titol: string;
  obertInicial?: boolean;
  accio: AccioParticipacio;
  clauLloc: string;
  accioAntibots: AccioAntibots;
  ocults: Readonly<Record<string, string>>;
  cessio: ReactNode;
  finalitat: ReactNode;
  gracies: string;
  camps: (errorDe: ErrorDe) => ReactNode;
}) {
  const [obert, setObert] = useState(obertInicial);
  const [edat, setEdat] = useState(false);
  const [llicencia, setLlicencia] = useState(false);
  const [resultat, envia, enviant] = useActionState<Estat, FormData>(
    async (previ, dades) => ({ ...(await accio(previ, dades)), intent: (previ?.intent ?? 0) + 1 }),
    null,
  );
  const idFormulari = `formulari-${prefix}`;

  if (resultat?.estat === "rebut") {
    return (
      <p
        className={estils.gracies}
        role="status"
        tabIndex={-1}
        ref={(node) => node?.focus()}
        data-estat="gracies"
      >
        {gracies}
      </p>
    );
  }

  const error = resultat?.estat === "error" ? resultat : null;
  const errorDe: ErrorDe = (camp) => (error?.camp === camp ? error.missatge : null);
  return (
    <div className={estils.aporta}>
      <button
        type="button"
        className={estils.botoObre}
        aria-expanded={obert}
        aria-controls={idFormulari}
        onClick={() => {
          setObert(!obert);
        }}
      >
        {titol}
      </button>
      <form id={idFormulari} className={estils.formulari} action={envia} hidden={!obert} aria-label={titol}>
        {obert ? (
          <>
            {Object.entries(ocults).map(([nom, valor]) => (
              <input key={nom} type="hidden" name={nom} value={valor} />
            ))}
            {camps(errorDe)}
            <div className={estils.casella}>
              <input
                id={`${prefix}-edat`}
                type="checkbox"
                name="edat"
                value="si"
                required
                checked={edat}
                onChange={(e) => {
                  setEdat(e.target.checked);
                }}
                aria-describedby={errorDe("edat") ? `${prefix}-error-edat` : undefined}
                aria-invalid={errorDe("edat") ? true : undefined}
              />
              <label htmlFor={`${prefix}-edat`}>Tinc 14 anys o més.</label>
            </div>
            {errorDe("edat") ? (
              <p id={`${prefix}-error-edat`} className={estils.error}>
                {errorDe("edat")}
              </p>
            ) : null}
            <div className={estils.casella}>
              <input
                id={`${prefix}-llicencia`}
                type="checkbox"
                name="llicencia"
                value="si"
                required
                checked={llicencia}
                onChange={(e) => {
                  setLlicencia(e.target.checked);
                }}
                aria-describedby={errorDe("llicencia") ? `${prefix}-error-llicencia` : undefined}
                aria-invalid={errorDe("llicencia") ? true : undefined}
              />
              <label htmlFor={`${prefix}-llicencia`}>{cessio}</label>
            </div>
            {errorDe("llicencia") ? (
              <p id={`${prefix}-error-llicencia`} className={estils.error}>
                {errorDe("llicencia")}
              </p>
            ) : null}
            <p className={estils.avis}>
              <strong>Protecció de dades.</strong> Responsable: {RESPONSABLE.nom}. Finalitat: {finalitat}; i
              evitar abusos amb un límit d’enviaments (un codi tècnic derivat de la IP, que s’esborra en 2
              dies) i la verificació antirobots Cloudflare Turnstile. No et demanem el nom ni el correu i no
              desem la teva IP. Pots exercir els teus drets a {RESPONSABLE.correu}.{" "}
              <Link href="/privacitat">Més informació a la política de privacitat</Link>.
            </p>
            <VerificacioAntirobots key={resultat?.intent ?? 0} clauLloc={clauLloc} accio={accioAntibots} />
            <div aria-live="polite" className={estils.estat}>
              {enviant ? <p>Enviant…</p> : null}
              {error && !error.camp ? (
                <p className={estils.error} role="alert">
                  {error.missatge}
                </p>
              ) : null}
            </div>
            <button type="submit" className={estils.botoEnvia} disabled={enviant}>
              Envia
            </button>
          </>
        ) : null}
      </form>
    </div>
  );
}
