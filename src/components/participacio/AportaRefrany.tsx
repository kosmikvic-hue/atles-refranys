"use client";

import { MISSATGES_REFRANY } from "@/domini/participacio";
import { CampDita } from "./CampDita";
import { FormulariParticipacio, LLICENCIA } from "./FormulariParticipacio";
import type { AccioParticipacio } from "./FormulariParticipacio";
import { TriaPoble } from "./TriaPoble";

export function AportaRefrany({ accio, clauLloc }: { accio: AccioParticipacio; clauLloc: string }) {
  return (
    <FormulariParticipacio
      prefix="refrany"
      titol="Aporta un refrany nou"
      obertInicial
      accio={accio}
      clauLloc={clauLloc}
      accioAntibots="refrany_nou"
      ocults={{}}
      gracies={MISSATGES_REFRANY.rebut}
      finalitat="revisar el refrany i, si s’accepta, publicar-lo de manera anònima, amb el poble si l’indiques"
      cessio={
        <>
          És un refrany que conec i el cedeixo amb la llicència <a href={LLICENCIA}>CC BY-SA 4.0</a>:
          qualsevol persona el podrà fer servir, també amb finalitats comercials, citant l’Atles i compartint
          amb la mateixa llicència. No es podrà revocar un cop publicat.
        </>
      }
      camps={(errorDe) => (
        <>
          <CampDita
            prefix="refrany"
            nom="refrany"
            etiqueta="Quin refrany vols afegir?"
            error={errorDe("text")}
          />
          <TriaPoble
            prefix="refrany"
            etiqueta="On es diu? (opcional)"
            obligatori={false}
            error={errorDe("poble")}
          />
        </>
      )}
    />
  );
}
