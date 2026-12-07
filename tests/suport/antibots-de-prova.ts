import type { ResultatAntibots, VerificadorAntibots } from "@/domini/participacio";

export class VerificadorAntibotsDeProva implements VerificadorAntibots {
  readonly tokensRebuts: string[] = [];

  constructor(private readonly tokensValids: ReadonlySet<string>) {}

  verifica(token: string): Promise<ResultatAntibots> {
    this.tokensRebuts.push(token);
    return Promise.resolve(
      this.tokensValids.has(token) ? { correcte: true } : { correcte: false, motiu: "token-no-valid" },
    );
  }
}
