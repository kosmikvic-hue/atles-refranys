import "server-only";
import { z } from "zod";
import { avaluaTurnstile } from "@/domini/participacio";
import type { AccioAntibots, Entorn, ResultatAntibots, VerificadorAntibots } from "@/domini/participacio";

const URL_VERIFICACIO = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TEMPS_MAXIM_MS = 5000;
const MIDA_MAXIMA_TOKEN = 2048;

const Resposta = z.object({
  success: z.boolean(),
  "error-codes": z.array(z.string()).default([]),
  hostname: z.string().optional(),
  action: z.string().optional(),
  metadata: z.object({ result_with_testing_key: z.boolean().optional() }).optional(),
});

export interface OpcionsTurnstile {
  secret: string;
  entorn: Entorn;
  hosts: readonly string[];
  peticio?: typeof fetch;
}

export class VerificadorTurnstile implements VerificadorAntibots {
  private readonly peticio: typeof fetch;

  constructor(private readonly opcions: OpcionsTurnstile) {
    if (opcions.secret.trim() === "")
      throw new Error("Falta TURNSTILE_SECRET_KEY: Turnstile encara no està configurat.");
    this.peticio = opcions.peticio ?? fetch;
  }

  async verifica(token: string, accio: AccioAntibots): Promise<ResultatAntibots> {
    if (token.trim() === "") return { correcte: false, motiu: "token-buit" };
    if (token.length > MIDA_MAXIMA_TOKEN) return { correcte: false, motiu: "token-massa-llarg" };
    const cos = new URLSearchParams({ secret: this.opcions.secret, response: token });
    let resposta: Response;
    try {
      resposta = await this.peticio(URL_VERIFICACIO, {
        method: "POST",
        body: cos,
        signal: AbortSignal.timeout(TEMPS_MAXIM_MS),
      });
    } catch {
      return { correcte: false, motiu: "xarxa" };
    }
    if (!resposta.ok) return { correcte: false, motiu: `http-${String(resposta.status)}` };
    const dades = Resposta.safeParse(await resposta.json().catch(() => null));
    if (!dades.success) return { correcte: false, motiu: "resposta-invalida" };
    return avaluaTurnstile(dades.data, { accio, entorn: this.opcions.entorn, hosts: this.opcions.hosts });
  }
}
