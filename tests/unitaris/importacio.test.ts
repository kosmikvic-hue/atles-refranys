import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { llegeixCsv } from "@/importacio/csv";
import { preparaDades } from "@/importacio/prepara";
import { normalitzaEstricte } from "@/domini/text";

const CARPETA = resolve("dades/font");
const dades = preparaDades(CARPETA);

describe("preparació de les dades", () => {
  it("l'identificador de cada dita és el sha1 del text normalitzat (com als scripts del Curador)", () => {
    const diferents = llegeixCsv(CARPETA, "dites_v3.csv").filter(
      (f) =>
        `vq-${createHash("sha1")
          .update(normalitzaEstricte(f["text"] ?? ""))
          .digest("hex")
          .slice(0, 10)}` !== f["id"],
    );
    expect(diferents.map((f) => f["id"])).toEqual([]);
  });

  it("els textos normalitzats no es repeteixen", () => {
    const vistos = new Set(dades.dites.map((d) => d.text_norm));
    expect(vistos.size).toBe(dades.dites.length);
  });

  it("totes les variants apunten a una dita existent", () => {
    const ids = new Set(dades.dites.map((d) => d.id));
    expect(dades.dites.filter((d) => d.tipus === "variant" && !ids.has(d.principal_id ?? ""))).toEqual([]);
  });

  it("els slugs de les poblacions són únics i estables", () => {
    const slugs = dades.poblacions.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(preparaDades(CARPETA).poblacions.map((p) => p.slug)).toEqual(slugs);
  });

  it("les coordenades cauen dins del requadre dels Països Catalans i voltants", () => {
    const fora = dades.poblacions.filter(
      (p) =>
        p.lat !== null &&
        p.lon !== null &&
        p.territori !== null &&
        (p.lat < 37 || p.lat > 43.5 || p.lon < -2.5 || p.lon > 9),
    );
    expect(fora.map((p) => `${p.nom_ca} ${p.lat} ${p.lon}`)).toEqual([]);
  });

  it("Manresa queda enllaçada a la població oficial de l'ICGC", () => {
    const manresa = dades.poblacions.find((p) => p.slug === "manresa");
    expect(manresa?.font).toBe("icgc_nomenclator_2020");
    expect(manresa?.comarca).toBe("Bages");
  });

  it("redirigeix els 4 parlars amb lloc directe als seus llocs reals i assegura els àlies d'Illes Balears", () => {
    const retirats = ["ll-balearic", "ll-mallorqui", "ll-menorqui", "ll-rossellones"];
    for (const id of retirats) {
      const p = dades.poblacions.find((x) => x.id_font === id);
      expect(p?.classificacio, `El parlar ${id} ha de quedar classificat com a no_es_lloc.`).toBe("no_es_lloc");
      expect(dades.ditesLlocs.filter((dl) => dl.poblacio === `viquidites|${id}`)).toEqual([]);
    }
    const balears = dades.poblacions.find((x) => x.id_font === "ll-illesbalears");
    expect(balears?.alies.map((a) => a.alies)).toEqual(
      expect.arrayContaining(["Illes Balears", "Balears"]),
    );
  });
});
