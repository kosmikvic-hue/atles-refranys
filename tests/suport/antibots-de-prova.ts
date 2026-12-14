import type { AccioAntibots, ResultatAntibots, VerificadorAntibots } from "@/domini/participacio";

export class VerificadorAntibotsDeProva implements VerificadorAntibots {
  readonly tokensRebuts: string[] = [];
  readonly accionsRebudes: AccioAntibots[] = [];

  constructor(private readonly tokensValids: ReadonlySet<string>) {}

  verifica(token: string, accio: AccioAntibots): Promise<ResultatAntibots> {
    this.tokensRebuts.push(token);
    this.accionsRebudes.push(accio);
    return Promise.resolve(
      this.tokensValids.has(token) ? { correcte: true } : { correcte: false, motiu: "token-no-valid" },
    );
  }
}
