"use client";

import { MISSATGES_VARIANT } from "@/domini/participacio";
import { CampDita } from "./CampDita";
import { FormulariParticipacio, LLICENCIA } from "./FormulariParticipacio";
import type { AccioParticipacio } from "./FormulariParticipacio";
import estils from "./participacio.module.css";
import { TriaPoble } from "./TriaPoble";

export function ProposaVariant({
  ditaId,
  accio,
  clauLloc,
}: {
  ditaId: string;
  accio: AccioParticipacio;
  clauLloc: string;
}) {
  return (
    <FormulariParticipacio
      prefix="variant"
      titol="Proposa una variant"
      demanaEdat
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
          <p className={estils.ajuda}>La teva variant es desarà com un refrany nou, enllaçat a aquest.</p>
          <CampDita prefix="variant" nom="variant" etiqueta="Com ho dius tu?" error={errorDe("text")} />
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
