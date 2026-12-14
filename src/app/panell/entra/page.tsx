import { redirect } from "next/navigation";
import { FormulariEntrada } from "@/components/panell/Panell";
import { tornadaDelPanell } from "@/domini/panell";
import { clauDeLlocTurnstile, estatPanell } from "@/servidor/participacio/config";
import { moderadorActual } from "@/servidor/panell/sessio";
import { headers } from "next/headers";
import { demanaEnllacAccio } from "./accions";

export const dynamic = "force-dynamic";

const ERRORS: Readonly<Record<string, string>> = {
  enllac: "Aquest enllaç ja no funciona: ha caducat o ja s’ha fet servir. Demana’n un de nou.",
  robot: "No hem pogut comprovar que no ets un robot. Torna-hi.",
  limit: "Avui ja s’han demanat massa enllaços des d’aquesta connexió. Torna-hi demà.",
  tancat: "L’accés al panell encara no està configurat en aquest entorn.",
  error: "No hem pogut enviar l’enllaç. Torna-hi d’aquí a una estona.",
};

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EntraAlPanell({ searchParams }: Props) {
  if (await moderadorActual()) redirect("/panell");
  const parametres = await searchParams;
  const error = parametres["error"];
  const estat = estatPanell();
  const configurat = estat.oberta && tornadaDelPanell(estat.entorn, (await headers()).get("host")) !== null;
  return (
    <FormulariEntrada
      accio={demanaEnllacAccio}
      enviat={parametres["enviat"] === "1"}
      error={typeof error === "string" && Object.hasOwn(ERRORS, error) ? (ERRORS[error] ?? null) : null}
      clauLloc={configurat ? clauDeLlocTurnstile(estat) : null}
    />
  );
}
