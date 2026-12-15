"use client";

import { useState } from "react";
import { MIDA_DITA, MISSATGES_VARIANT } from "@/domini/participacio";
import { FormulariParticipacio, LLICENCIA } from "./FormulariParticipacio";
import type { AccioParticipacio } from "./FormulariParticipacio";
import { TriaPoble } from "./TriaPoble";
import estils from "./participacio.module.css";

export function ProposaVariant({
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
      prefix="variant"
      titol="Proposa una variant"
      accio={accio}
      clauLloc={clauLloc}
      accioAntibots="variant"
      ocults={{ dita: ditaId }}
      gracies={MISSATGES_VARIANT.rebut}
      finalitat="revisar la variant i, si s’accepta, publicar-la de manera anònima, amb el poble si l’indiques"
      cessio={
        <>
          És una forma que conec i la cedeixo amb la llicència <a href={LLICENCIA}>CC BY-SA 4.0</a>: qualsevol
          persona la podrà fer servir, també amb finalitats comercials, citant l’Atles i compartint amb la
          mateixa llicència. No es podrà revocar un cop publicada.
        </>
      }
      camps={(errorDe) => (
        <>
          <label className={estils.etiqueta} htmlFor="variant-text">
            Com ho dius tu?
          </label>
          <input
            id="variant-text"
            name="variant"
            type="text"
            className={estils.text}
            required
            minLength={MIDA_DITA.minim}
            maxLength={MIDA_DITA.maxim}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
            }}
            aria-describedby={errorDe("text") ? "variant-ajuda variant-error" : "variant-ajuda"}
            aria-invalid={errorDe("text") ? true : undefined}
          />
          <p id="variant-ajuda" className={estils.ajuda}>
            Escriu-la tal com la dius, en una sola línia. No hi posis dades personals.
          </p>
          {errorDe("text") ? (
            <p id="variant-error" className={estils.error}>
              {errorDe("text")}
            </p>
          ) : null}
          <TriaPoble
            prefix="variant"
            etiqueta="On es diu així? (opcional)"
            obligatori={false}
            error={errorDe("poble")}
          />
        </>
      )}
    />
  );
}
