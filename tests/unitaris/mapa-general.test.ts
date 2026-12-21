import { describe, expect, it } from "vitest";
import {
  agregaMapaGeneral,
  puntDinsLimits,
  puntsDinsLimits,
  RADI_MAXIM_PX,
  RADI_MINIM_PX,
  radiDelPunt,
} from "@/domini/mapa-general";
import type { Limits } from "@/domini/mapa";

const llocs = [
  { slug: "petit", nom: "Petit", lat: 41, lon: 2, nDites: 1 },
  { slug: "gran", nom: "Gran", lat: 42, lon: 1, nDites: 50 },
  { slug: "sense-1", nom: "Sense 1", lat: null, lon: null, nDites: 3 },
  { slug: "sense-2", nom: "Sense 2", lat: 41, lon: null, nDites: 2 },
  { slug: "mitja", nom: "Mitjà", lat: 40, lon: 0, nDites: 7 },
  { slug: "no-capa", nom: "No és de la capa", lat: null, lon: null, nDites: 0 },
];

describe("agregació del mapa general", () => {
  it("només inclou els llocs de la capa «on es diu» amb coordenades", () => {
    const { punts } = agregaMapaGeneral(llocs);
    expect(punts.map((p) => p.slug)).toEqual(["gran", "mitja", "petit"]);
  });

  it("ordena de més dites a menys perquè els petits es dibuixin a sobre dels grans", () => {
    const { punts } = agregaMapaGeneral([...llocs].reverse());
    expect(punts.map((p) => p.nDites)).toEqual([50, 7, 1]);
  });

  it("compta els llocs de la capa sense coordenades, sense comptar els que no són de la capa", () => {
    expect(agregaMapaGeneral(llocs).senseCoordenades).toBe(2);
    expect(agregaMapaGeneral([]).senseCoordenades).toBe(0);
  });
});

describe("filtre del requadre de l'Alguer", () => {
  const requadreAlguer: Limits = [7.9, 40.25, 9, 41];

  it("inclou l'Alguer (Sardenya) i exclou punts de la península o s'Alguer de Palamós", () => {
    const alguer = { slug: "l-alguer", nom: "l'Alguer", lat: 40.558, lon: 8.3193, nDites: 6 };
    const sAlguer = { slug: "s-alguer", nom: "s'Alguer", lat: 41.8641, lon: 3.1518, nDites: 1 };
    const barcelona = { slug: "barcelona", nom: "Barcelona", lat: 41.3851, lon: 2.1734, nDites: 20 };

    expect(puntDinsLimits(alguer, requadreAlguer)).toBe(true);
    expect(puntDinsLimits(sAlguer, requadreAlguer)).toBe(false);
    expect(puntsDinsLimits([barcelona, alguer, sAlguer], requadreAlguer)).toEqual([alguer]);
  });
});

describe("radi dels punts", () => {
  it("creix amb l'arrel quadrada del nombre de dites, amb un mínim visible i un màxim", () => {
    expect(radiDelPunt(0, 100)).toBe(RADI_MINIM_PX);
    expect(radiDelPunt(100, 100)).toBe(RADI_MAXIM_PX);
    const quart = radiDelPunt(25, 100) - RADI_MINIM_PX;
    const total = radiDelPunt(100, 100) - RADI_MINIM_PX;
    expect(quart / total).toBeCloseTo(0.5, 5);
  });
});
