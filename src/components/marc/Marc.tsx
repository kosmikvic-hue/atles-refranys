import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { EnllacMenu } from "./EnllacMenu";
import estils from "./marc.module.css";

export function SaltaAlContingut() {
  return (
    <a className={estils.salta} href="#contingut">
      Salta al contingut
    </a>
  );
}

export function Capcalera() {
  return (
    <header className={estils.capcalera}>
      <div className={estils.capcaleraInterior}>
        <Link className={estils.marca} href="/">
          <Image
            className={estils.simbolMarca}
            src="/marca/simbol-or.svg"
            alt=""
            width={38}
            height={38}
            unoptimized
            preload
          />
          <span className={estils.marcaText}>
            <span className={estils.marcaTitol}>Atles de refranys</span>
            <span className={estils.marcaSub}>dels Països Catalans</span>
          </span>
        </Link>
        <nav aria-label="Principal">
          <ul className={estils.menu}>
            <li>
              <EnllacMenu href="/">Inici</EnllacMenu>
            </li>
            <li>
              <EnllacMenu href="/mapa">Mapa</EnllacMenu>
            </li>
            <li>
              <EnllacMenu href="/cerca">Cerca</EnllacMenu>
            </li>
            <li>
              <EnllacMenu href="/aporta">Aporta un refrany</EnllacMenu>
            </li>
            <li>
              <EnllacMenu href="/donacions">Donacions</EnllacMenu>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

export function Peu() {
  return (
    <footer className={estils.peu}>
      <div className={estils.peuInterior}>
        <nav aria-label="Enllaços del peu">
          <ul className={estils.enllacosPeu}>
            <li>
              <Link href="/aporta">Aporta un refrany</Link>
            </li>
            <li>
              <Link href="/donacions">Donacions</Link>
            </li>
            <li>
              <Link href="/privacitat">Privacitat i galetes</Link>
            </li>
          </ul>
        </nav>
        <p>
          <strong>Font de les dites:</strong> <a href="https://ca.wikiquote.org">Viquidites</a> i aportacions
          anònimes de la comunitat revisades per l’Atles. Les dites i les explicacions es publiquen amb la
          llicència{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ca">
            Creative Commons Reconeixement-CompartirIgual 4.0 (CC BY-SA 4.0)
          </a>
          .
        </p>
        <p>
          Mapa: © <a href="https://www.openstreetmap.org/copyright/ca">col·laboradors d’OpenStreetMap</a>,{" "}
          <a href="https://openfreemap.org">OpenFreeMap</a>. Poblacions: ICGC, ICV, INE i ISTAT (CC BY 4.0) i
          Wikidata (CC0).
        </p>
        <p>
          Un projecte de l’Associació KOSMIK. Codi amb llicència{" "}
          <a href="https://github.com/kosmikvic-hue/atles-refranys">AGPL-3.0</a>.
        </p>
      </div>
    </footer>
  );
}

export function Pagina({ children }: { children: ReactNode }) {
  return (
    <main id="contingut" className={estils.pagina} tabIndex={-1}>
      {children}
    </main>
  );
}
