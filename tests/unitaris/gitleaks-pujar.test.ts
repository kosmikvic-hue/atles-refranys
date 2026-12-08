import { describe, expect, it } from "vitest";
import { cercaGitleaks, comprovaGitleaks, GITLEAKS_COMPARTIT } from "../../scripts/seguretat/gitleaks";
import type { EinesGitleaks, ResultatOrdre } from "../../scripts/seguretat/gitleaks";

const ok: ResultatOrdre = { codi: 0, senyal: null, sortida: "no leaks found", error: null };

function eines(opcions: {
  executables: readonly string[];
  path?: string;
  resultat?: (arguments_: readonly string[]) => ResultatOrdre;
}): EinesGitleaks & { cridades: string[][] } {
  const cridades: string[][] = [];
  return {
    cridades,
    entorn: { PATH: opcions.path ?? "", NODE_ENV: "test" },
    executable: (cami) => opcions.executables.includes(cami),
    executa: (cami, arguments_) => {
      cridades.push([cami, ...arguments_]);
      return opcions.resultat?.(arguments_) ?? ok;
    },
  };
}

describe("cercaGitleaks", () => {
  it("troba gitleaks al PATH", () => {
    expect(cercaGitleaks(eines({ executables: ["/usr/bin/gitleaks"], path: "/bin:/usr/bin" }))).toBe(
      "/usr/bin/gitleaks",
    );
  });
  it(`si no és al PATH, el troba a ${GITLEAKS_COMPARTIT}`, () => {
    expect(cercaGitleaks(eines({ executables: [GITLEAKS_COMPARTIT], path: "/bin" }))).toBe(
      GITLEAKS_COMPARTIT,
    );
  });
});

describe("comprovaGitleaks (porta de pnpm pujar i del ganxo pre-push)", () => {
  it("si no hi ha gitleaks enlloc, falla i explica com instal·lar-lo; no executa res", () => {
    const e = eines({ executables: [], path: "/bin" });
    const r = comprovaGitleaks(e, "/repo");
    expect(r.ok).toBe(false);
    expect(r.missatge).toContain("No s'ha trobat cap executable de gitleaks");
    expect(r.missatge).toContain(GITLEAKS_COMPARTIT);
    expect(e.cridades).toEqual([]);
  });

  it("si gitleaks troba un secret a l'historial, falla", () => {
    const e = eines({
      executables: ["/usr/bin/gitleaks"],
      path: "/usr/bin",
      resultat: () => ({ codi: 1, senyal: null, sortida: "WRN leaks found: 1", error: null }),
    });
    const r = comprovaGitleaks(e, "/repo");
    expect(r.ok).toBe(false);
    expect(r.missatge).toContain("gitleaks ha trobat secrets o ha fallat (codi 1)");
  });

  it("si gitleaks no es pot executar o l'atura un senyal, falla (mai s'omet en silenci)", () => {
    for (const resultat of [
      { codi: null, senyal: null, sortida: "", error: "EACCES" },
      { codi: null, senyal: "SIGKILL", sortida: "", error: null },
    ]) {
      const e = eines({ executables: ["/usr/bin/gitleaks"], path: "/usr/bin", resultat: () => resultat });
      expect(comprovaGitleaks(e, "/repo").ok).toBe(false);
    }
  });

  it("amb gitleaks net a l'historial, passa", () => {
    const e = eines({ executables: ["/usr/bin/gitleaks"], path: "/usr/bin" });
    const r = comprovaGitleaks(e, "/repo");
    expect(r.ok).toBe(true);
    expect(e.cridades.map((c) => c[1])).toEqual(["git"]);
  });
});
