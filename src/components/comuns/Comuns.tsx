import Link from "next/link";
import type { ReactNode } from "react";
import estils from "./comuns.module.css";

export interface Engrunes {
  href?: string;
  text: string;
}

export function Molla({ passos }: { passos: readonly Engrunes[] }) {
  return (
    <nav aria-label="Ruta" className={estils.molla}>
      <ol>
        {passos.map((p) => (
          <li key={p.text}>
            {p.href ? <Link href={p.href}>{p.text}</Link> : <span aria-current="page">{p.text}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Xips({ elements }: { elements: readonly { href: string; text: string }[] }) {
  return (
    <ul className={estils.xips}>
      {elements.map((e) => (
        <li key={e.href}>
          <Link className={estils.xip} href={e.href}>
            {e.text}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Pestanyes({
  etiqueta,
  pestanyes,
}: {
  etiqueta: string;
  pestanyes: readonly { href: string; text: string; activa: boolean }[];
}) {
  return (
    <nav aria-label={etiqueta}>
      <ul className={estils.pestanyes}>
        {pestanyes.map((p) => (
          <li key={p.href}>
            <Link
              className={estils.pestanya}
              href={p.href}
              aria-current={p.activa ? "page" : undefined}
              scroll={false}
            >
              {p.text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function TitolRotul({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className={estils.titolRotul}>
      {children}
    </h2>
  );
}

export function EnllacBoto({
  href,
  children,
  secundari = false,
  extern = false,
  ...atributs
}: {
  href: string;
  children: ReactNode;
  secundari?: boolean;
  extern?: boolean;
} & Record<`data-${string}`, string | undefined>) {
  const classe = secundari ? `${estils.boto} ${estils.botoSecundari}` : estils.boto;
  return extern ? (
    <a className={classe} href={href} target="_blank" rel="noopener noreferrer" {...atributs}>
      {children}
    </a>
  ) : (
    <Link className={classe} href={href} {...atributs}>
      {children}
    </Link>
  );
}
