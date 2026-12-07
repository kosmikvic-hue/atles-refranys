import Link from "next/link";
import estils from "./dites.module.css";

export interface ElementDeLlista {
  id: string;
  text: string;
  detall?: string;
}

export function LlistaDites({ dites, buit }: { dites: readonly ElementDeLlista[]; buit: string }) {
  if (dites.length === 0) return <p className={estils.buit}>{buit}</p>;
  return (
    <ul className={estils.llista}>
      {dites.map((d) => (
        <li key={d.id} className={estils.targeta}>
          <Link href={`/dita/${d.id}`} lang="ca">
            {d.text}
          </Link>
          {d.detall ? <p className={estils.detall}>{d.detall}</p> : null}
        </li>
      ))}
    </ul>
  );
}
