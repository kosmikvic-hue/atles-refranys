import { describe, expect, it } from "vitest";
import { CONSERVACIO, PER_CONFIRMAR, RESPONSABLE, marquesPendents } from "../../src/domini/privacitat";

describe("dades legals de /privacitat", () => {
  it("el responsable i els terminis són els que va decidir Daniel el 15-12-2026", () => {
    expect(RESPONSABLE).toEqual({
      nom: "Associació KOSMIK",
      nif: "G72443518",
      adreca: "C/ Sant Miquel 17, baixos, 08500 Vic",
      correu: "kosmikvic@gmail.com",
    });
    expect(CONSERVACIO).toEqual({ propostes: "1 mes", moderadors: "6 mesos" });
  });

  it("la regió de les funcions de Netlify és Ohio, us-east-2, i no queda cap dada pendent", () => {
    expect(PER_CONFIRMAR.regioNetlify).toBe("(Ohio, us-east-2)");
    const text = JSON.stringify({ RESPONSABLE, CONSERVACIO, PER_CONFIRMAR });
    expect(marquesPendents(text)).toEqual([]);
  });
});

describe("marques pendents i la funció compilada", () => {
  it("no compta la plantilla de la funció pendent dins un paquet JavaScript", () => {
    const plantilla = "[PENDENT: " + String.fromCharCode(36) + "{a}]";
    expect(marquesPendents("f=a=>" + plantilla + ";")).toEqual([]);
  });

  it("continua comptant una marca real, encara que hi hagi la plantilla al costat", () => {
    const plantilla = "[PENDENT: " + String.fromCharCode(36) + "{a}]";
    expect(marquesPendents(plantilla + " i [PENDENT: regió de les funcions de Netlify]")).toEqual([
      "[PENDENT: regió de les funcions de Netlify]",
    ]);
  });
});
