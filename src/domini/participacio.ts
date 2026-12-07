export type TipusParticipacio = "refrany_nou" | "jo_tambe" | "explicacio";

export interface ResultatAntibots {
  correcte: boolean;
  motiu?: string;
}

export interface VerificadorAntibots {
  verifica(token: string, ip?: string): Promise<ResultatAntibots>;
}
