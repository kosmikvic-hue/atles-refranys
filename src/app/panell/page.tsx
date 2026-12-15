import { redirect } from "next/navigation";
import { AvisDecisio, BarraPanell, LlistaPendents } from "@/components/panell/Panell";
import { TIPUS_MODERACIO, pendents } from "@/servidor/panell/moderacio";
import type { TipusModeracio } from "@/servidor/panell/moderacio";
import { moderadorActual } from "@/servidor/panell/sessio";
import { decideixAccio, surtAccio } from "./accions";

export const dynamic = "force-dynamic";

const AVISOS: Readonly<Record<string, { text: string; error: boolean }>> = {
  acceptada: { text: "Acceptat: ja és públic a la fitxa.", error: false },
  rebutjada: { text: "Rebutjat: no es publicarà.", error: false },
  "ja-decidida": { text: "Aquesta proposta ja s’havia decidit.", error: true },
  "ja-te-significat": {
    text: "Aquest refrany ja té un significat publicat: la proposta continua pendent.",
    error: true,
  },
  "ja-existeix": {
    text: "Aquest text ja és a l’Atles: la proposta continua pendent; rebutja-la si és repetida.",
    error: true,
  },
  "no-trobada": { text: "No hem trobat la proposta.", error: true },
  error: { text: "No s’ha pogut desar la decisió. Torna-hi.", error: true },
};

const SECCIONS: Readonly<Record<TipusModeracio, string>> = {
  explicacio: "Significats pendents",
  jo_tambe: "«Jo també ho dic» pendents",
  aportacio: "Variants i refranys nous pendents",
};

const DATA = new Intl.DateTimeFormat("ca-ES", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Panell({ searchParams }: Props) {
  const sessio = await moderadorActual();
  if (!sessio) redirect("/panell/entra");
  const resultat = (await searchParams)["resultat"];
  const avis = typeof resultat === "string" && Object.hasOwn(AVISOS, resultat) ? AVISOS[resultat] : undefined;
  const cues = await Promise.all(TIPUS_MODERACIO.map((tipus) => pendents(sessio.acces, tipus)));
  return (
    <div>
      <BarraPanell correu={sessio.moderador.correu} surt={surtAccio} />
      <h1>Propostes pendents</h1>
      {avis ? <AvisDecisio text={avis.text} error={avis.error} /> : null}
      {TIPUS_MODERACIO.map((tipus, i) => {
        const cua = cues[i] ?? [];
        return (
          <section key={tipus} aria-labelledby={`cua-${tipus}`} data-cua={tipus}>
            <h2 id={`cua-${tipus}`}>
              {SECCIONS[tipus]}
              {"\u00a0"}({cua.length})
            </h2>
            <LlistaPendents
              decideix={decideixAccio}
              pendents={cua.map((p) => ({ ...p, rebut: DATA.format(new Date(p.creatEl)) }))}
            />
          </section>
        );
      })}
    </div>
  );
}
