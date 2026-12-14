"use client";

import { useActionState, useState } from "react";
import { MIDA_SIGNIFICAT, MISSATGES_ENVIAMENT } from "@/domini/participacio";
import type { ResultatEnviament } from "@/domini/participacio";
import { WidgetTurnstile } from "./WidgetTurnstile";
import estils from "./participacio.module.css";

export type AccioSignificat = (
  previ: ResultatEnviament | null,
  dades: FormData,
) => Promise<ResultatEnviament>;

type Estat = (ResultatEnviament & { intent: number }) | null;

const ID_FORMULARI = "formulari-significat";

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
          Amb una o dues frases n’hi ha prou. No hi posis dades personals (correus, telèfons ni enllaços).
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
          <label htmlFor="significat-edat">Tinc 14 anys o més</label>
        </div>
        {error?.camp === "edat" ? (
          <p id="significat-error-edat" className={estils.error}>
            {error.missatge}
          </p>
        ) : null}
        <p className={estils.ajuda}>
          El significat es revisa abans de publicar-se i, si s’accepta, es publica amb la llicència CC BY-SA
          4.0.
        </p>
        {obert ? (
          <WidgetTurnstile key={resultat?.intent ?? 0} clauLloc={clauLloc} accio="significat" />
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
