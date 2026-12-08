import { describe, expect, it } from "vitest";
import { errorsMarges } from "../../scripts/desplegament/marges";

const bona = {
  pantalla: 390,
  contingut: 390,
  esquerra: { element: "p.a", marge: 20 },
  dreta: { element: "p.b", marge: 20 },
};

describe("errorsMarges", () => {
  it("accepta una pàgina sense desbordament i amb marges iguals", () => {
    expect(errorsMarges(bona, "portada 390")).toEqual([]);
  });
  it("detecta el desplaçament horitzontal i explica com corregir-lo", () => {
    const errors = errorsMarges({ ...bona, contingut: 387 + 100 }, "portada 320");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("portada 320");
    expect(errors[0]).toContain("minmax(0, 1fr)");
  });
  it("detecta marges desiguals (més de 2 px) encara que no hi hagi desplaçament", () => {
    const errors = errorsMarges({ ...bona, dreta: { element: "button.boto", marge: 3 } }, "portada 390");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("20 px de marge a l'esquerra (p.a) i 3 px a la dreta (button.boto)");
  });
  it("tolera fins a 2 px de diferència", () => {
    expect(errorsMarges({ ...bona, dreta: { element: "p.b", marge: 18 } }, "x")).toEqual([]);
  });
  it("falla si no hi ha contingut per mesurar", () => {
    expect(errorsMarges({ ...bona, esquerra: null, dreta: null }, "x")).toHaveLength(1);
  });
});
