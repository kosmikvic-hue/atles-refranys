import "server-only";
import { z } from "zod";
import type { ResultatAntibots, VerificadorAntibots } from "@/domini/participacio";

const URL_VERIFICACIO = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const Resposta = z.object({
  success: z.boolean(),
  "error-codes": z.array(z.string()).default([]),
});

export class VerificadorTurnstile implements VerificadorAntibots {
  constructor(
    private readonly secret: string,
    private readonly peticio: typeof fetch = fetch,
  ) {
    if (secret.trim() === "")
      throw new Error("Falta TURNSTILE_SECRET_KEY: Turnstile encara no està configurat.");
  }

  async verifica(token: string, ip?: string): Promise<ResultatAntibots> {
    if (token.trim() === "") return { correcte: false, motiu: "token-buit" };
    const cos = new URLSearchParams({ secret: this.secret, response: token });
    if (ip) cos.set("remoteip", ip);
    const resposta = await this.peticio(URL_VERIFICACIO, { method: "POST", body: cos });
    if (!resposta.ok) return { correcte: false, motiu: `http-${resposta.status}` };
    const dades = Resposta.parse(await resposta.json());
    return dades.success
      ? { correcte: true }
      : { correcte: false, motiu: dades["error-codes"].join(",") || "rebutjat" };
  }
}
