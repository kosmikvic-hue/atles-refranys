import { redirect } from "next/navigation";
import { AvisDecisio, BarraPanell, LlistaPendents } from "@/components/panell/Panell";
import { explicacionsPendents } from "@/servidor/panell/moderacio";
import { moderadorActual } from "@/servidor/panell/sessio";
import { decideixAccio, surtAccio } from "./accions";

export const dynamic = "force-dynamic";

const AVISOS: Readonly<Record<string, { text: string; error: boolean }>> = {
  acceptada: { text: "Acceptat: el significat ja és públic a la fitxa.", error: false },
  rebutjada: { text: "Rebutjat: no es publicarà.", error: false },
  "ja-decidida": { text: "Aquesta proposta ja s’havia decidit.", error: true },
  "ja-te-significat": {
    text: "Aquest refrany ja té un significat publicat: la proposta continua pendent.",
    error: true,
  },
  "no-trobada": { text: "No hem trobat la proposta.", error: true },
  error: { text: "No s’ha pogut desar la decisió. Torna-hi.", error: true },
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
  const pendents = await explicacionsPendents(sessio.acces);
  return (
    <div>
      <BarraPanell correu={sessio.moderador.correu} surt={surtAccio} />
      <h1>
        Significats pendents{"\u00a0"}({pendents.length})
      </h1>
      {avis ? <AvisDecisio text={avis.text} error={avis.error} /> : null}
      <LlistaPendents
        decideix={decideixAccio}
        pendents={pendents.map((p) => ({
          id: p.id,
          ditaId: p.dita_id,
          dita: p.dita_text,
          significat: p.significat,
          rebut: DATA.format(new Date(p.creat_el)),
        }))}
      />
    </div>
  );
}
