import { describe, expect, it } from "vitest";
import { agregaMapaGeneral, RADI_MAXIM_PX, RADI_MINIM_PX, radiDelPunt } from "@/domini/mapa-general";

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

describe("radi dels punts", () => {
  it("creix amb l'arrel quadrada del nombre de dites, amb un mínim visible i un màxim", () => {
    expect(radiDelPunt(0, 100)).toBe(RADI_MINIM_PX);
    expect(radiDelPunt(100, 100)).toBe(RADI_MAXIM_PX);
    const quart = radiDelPunt(25, 100) - RADI_MINIM_PX;
    const total = radiDelPunt(100, 100) - RADI_MINIM_PX;
    expect(quart / total).toBeCloseTo(0.5, 5);
  });
});
