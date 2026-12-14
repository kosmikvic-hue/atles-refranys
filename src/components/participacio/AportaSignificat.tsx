"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { MIDA_SIGNIFICAT, MISSATGES_ENVIAMENT } from "@/domini/participacio";
import type { CampFormulari, ResultatEnviament } from "@/domini/participacio";
import { RESPONSABLE } from "@/domini/privacitat";
import { VerificacioAntirobots } from "./VerificacioAntirobots";
import estils from "./participacio.module.css";

export type AccioSignificat = (
  previ: ResultatEnviament | null,
  dades: FormData,
) => Promise<ResultatEnviament>;

type Estat = (ResultatEnviament & { intent: number }) | null;

const ID_FORMULARI = "formulari-significat";
const LLICENCIA = "https://creativecommons.org/licenses/by-sa/4.0/deed.ca";

export function AportaSignificat({
  ditaId,
  accio,
  clauLloc,
}: {
  ditaId: string;
  accio: AccioSignificat;
  clauLloc: string;
}) {
  const [obert, setObert] = useState(false);
  const [text, setText] = useState("");
  const [edat, setEdat] = useState(false);
  const [llicencia, setLlicencia] = useState(false);
  const [resultat, envia, enviant] = useActionState<Estat, FormData>(
    async (previ, dades) => ({ ...(await accio(previ, dades)), intent: (previ?.intent ?? 0) + 1 }),
    null,
  );

  if (resultat?.estat === "rebut") {
    return (
      <p
        className={estils.gracies}
        role="status"
        tabIndex={-1}
        ref={(node) => node?.focus()}
        data-estat="gracies"
      >
        {MISSATGES_ENVIAMENT.rebut}
      </p>
    );
  }

  const error = resultat?.estat === "error" ? resultat : null;
  const errorDe = (camp: CampFormulari) => (error?.camp === camp ? error.missatge : null);
  return (
    <div className={estils.aporta}>
      <button
        type="button"
        className={estils.botoObre}
        aria-expanded={obert}
        aria-controls={ID_FORMULARI}
        onClick={() => {
          setObert(!obert);
        }}
      >
        Aporta el significat
      </button>
      <form
        id={ID_FORMULARI}
        className={estils.formulari}
        action={envia}
        hidden={!obert}
        aria-label="Aporta el significat"
      >
        <input type="hidden" name="dita" value={ditaId} />
        <label className={estils.etiqueta} htmlFor="significat">
          Què vol dir?
        </label>
        <textarea
          id="significat"
          name="significat"
          className={estils.text}
          rows={4}
          required
          minLength={MIDA_SIGNIFICAT.minim}
          maxLength={MIDA_SIGNIFICAT.maxim}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          aria-describedby={error?.camp === "text" ? "significat-ajuda significat-error" : "significat-ajuda"}
          aria-invalid={error?.camp === "text" ? true : undefined}
        />
        <p id="significat-ajuda" className={estils.ajuda}>
          Amb una o dues frases n’hi ha prou. No hi posis dades personals teves ni d’altres persones (correus,
          telèfons, enllaços ni noms).
        </p>
        {error?.camp === "text" ? (
          <p id="significat-error" className={estils.error}>
            {error.missatge}
          </p>
        ) : null}
        <div className={estils.casella}>
          <input
            id="significat-edat"
            type="checkbox"
            name="edat"
            value="si"
            required
            checked={edat}
            onChange={(e) => {
              setEdat(e.target.checked);
            }}
            aria-describedby={error?.camp === "edat" ? "significat-error-edat" : undefined}
            aria-invalid={error?.camp === "edat" ? true : undefined}
          />
          <label htmlFor="significat-edat">Tinc 14 anys o més.</label>
        </div>
        {errorDe("edat") ? (
          <p id="significat-error-edat" className={estils.error}>
            {errorDe("edat")}
          </p>
        ) : null}
        <div className={estils.casella}>
          <input
            id="significat-llicencia"
            type="checkbox"
            name="llicencia"
            value="si"
            required
            checked={llicencia}
            onChange={(e) => {
              setLlicencia(e.target.checked);
            }}
            aria-describedby={errorDe("llicencia") ? "significat-error-llicencia" : undefined}
            aria-invalid={errorDe("llicencia") ? true : undefined}
          />
          <label htmlFor="significat-llicencia">
            He escrit aquest significat jo i el cedeixo amb la llicència <a href={LLICENCIA}>CC BY-SA 4.0</a>:
            qualsevol persona el podrà fer servir, també amb finalitats comercials, citant l’Atles i
            compartint amb la mateixa llicència. No es podrà revocar un cop publicat.
          </label>
        </div>
        {errorDe("llicencia") ? (
          <p id="significat-error-llicencia" className={estils.error}>
            {errorDe("llicencia")}
          </p>
        ) : null}
        <p className={estils.avis}>
          <strong>Protecció de dades.</strong> Responsable: {RESPONSABLE.nom}. Finalitat: revisar el
          significat i, si s’accepta, publicar-lo de manera anònima; i evitar abusos amb un límit d’enviaments
          (un codi tècnic derivat de la IP, que s’esborra en 2 dies) i la verificació antirobots Cloudflare
          Turnstile. No et demanem el nom ni el correu i no desem la teva IP. Pots exercir els teus drets a{" "}
          {RESPONSABLE.correu}. <Link href="/privacitat">Més informació a la política de privacitat</Link>.
        </p>
        {obert ? (
          <VerificacioAntirobots key={resultat?.intent ?? 0} clauLloc={clauLloc} accio="significat" />
        ) : null}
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
      </form>
    </div>
  );
}
