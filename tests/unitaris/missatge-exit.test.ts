import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MISSATGE_EXIT } from "@/domini/participacio";

describe("targeta d'èxit compartida", () => {
  it("té el text exacte demanat", () => {
    expect(MISSATGE_EXIT).toBe(
      "Moltes gràcies per la teva aportació! La revisarem i, si tot és correcte, la publicarem a l'Atles.",
    );
  });

  it("el formulari compartit mostra la targeta amb role=status i el focus, sense efectes ni temporitzadors", () => {
    const codi = readFileSync("src/components/participacio/FormulariParticipacio.tsx", "utf8");
    expect(codi).toContain('role="status"');
    expect(codi).toContain("tabIndex={-1}");
    expect(codi).toContain("ref={(node) => node?.focus()}");
    expect(codi).toContain("{MISSATGE_EXIT}");
    expect(codi).not.toMatch(/useEffect|setTimeout|setInterval/);
  });

  it("cada formulari de participació fa servir el component compartit", () => {
    for (const nom of ["JoTambeHoDic", "ProposaVariant", "AportaRefrany", "AportaSignificat"]) {
      const codi = readFileSync(`src/components/participacio/${nom}.tsx`, "utf8");
      expect(codi, `${nom} ha de fer servir FormulariParticipacio, no una targeta pròpia.`).toContain(
        "<FormulariParticipacio",
      );
      expect(codi).not.toContain('role="status"');
    }
  });
});
