import { describe, expect, it } from "vitest";
import { errorsNavegador } from "../../scripts/desplegament/navegador";

const NETLIFY = new URL("https://atles-refranys.netlify.app");
const PROPI = new URL("https://atles.cat");
const hud = (base: URL) => `${base.origin}/.netlify/scripts/hud?variant=public`;
const missatge = (url: string) =>
  `Loading the script '${url}' violates the following Content Security Policy directive: "script-src 'self' 'nonce-x' 'strict-dynamic'". The action has been blocked.`;
const registre = (
  base: URL,
  violacionsHud = 1,
  extra: Partial<Parameters<typeof errorsNavegador>[0]> = {},
) => ({
  errorsConsola: Array.from({ length: violacionsHud }, () => missatge(hud(base))),
  violacionsCsp: Array.from({ length: violacionsHud }, () => ({
    directiva: "script-src-elem",
    bloquejat: hud(base),
  })),
  errorsPagina: [],
  ...extra,
});

describe("prova amb navegador", () => {
  it("una pàgina neta no té cap error", () => {
    expect(errorsNavegador(registre(PROPI, 0), "p", PROPI)).toEqual([]);
  });

  it("a *.netlify.app accepta una violació (i el seu missatge) de l'insígnia de Netlify", () => {
    expect(errorsNavegador(registre(NETLIFY), "p", NETLIFY)).toEqual([]);
  });

  it("rebutja una segona violació de l'insígnia i explica com corregir-ho", () => {
    const errors = errorsNavegador(registre(NETLIFY, 2), "p", NETLIFY).join("\n");
    expect(errors).toMatch(/2 violacions de CSP de l'insígnia/);
    expect(errors).toMatch(/PROVISIONAL/);
  });

  it("rebutja l'insígnia en un host que no és *.netlify.app", () => {
    const errors = errorsNavegador(registre(PROPI), "p", PROPI).join("\n");
    expect(errors).toMatch(/fora d'un host \*\.netlify\.app/);
    expect(errors).toMatch(/error de consola/);
  });

  it("rebutja qualsevol altra violació de CSP, encara que sigui a *.netlify.app", () => {
    const altra = { directiva: "script-src-elem", bloquejat: `${NETLIFY.origin}/.netlify/scripts/hud2` };
    const r = registre(NETLIFY, 1, {
      violacionsCsp: [{ directiva: "script-src-elem", bloquejat: hud(NETLIFY) }, altra],
    });
    expect(errorsNavegador(r, "p", NETLIFY).join("\n")).toMatch(
      /violació de CSP «script-src-elem» per .*hud2/,
    );
  });

  it("rebutja l'insígnia servida des d'un altre origen", () => {
    const fora = "https://altre.netlify.app/.netlify/scripts/hud?variant=public";
    const r = {
      errorsConsola: [missatge(fora)],
      violacionsCsp: [{ directiva: "script-src-elem", bloquejat: fora }],
      errorsPagina: [],
    };
    expect(errorsNavegador(r, "p", NETLIFY)).toHaveLength(2);
  });

  it("rebutja qualsevol altre error de consola o de JavaScript", () => {
    const r = registre(NETLIFY, 1, {
      errorsConsola: [missatge(hud(NETLIFY)), "Failed to load resource: 500"],
      errorsPagina: ["TypeError: x"],
    });
    const errors = errorsNavegador(r, "p", NETLIFY).join("\n");
    expect(errors).toMatch(/error de consola «Failed to load resource: 500»/);
    expect(errors).toMatch(/error de JavaScript «TypeError: x»/);
  });

  it("no accepta el missatge de bloqueig de l'insígnia sense la violació corresponent", () => {
    const r = { errorsConsola: [missatge(hud(NETLIFY))], violacionsCsp: [], errorsPagina: [] };
    expect(errorsNavegador(r, "p", NETLIFY).join("\n")).toMatch(/error de consola/);
  });
});
