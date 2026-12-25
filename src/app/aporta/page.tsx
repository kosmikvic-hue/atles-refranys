import Link from "next/link";
import type { Metadata } from "next";
import { Molla } from "@/components/comuns/Comuns";
import { Pagina } from "@/components/marc/Marc";
import { AportaRefrany } from "@/components/participacio/AportaRefrany";
import { MISSATGES_REFRANY, textCercatPerAportar } from "@/domini/participacio";
import { metadadesPagina } from "@/domini/seo";
import { clauDeLlocTurnstile } from "@/servidor/participacio/config";
import estils from "../pagines.module.css";
import { aportaRefrany } from "./accions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = metadadesPagina(
  "/aporta",
  "Aporta un refrany nou",
  "Afegeix a l’Atles un refrany o una dita en català que dius i que encara no hi és, i indica on es diu.",
);

export default async function Aporta({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const textInicial = textCercatPerAportar((await searchParams)["text"]);
  const clauLloc = clauDeLlocTurnstile();
  return (
    <Pagina>
      <div className={estils.estret}>
        <Molla passos={[{ href: "/", text: "Inici" }, { text: "Aporta un refrany" }]} />
        <h1 className={estils.titol}>Aporta un refrany nou</h1>
        <p>
          Abans d’enviar-lo, mira si ja hi és amb el <Link href="/cerca">cercador</Link>: si hi és, des de la
          seva fitxa pots dir «Jo també ho dic» o proposar-ne una variant.
        </p>
        {clauLloc ? (
          <AportaRefrany accio={aportaRefrany} clauLloc={clauLloc} textInicial={textInicial} />
        ) : (
          <p role="status">{MISSATGES_REFRANY.tancat}</p>
        )}
      </div>
    </Pagina>
  );
}
