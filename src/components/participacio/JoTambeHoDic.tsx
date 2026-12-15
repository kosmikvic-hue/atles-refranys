"use client";

import { MISSATGES_JO_TAMBE } from "@/domini/participacio";
import { FormulariParticipacio, LLICENCIA } from "./FormulariParticipacio";
import type { AccioParticipacio } from "./FormulariParticipacio";
import { TriaPoble } from "./TriaPoble";

export function JoTambeHoDic({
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
      prefix="jo-tambe"
      titol="Jo també ho dic"
      demanaEdat={false}
      accio={accio}
      clauLloc={clauLloc}
      accioAntibots="jo_tambe"
      ocults={{ dita: ditaId }}
      gracies={MISSATGES_JO_TAMBE.rebut}
      finalitat="revisar la resposta i, si s’accepta, comptar-la i marcar el poble al mapa d’aquest refrany, sense cap dada que t’identifiqui"
      cessio={
        <>
          Accepto que aquesta dada (aquest refrany es diu a aquest poble) es publiqui a l’Atles amb la
          llicència <a href={LLICENCIA}>CC BY-SA 4.0</a>.
        </>
      }
      camps={(errorDe) => (
        <TriaPoble prefix="jo-tambe" etiqueta="On el dius?" obligatori error={errorDe("poble")} />
      )}
    />
  );
}
