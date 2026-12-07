import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { llegeixCsv } from "@/importacio/csv";
import { importa, recomptes } from "@/importacio/escriu";
import { preparaDades } from "@/importacio/prepara";
import { pool, URL_BD } from "./suport";

const CARPETA = resolve("dades/font");

afterAll(async () => {
  await pool.end();
});

async function empremta(): Promise<Record<string, string>> {
  const taules = {
    dites:
      "select id, text, tipus, principal_id, estat, nota_font, problemes_qualitat, prioritat, puntuacio_prioritat, actualitzat_el from public.dites",
    poblacions: "select id, slug, nom_ca, tipus, lat, lon, pare_id, coord_font_id from public.poblacions",
    dites_llocs: "select id, dita_id, poblacio_id, capa, confianca, estat from public.dites_llocs",
    dites_categories: "select dita_id, categoria_id from public.dites_categories",
    dites_atribucions: "select id, dita_id, url, oldid from public.dites_atribucions",
    poblacions_alies: "select id, poblacio_id, alies, llengua from public.poblacions_alies",
  };
  const resultat: Record<string, string> = {};
  for (const [taula, sql] of Object.entries(taules)) {
    const { rows } = await pool.query<{ h: string }>(
      `select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) as h from (${sql}) t`,
    );
    resultat[taula] = rows[0]?.h ?? "";
  }
  return resultat;
}

describe("importació de les dades netes", () => {
  it("és idempotent: una segona importació no canvia res", async () => {
    const abans = await empremta();
    await importa(URL_BD, CARPETA, preparaDades(CARPETA));
    expect(await empremta()).toEqual(abans);
  });

  it("els recomptes coincideixen amb els CSV d'origen", async () => {
    const client = await pool.connect();
    const r = await recomptes(client).finally(() => {
      client.release();
    });
    const dites = llegeixCsv(CARPETA, "dites_v3.csv");
    const llocs = llegeixCsv(CARPETA, "dites_llocs_v3.csv");
    const geografics = llocs.filter(
      (f) => f["estat_v3"] !== "retirat" && (f["capa_v3"] === "on_es_diu" || f["capa_v3"] === "sobre_lloc"),
    );
    const ditesAmb = (capa: string) =>
      new Set(geografics.filter((f) => f["capa_v3"] === capa).map((f) => f["dita_id"])).size;

    expect(r["dites"]).toBe(dites.length);
    expect(r["dites_variants"]).toBe(dites.filter((f) => f["tipus"] === "variant").length);
    expect(r["atribucions"]).toBe(llegeixCsv(CARPETA, "dites_atribucio_v3.csv").length);
    expect(r["dites_prioritaries"]).toBe(
      llegeixCsv(CARPETA, "prioritaris_primera_llista_revisat_v3.csv").length,
    );
    expect(r["categories_originals"]).toBe(llegeixCsv(CARPETA, "categories_correspondencia.csv").length);
    expect(r["parelles_dita_lloc"]).toBe(geografics.length);
    expect(r["dites_amb_on_es_diu"]).toBe(ditesAmb("on_es_diu"));
    expect(r["dites_amb_sobre_lloc"]).toBe(ditesAmb("sobre_lloc"));
    expect(r["dites_retirades"]).toBe(0);
    expect(r["dites_despectives"]).toBe(dites.filter((f) => f["despectiu"] === "sí").length);
    expect(r["despectives_publiques"]).toBe(0);
    expect(r["dites_publiques"]).toBe(dites.length - (r["dites_despectives"] ?? 0));
    const taula = llegeixCsv(CARPETA, "poblacions_taula_v3.csv");
    const { rows } = await pool.query<{ n: string }>(
      `select count(*) as n from public.poblacions p join public.fonts f on f.id = p.font_id
       where f.codi <> 'viquidites' and p.estat_dada = 'provisional' and p.llicencia is not null and p.font_descripcio is not null`,
    );
    expect(Number(rows[0]?.n)).toBe(taula.length);
  });

  it("cada dita té almenys una atribució a Viquidites", async () => {
    const { rows } = await pool.query<{ n: string }>(
      `select count(*) as n from public.dites d where d.origen = 'viquidites'
       and not exists (select 1 from public.dites_atribucions a where a.dita_id = d.id)`,
    );
    expect(rows[0]?.n).toBe("0");
  });
});
