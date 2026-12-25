import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  capaEtiquetesTerritori,
  capesDelsTerritoris,
  ETIQUETES_TERRITORI,
  FONT_CONTEXT,
  FONT_TERRITORIS,
} from "@/components/mapa/territoris";
import type { PaletaTerritoris } from "@/components/mapa/territoris";

const ARREL = join(import.meta.dirname, "..", "..");
const llegeix = (cami: string) => readFileSync(join(ARREL, cami), "utf8");

const PALETA: PaletaTerritoris = {
  terraVeina: "veina",
  mar: "mar",
  voraVeina: "vora-veina",
  haloDomini: "halo-domini",
  haloIlles: "halo-illes",
  tinta: "tinta",
  haloEtiqueta: "halo-etiqueta",
  farciment: {
    Catalunya: "pergami",
    "País Valencià": "pergami",
    "Illes Balears": "illes",
    "Catalunya Nord": "nord",
    Franja: "nord",
    Andorra: "andorra",
    "l’Alguer": "illes",
  },
};

describe("mapes · Opció C «Línia fina i tinta»", () => {
  it("els GeoJSON dels 7 territoris i del context són al mateix origen (CSP connect-src 'self')", () => {
    for (const font of [FONT_TERRITORIS, FONT_CONTEXT]) expect(font.startsWith("/geo/")).toBe(true);
    const territoris = JSON.parse(llegeix("public" + FONT_TERRITORIS)) as {
      features: { properties: { nom: string } }[];
    };
    expect(territoris.features.map((f) => f.properties.nom).sort()).toEqual(
      [
        "Andorra",
        "Catalunya",
        "Catalunya Nord",
        "Franja",
        "Illes Balears",
        "País Valencià",
        "l’Alguer",
      ].sort(),
    );
    const context = JSON.parse(llegeix("public" + FONT_CONTEXT)) as { features: unknown[] };
    expect(context.features.length).toBeGreaterThan(0);
  });

  it("ordena les capes: veïns, halo del domini, halos de les illes, farciment, límits interns i contorn", () => {
    expect(capesDelsTerritoris(PALETA, { requadre: false }).map((c) => c.id)).toEqual([
      "veins",
      "halo-domini",
      "halo-illes-0",
      "halo-illes-1",
      "territoris-ple",
      "territoris-limits",
      "territoris-contorn",
    ]);
    expect(
      capesDelsTerritoris(PALETA, { requadre: true })
        .map((c) => c.id)
        .slice(0, 2),
    ).toEqual(["veins", "veins-vora"]);
  });

  it("pinta el perfil i els límits amb la tinta terracota i el farciment de cada territori", () => {
    const capes = capesDelsTerritoris(PALETA, { requadre: false });
    const per = (id: string) => capes.find((c) => c.id === id)?.paint as Record<string, unknown>;
    expect(per("territoris-contorn")).toMatchObject({ "line-color": "tinta", "line-width": 2.2 });
    expect(per("territoris-limits")).toMatchObject({ "line-color": "tinta", "line-width": 1.3 });
    expect(per("territoris-ple")["fill-color"]).toEqual([
      "match",
      ["get", "nom"],
      "Catalunya",
      "pergami",
      "País Valencià",
      "pergami",
      "Illes Balears",
      "illes",
      "Catalunya Nord",
      "nord",
      "Franja",
      "nord",
      "Andorra",
      "andorra",
      "l’Alguer",
      "illes",
      "veina",
    ]);
  });

  it("l'etiqueta «Catalunya Nord» és a la posició desplaçada del dissenyador i va en terracota", () => {
    expect(ETIQUETES_TERRITORI.find((e) => e.nom === "Catalunya Nord")).toEqual({
      nom: "Catalunya Nord",
      lon: 2.25,
      lat: 42.66,
    });
    expect(capaEtiquetesTerritori(PALETA).paint).toMatchObject({ "text-color": "tinta" });
  });

  it("el canvas de MapLibre no porta el filtre sèpia i el requadre de l'Alguer té marc terracota de 3 px", () => {
    expect(llegeix("src/components/mapa/mapa.module.css")).not.toMatch(/sepia|--atles-mapa-filtre/);
    expect(llegeix("src/estil/marca/tokens.css")).not.toContain("--atles-mapa-filtre");
    expect(llegeix("src/estil/marca/tokens.css")).toContain("--mapa-c-requadre-vora: 3px;");
    expect(llegeix("src/components/mapa/mapa.module.css")).toContain(
      "border: var(--mapa-c-requadre-vora) solid var(--atles-terracotta);",
    );
  });

  it("la portada té els 6 territoris de terra ferma, la Franja i el requadre de l'Alguer sense aixafar", () => {
    const svg = llegeix("public/marca/mapa-portada.svg");
    for (const n of ["Franja", "Catalunya", "País Valencià", "Catalunya Nord", "Andorra", "Illes Balears"])
      expect(svg).toContain(`data-territori="${n}"`);
    expect(svg).toContain(">Franja</text>");
    const escala = /translate\(4,? ?(-?[\d.]+)\) scale\(([\d.]+)(?:, ?([\d.]+))?\)/.exec(svg);
    expect(escala, "No s'ha trobat la transformació del requadre de l'Alguer.").not.toBeNull();
    expect(
      escala?.[3] === undefined || escala[3] === escala[2],
      "El requadre de l'Alguer ha de tenir la mateixa escala als dos eixos perquè no quedi aixafat.",
    ).toBe(true);
    expect(svg).toMatch(/stroke="#9B4228" stroke-width="3"/);
  });
});
