import { redirect } from "next/navigation";
import { FormulariEntrada } from "@/components/panell/Panell";
import { moderadorActual } from "@/servidor/panell/sessio";
import { demanaEnllacAccio } from "./accions";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EntraAlPanell({ searchParams }: Props) {
  if (await moderadorActual()) redirect("/panell");
  const parametres = await searchParams;
  return (
    <FormulariEntrada
      accio={demanaEnllacAccio}
      enviat={parametres["enviat"] === "1"}
      enllacCaducat={parametres["error"] === "enllac"}
    />
  );
}
