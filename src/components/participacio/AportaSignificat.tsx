"use client";

import { useState } from "react";
import { MIDA_SIGNIFICAT, MISSATGES_ENVIAMENT } from "@/domini/participacio";
import { FormulariParticipacio, LLICENCIA } from "./FormulariParticipacio";
import type { AccioParticipacio } from "./FormulariParticipacio";
import estils from "./participacio.module.css";

export function AportaSignificat({
  ditaId,
  accio,
  clauLloc,
}: {
  ditaId: string;
  accio: AccioParticipacio;
  clauLloc: string;
}) {
  const [text, setText] = useState("");
  return (
    <FormulariParticipacio
      prefix="significat"
      titol="Aporta el significat"
      demanaEdat
      accio={accio}
      clauLloc={clauLloc}
      accioAntibots="significat"
      ocults={{ dita: ditaId }}
      gracies={MISSATGES_ENVIAMENT.rebut}
      finalitat="revisar el significat i, si s’accepta, publicar-lo de manera anònima"
      cessio={
        <>
          He escrit aquest significat jo i el cedeixo amb la llicència <a href={LLICENCIA}>CC BY-SA 4.0</a>:
          qualsevol persona el podrà fer servir, també amb finalitats comercials, citant l’Atles i compartint
          amb la mateixa llicència. No es podrà revocar un cop publicat.
        </>
      }
      camps={(errorDe) => (
        <>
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
            aria-describedby={errorDe("text") ? "significat-ajuda significat-error" : "significat-ajuda"}
            aria-invalid={errorDe("text") ? true : undefined}
          />
          <p id="significat-ajuda" className={estils.ajuda}>
            Amb una o dues frases n’hi ha prou. No hi posis dades personals teves ni d’altres persones
            (correus, telèfons, enllaços ni noms).
          </p>
          {errorDe("text") ? (
            <p id="significat-error" className={estils.error}>
              {errorDe("text")}
            </p>
          ) : null}
        </>
      )}
    />
  );
}
