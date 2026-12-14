import "server-only";
import { z } from "zod";
import { clientAmbSessio } from "./auth";

const Pendent = z.object({
  id: z.coerce.number().int().positive(),
  dita_id: z.string(),
  dita_text: z.string(),
  significat: z.string(),
  creat_el: z.string(),
});
export type ExplicacioPendent = z.infer<typeof Pendent>;

export const DECISIONS = ["accepta", "rebutja"] as const;
export type Decisio = (typeof DECISIONS)[number];

const Decidida = z.object({
  resultat: z.enum(["acceptada", "rebutjada", "ja-decidida", "ja-te-significat", "no-trobada"]),
  dita_id: z.string().nullable(),
});
export type ResultatModeracio = z.infer<typeof Decidida>;

interface RespostaRpc {
  data: unknown;
  error: { code: string } | null;
}

export async function explicacionsPendents(acces: string): Promise<ExplicacioPendent[]> {
  const resposta: RespostaRpc = await clientAmbSessio(acces).rpc("explicacions_pendents");
  if (resposta.error) throw new Error(`No s'ha pogut llegir la cua: ${resposta.error.code}`);
  return z.array(Pendent).parse(resposta.data);
}

export async function moderaExplicacio(
  acces: string,
  id: number,
  decisio: Decisio,
): Promise<ResultatModeracio> {
  const resposta: RespostaRpc = await clientAmbSessio(acces).rpc("modera_explicacio", {
    p_id: id,
    p_decisio: decisio,
  });
  if (resposta.error) throw new Error(`No s'ha pogut desar la decisió: ${resposta.error.code}`);
  const [fila] = z.array(Decidida).length(1).parse(resposta.data);
  if (!fila) throw new Error("La base de dades no ha tornat cap resultat.");
  return fila;
}
