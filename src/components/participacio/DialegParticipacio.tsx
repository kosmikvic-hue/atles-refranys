import type { ReactNode } from "react";
import estils from "./participacio.module.css";

/** Diàleg modal natiu: focus al formulari en obrir-lo, Esc o «Tanca» per tancar-lo i focus de tornada al botó. */
export function DialegParticipacio({
  id,
  titol,
  children,
}: {
  id: string;
  titol: string;
  children: ReactNode;
}) {
  return (
    <dialog id={id} className={estils.dialeg} aria-labelledby={`${id}-titol`}>
      <div className={estils.dialegCap}>
        <h2 id={`${id}-titol`} className={estils.dialegTitol}>
          {titol}
        </h2>
        <form method="dialog">
          <button className={estils.botoSecundari} aria-label={`Tanca el formulari «${titol}»`}>
            Tanca
          </button>
        </form>
      </div>
      {children}
    </dialog>
  );
}
