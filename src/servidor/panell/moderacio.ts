import "server-only";
import { z } from "zod";
import { nomPresentat } from "@/domini/llocs";
import { clientAmbSessio } from "./auth";

export const TIPUS_MODERACIO = ["explicacio", "jo_tambe", "aportacio"] as const;
export type TipusModeracio = (typeof TIPUS_MODERACIO)[number];

export const DECISIONS = ["accepta", "rebutja"] as const;
export type Decisio = (typeof DECISIONS)[number];

/** Una proposta de la cua, igual per a tots els tipus: el panell no ha de saber d'on surt. */
export interface Pendent {
  tipus: TipusModeracio;
  etiqueta: string;
  id: number;
  ditaId: string | null;
  dita: string | null;
  contingut: string;
  creatEl: string;
}

const ambPoble = (poble: string | null, comarca: string | null): string =>
  poble === null ? "" : comarca ? `${nomPresentat(poble)} (${comarca})` : nomPresentat(poble);

const Id = z.coerce.number().int().positive();

const LECTURES: { [T in TipusModeracio]: { rpc: string; fila: z.ZodType<Pendent> } } = {
  explicacio: {
    rpc: "explicacions_pendents",
    fila: z
      .object({
        id: Id,
        dita_id: z.string(),
        dita_text: z.string(),
        significat: z.string(),
        creat_el: z.string(),
      })
      .transform((f) => ({
        tipus: "explicacio" as const,
        etiqueta: "Significat proposat",
        id: f.id,
        ditaId: f.dita_id,
        dita: f.dita_text,
        contingut: f.significat,
        creatEl: f.creat_el,
      })),
  },
  jo_tambe: {
    rpc: "jo_tambe_pendents",
    fila: z
      .object({
        id: Id,
        dita_id: z.string(),
        dita_text: z.string(),
        poble: z.string(),
        comarca: z.string().nullable(),
        creat_el: z.string(),
      })
      .transform((f) => ({
        tipus: "jo_tambe" as const,
        etiqueta: "Ho diuen a",
        id: f.id,
        ditaId: f.dita_id,
        dita: f.dita_text,
        contingut: ambPoble(f.poble, f.comarca),
        creatEl: f.creat_el,
      })),
  },
  aportacio: {
    rpc: "aportacions_pendents",
    fila: z
      .object({
        id: Id,
        tipus: z.enum(["variant", "nova_dita"]),
        dita_id: z.string().nullable(),
        dita_text: z.string().nullable(),
        text_proposat: z.string(),
        poble: z.string().nullable(),
        comarca: z.string().nullable(),
        creat_el: z.string(),
      })
      .transform((f) => ({
        tipus: "aportacio" as const,
        etiqueta: f.tipus === "variant" ? "Variant proposada de" : "Refrany nou",
        id: f.id,
        ditaId: f.dita_id,
        dita: f.dita_text,
        contingut: f.poble ? `${f.text_proposat} — ${ambPoble(f.poble, f.comarca)}` : f.text_proposat,
        creatEl: f.creat_el,
      })),
  },
};

const RPC_DECISIO: Readonly<Record<TipusModeracio, string>> = {
  explicacio: "modera_explicacio",
  jo_tambe: "modera_jo_tambe",
  aportacio: "modera_aportacio",
};

const Decidida = z.object({
  resultat: z.enum([
    "acceptada",
    "rebutjada",
    "ja-decidida",
    "ja-te-significat",
    "ja-existeix",
    "no-trobada",
  ]),
  dita_id: z.string().nullable(),
});
export type ResultatModeracio = z.infer<typeof Decidida>;

interface RespostaRpc {
  data: unknown;
  error: { code: string } | null;
}

export async function pendents(acces: string, tipus: TipusModeracio): Promise<Pendent[]> {
  const { rpc, fila } = LECTURES[tipus];
  const resposta: RespostaRpc = await clientAmbSessio(acces).rpc(rpc);
  if (resposta.error) throw new Error(`No s'ha pogut llegir la cua: ${resposta.error.code}`);
  return z.array(fila).parse(resposta.data);
}

export async function modera(
  acces: string,
  tipus: TipusModeracio,
  id: number,
  decisio: Decisio,
): Promise<ResultatModeracio> {
  const resposta: RespostaRpc = await clientAmbSessio(acces).rpc(RPC_DECISIO[tipus], {
    p_id: id,
    p_decisio: decisio,
  });
  if (resposta.error) throw new Error(`No s'ha pogut desar la decisió: ${resposta.error.code}`);
  const [fila] = z.array(Decidida).length(1).parse(resposta.data);
  if (!fila) throw new Error("La base de dades no ha tornat cap resultat.");
  return fila;
}
