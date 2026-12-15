import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MISSATGE_FALLADA } from "@/components/participacio/FormulariParticipacio";

const font = readFileSync("src/components/participacio/FormulariParticipacio.tsx", "utf8");

describe("cap fallada d'enviament queda en silenci", () => {
  it("el missatge és en català i diu què cal fer", () => {
    expect(MISSATGE_FALLADA).toBe(
      "No hem pogut enviar la teva aportació. Comprova la connexió, recarrega la pàgina i torna-hi.",
    );
  });
  it("l'acció compartida captura les excepcions i els resultats inesperats", () => {
    expect(font).toContain("} catch {");
    expect(font).toContain("if (esResultat(r)) return { ...r, intent };");
    expect(font).toContain("<noscript>");
    expect(font).not.toMatch(/useEffect|setTimeout|setInterval/);
  });
  it("el missatge de fallada es mostra amb role=alert", () => {
    expect(font).toMatch(/error && !error\.camp[\s\S]*role="alert"/);
  });
});
