import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { llegeixCsv } from "@/importacio/csv";
import { estatDeLaRevisio, territoriDeLaForma, tipusDeLloc } from "@/domini/llocs";
import { limitsDelsPunts, llegeixLimits, puntsDelMapa, resumDelMapa } from "@/domini/mapa";
import {
  desinverteixArticle,
  formatNombre,
  llistaAmbI,
  normalitzaCerca,
  normalitzaEstricte,
  slugifica,
} from "@/domini/text";
import { utmNordALatLon, type Coordenades } from "@/domini/utm";

describe("text", () => {
  it("la cerca no depèn dels accents ni de la ela geminada", () => {
    expect(normalitzaCerca("Sant Martí, col·lecció")).toBe("sant marti, colleccio");
  });
  it("la normalització estricta és la dels scripts del Curador", () => {
    expect(normalitzaEstricte("Al·lot, ¿què?  L.l")).toBe("allotquell");
  });
  it("fa slugs llegibles", () => {
    expect(slugifica("L'Hospitalet de Llobregat")).toBe("l-hospitalet-de-llobregat");
    expect(slugifica("Sant Martí d'Empúries")).toBe("sant-marti-d-empuries");
  });
  it("posa l'article davant dels topònims invertits", () => {
    expect(desinverteixArticle("Bisbal d'Empordà, la")).toBe("la Bisbal d'Empordà");
    expect(desinverteixArticle("Hospitalet, l'")).toBe("l'Hospitalet");
    expect(desinverteixArticle("Manresa")).toBe("Manresa");
  });
  it("uneix llistes en català", () => {
    expect(llistaAmbI(["Olot"])).toBe("Olot");
    expect(llistaAmbI(["Olot", "Manresa", "Sabadell"])).toBe("Olot, Manresa i Sabadell");
  });
  it("formata els nombres amb el punt dels milers", () => {
    expect(formatNombre(12272)).toBe("12.272");
  });
});

describe("coordenades UTM", () => {
  it("la conversió de l'ICGC coincideix amb Wikidata a Manresa (menys de 2 km)", () => {
    const fila = llegeixCsv(resolve("dades/font"), "poblacions_taula_provisional.csv").find(
      (f) => f["nom_ca"] === "Manresa" && f["nivell"] === "municipi",
    );
    const wd = llegeixCsv(resolve("dades/font"), "llocs_coordenades_wikidata.csv").find(
      (f) => f["clau"] === "Manresa",
    );
    const { lat, lon } = utmNordALatLon(Number(fila?.["utm_x_m"]), Number(fila?.["utm_y_m"]), 31);
    expect(Math.abs(lat - Number(wd?.["lat"]))).toBeLessThan(0.02);
    expect(Math.abs(lon - Number(wd?.["lon"]))).toBeLessThan(0.02);
  });
});

/**
 * Vèrtexs de la Xarxa Geodèsica de l'ICGC, consultats al servei oficial
 * https://maps.icgc.cat/vector02/rest/services/icc_vertexs_v_r/MapServer/2
 * en ETRS89 / UTM 31N (outSR=25831) i en WGS84 geogràfiques (outSR=4326).
 * L'ICGC considera compatibles WGS84, ETRS89 i RGF93 (transformació identitat).
 */
const VERTEXS_ICGC = [
  {
    id: "248152015",
    lloc: "Tortosa",
    x: 284740.988,
    y: 4523933.238,
    lon: 0.44684404452304394,
    lat: 40.83819875606141,
  },
  {
    id: "280109015",
    lloc: "Manresa",
    x: 401199.226,
    y: 4620820.487,
    lon: 1.8119700612097236,
    lat: 41.73305740776572,
  },
  {
    id: "304097015",
    lloc: "Girona",
    x: 483901.231,
    y: 4649293.725,
    lon: 2.8056255570755986,
    lat: 41.99548972547804,
  },
] as const;

const TOLERANCIA_M = 0.001;

function distanciaM(a: Coordenades, b: Coordenades): number {
  const radiTerra = 6378137;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  return radiTerra * Math.hypot(dLat, dLon);
}

describe("dàtum UTM de l'ICGC", () => {
  it.each(VERTEXS_ICGC)(
    "el vèrtex $id ($lloc) passa d'ETRS89 / UTM 31N (EPSG:25831) a WGS84 amb menys de 0,001 m d'error",
    (v) => {
      const obtingut = utmNordALatLon(v.x, v.y, 31);
      const diferencia = distanciaM(obtingut, { lat: v.lat, lon: v.lon });
      expect(
        diferencia,
        `Diferència de ${diferencia.toExponential(2)} m respecte del servei de vèrtexs de l'ICGC (màxim ${String(TOLERANCIA_M)} m). Comprova que la conversió fa servir l'el·lipsoide GRS80.`,
      ).toBeLessThan(TOLERANCIA_M);
    },
  );
});

describe("llocs", () => {
  it("les parelles marcades a la revisió no es publiquen fins que algú les aprova", () => {
    expect(estatDeLaRevisio("")).toBe("aprovada");
    expect(estatDeLaRevisio("dubtós")).toBe("en_revisio");
    expect(estatDeLaRevisio("confirmar capa")).toBe("en_revisio");
  });
  it("classifica els tipus de lloc de Viquidites", () => {
    expect(tipusDeLloc("municipi")).toBe("municipi");
    expect(tipusDeLloc("illa (abreviatura DCVB)")).toBe("illa");
    expect(tipusDeLloc("àrea dialectal")).toBe("area_dialectal");
    expect(tipusDeLloc("muntanya")).toBe("altres");
  });
  it("reconeix els noms de territori de les dues fonts", () => {
    expect(territoriDeLaForma("L'Alguer (Sardenya)")).toBe("alguer");
    expect(territoriDeLaForma("fora del domini lingüístic")).toBeNull();
  });
});

describe("mapa", () => {
  const llocs = [
    { slug: "vic", nom: "Vic", tipus: "municipi", lat: 41.93, lon: 2.25, origen: "viquidites" },
    { slug: "bages", nom: "Bages", tipus: "comarca", lat: 41.8, lon: 1.85, origen: "viquidites" },
    { slug: "olot", nom: "Olot", tipus: "municipi", lat: 42.18, lon: 2.49, origen: "comunitat" },
    { slug: "menorca", nom: "Menorca", tipus: "illa", lat: null, lon: null, origen: "viquidites" },
  ] as const;
  it("Viquidites és cercle (o zona) i la comunitat és rombe; els llocs sense coordenades no surten al mapa", () => {
    expect(puntsDelMapa(llocs).map((p) => [p.slug, p.forma])).toEqual([
      ["vic", "cercle"],
      ["bages", "zona"],
      ["olot", "rombe"],
    ]);
  });
  it("calcula els límits dels punts", () => {
    expect(limitsDelsPunts(puntsDelMapa(llocs))).toEqual([1.85, 41.8, 2.49, 42.18]);
    expect(limitsDelsPunts([])).toBeNull();
  });
  it("resumeix el mapa per als lectors de pantalla", () => {
    expect(resumDelMapa("on_es_diu", ["Olot", "Manresa", "Sabadell"])).toBe(
      "Mapa: aquesta dita es diu a Olot, Manresa i Sabadell.",
    );
    expect(resumDelMapa("on_es_diu", [])).toBe("Mapa: encara no sabem on es diu aquesta dita.");
    expect(
      resumDelMapa(
        "sobre_lloc",
        Array.from({ length: 10 }, (_, i) => `L${i}`),
      ),
    ).toMatch(/i 2 llocs més\.$/);
  });
  it("llegeix el requadre del token --marca-map-bbox", () => {
    expect(llegeixLimits(" -1.95 37.75 4.65 43.05")).toEqual([-1.95, 37.75, 4.65, 43.05]);
    expect(llegeixLimits("1 2 3")).toBeNull();
  });
});
