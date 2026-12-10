import Link from "next/link";
import type { TargetaXifra } from "@/domini/xifres";
import estils from "./xifres.module.css";

const SENSE_XIFRA = "—";

function Contingut({ targeta }: { targeta: TargetaXifra }) {
  return (
    <>
      <strong className={estils.xifra}>
        {targeta.valor ?? (
          <>
            <span aria-hidden="true">{SENSE_XIFRA}</span>
            <span className="sr-only">No disponible</span>
          </>
        )}
      </strong>
      <span className={estils.etiqueta}>{targeta.etiqueta}</span>
    </>
  );
}

export function TargetesXifres({ targetes }: { targetes: readonly TargetaXifra[] }) {
  return (
    <section aria-labelledby="titol-xifres">
      <h2 id="titol-xifres" className="sr-only">
        L'Atles en xifres
      </h2>
      <ul className={estils.graella}>
        {targetes.map((t) => (
          <li key={t.id}>
            {t.href ? (
              <Link className={`${estils.targeta} ${estils.enllac}`} href={t.href}>
                <Contingut targeta={t} />
              </Link>
            ) : (
              <div className={estils.targeta}>
                <Contingut targeta={t} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
