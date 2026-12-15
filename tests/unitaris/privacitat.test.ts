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

  it("l'única dada pendent és la regió de les funcions de Netlify", () => {
    const text = JSON.stringify({ RESPONSABLE, CONSERVACIO, PER_CONFIRMAR });
    expect(marquesPendents(text)).toEqual(["[PENDENT: regió de les funcions de Netlify]"]);
  });
});
