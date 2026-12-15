import { DIALEGS } from "./dialegs";
import { ObreDialeg } from "./ObreDialeg";
import estils from "./participacio.module.css";

export function AccionsFitxa() {
  return (
    <div className={estils.participa} data-bloc="participa">
      <div className={estils.accions} role="group" aria-label="Participa en aquest refrany">
        <ObreDialeg idDialeg={DIALEGS.joTambe} aspecte="primari">
          Jo també ho dic
        </ObreDialeg>
        <ObreDialeg idDialeg={DIALEGS.variant} aspecte="secundari">
          Proposa una variant
        </ObreDialeg>
      </div>
      <p className={estils.ajudaAccions}>Digues a quin poble el dius, o proposa la manera com el dius tu.</p>
    </div>
  );
}
