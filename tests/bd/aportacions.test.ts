import { beforeAll, describe, expect, it } from "vitest";
import { enTransaccio, pool } from "./suport";
import type { Sessio } from "./suport";

const XARXA = "d".repeat(64);
const VERSIO = "2026-12-15";
const MODERADORA = "00000000-0000-4000-8000-0000000000c1";
const PERMIS = /permission denied/;
const NOMES_MODERADORS = /Només els moderadors/;

let dita = "";
let textDita = "";
let principal = "";
let variantExistent = "";
let ditaNoPublica = "";
let vic = 0;

beforeAll(async () => {
  const { rows } = await pool.query<{
    dita: string;
    text: string;
    principal: string;
    variant: string;
    no_publica: string;
    vic: string;
  }>(
    `select d.id as dita, d.text,
            (select v.principal_id from public.dites v where v.publica and v.principal_id is not null order by v.id limit 1) as principal,
            (select v.id from public.dites v where v.publica and v.principal_id is not null order by v.id limit 1) as variant,
            (select id from public.dites where not publica order by id limit 1) as no_publica,
            (select id from public.poblacions where slug = 'vic') as vic
       from public.dites d where d.publica and d.principal_id is null order by d.id limit 1`,
  );
  const f = rows[0];
  if (!f?.dita || !f.principal || !f.variant || !f.no_publica || !f.vic)
    throw new Error("Calen dades importades (pnpm dades:importa).");
  dita = f.dita;
  textDita = f.text;
  principal = f.principal;
  variantExistent = f.variant;
  ditaNoPublica = f.no_publica;
  vic = Number(f.vic);
});

const proposa = (
  s: Sessio,
  d: string,
  text: string,
  poble: number | null = null,
  edat = true,
  cessio = true,
) =>
  s.consulta<{ r: string }>("select participacio.proposa_variant($1, $2, $3, $4, $5, $6, $7) as r", [
    d,
    text,
    poble,
    edat,
    cessio,
    VERSIO,
    XARXA,
  ]);

describe("«Proposa una variant» (participacio.proposa_variant)", () => {
  it("anon i authenticated no la poden executar", async () => {
    for (const rol of ["anon", "authenticated"] as const)
      await enTransaccio(rol, null, async (s) => {
        expect(
          await s.esperaError(
            "select participacio.proposa_variant('x', 'xxxxx', null, true, true, '2026-12-15', 'x')",
          ),
        ).toMatch(PERMIS);
      });
  });

  it("entra pendent, anònima, amb el poble a la capa «on es diu», i una de repetida no gasta quota", async () => {
    await enTransaccio("atles_participacio", null, async (s) => {
      expect(await proposa(s, dita, "Una forma nova de prova, any empeny.", vic)).toEqual([{ r: "rebut" }]);
      expect(await proposa(s, dita, "una forma NOVA de prova any empeny", vic)).toEqual([{ r: "rebut" }]);
      expect(
        await s.comAdmin(
          `select tipus, estat::text as estat, autor_id, dispositiu_hash, poblacio_id::int as poble, capa::text as capa,
                  declara_14_anys, accepta_llicencia, versio_avis from public.aportacions`,
        ),
      ).toEqual([
        {
          tipus: "variant",
          estat: "pendent",
          autor_id: null,
          dispositiu_hash: null,
          poble: vic,
          capa: "on_es_diu",
          declara_14_anys: true,
          accepta_llicencia: true,
          versio_avis: VERSIO,
        },
      ]);
      expect(
        await s.comAdmin("select n from participacio.comptadors where tipus = 'variant' and ambit = 'xarxa'"),
      ).toEqual([{ n: 1 }]);
    });
  });

  it("rebutja el que ja és a l'Atles, dites no públiques, pobles fora de la llista i textos no vàlids", async () => {
    await enTransaccio("atles_participacio", null, async (s) => {
      expect(await proposa(s, dita, textDita.toUpperCase())).toEqual([{ r: "ja-existeix" }]);
      expect(await proposa(s, ditaNoPublica, "Una forma nova de prova.")).toEqual([{ r: "no-trobada" }]);
      expect(await proposa(s, dita, "Una forma nova de prova.", 999_999_999)).toEqual([
        { r: "poble-invalid" },
      ]);
      expect(await proposa(s, dita, "Hola")).toEqual([{ r: "invalid" }]);
      expect(await proposa(s, dita, "Una forma\nde prova.")).toEqual([{ r: "invalid" }]);
      for (const invisible of ["\u200b", "\u00ad", "\u061c", "\u2028", "\u2029", "\u2060", "\u2064"])
        expect(await proposa(s, dita, `Una forma${invisible}de prova.`), invisible).toEqual([
          { r: "invalid" },
        ]);
      expect(await proposa(s, dita, "Una forma nova de prova.", null, false)).toEqual([{ r: "invalid" }]);
      expect(await proposa(s, dita, "Una forma nova de prova.", null, true, false)).toEqual([
        { r: "invalid" },
      ]);
      expect(await s.comAdmin("select count(*)::int as n from public.aportacions")).toEqual([{ n: 0 }]);
    });
  });

  it("la BD tampoc no accepta una aportació anònima sense edat o versió", async () => {
    await enTransaccio("service_role", null, async (s) => {
      for (const [edat, versio] of [
        [false, VERSIO],
        [true, null],
      ] as const)
        expect(
          await s.esperaError(
            `insert into public.aportacions (tipus, dita_id, text_proposat, estat, declara_14_anys, accepta_llicencia, versio_avis)
             values ('variant', $1, 'Una forma de prova.', 'pendent', $2, true, $3)`,
            [dita, edat, versio],
          ),
        ).toMatch(/aportacions_autoria/);
    });
  });
});

describe("moderació d'aportacions (aportacions_pendents i modera_aportacio)", () => {
  async function prepara(
    s: Sessio,
    base: string,
    textos: string[],
    poble: number | null = null,
  ): Promise<string[]> {
    await s.comAdmin(
      "insert into auth.users (id, email) values ($1, 'mod3@exemple.cat') on conflict do nothing",
      [MODERADORA],
    );
    await s.comAdmin(
      "insert into public.perfils (id, rol, declara_14_anys) values ($1, 'moderador', true) on conflict do nothing",
      [MODERADORA],
    );
    const ids: string[] = [];
    for (const text of textos) {
      const [fila] = await s.comAdmin<{ id: string }>(
        `insert into public.aportacions (tipus, dita_id, text_proposat, poblacio_id, capa, estat, declara_14_anys,
           accepta_llicencia, versio_avis)
         values ('variant', $1, $2, $3, case when $3::bigint is null then null else 'on_es_diu' end::public.capa_mapa,
           'pendent', true, true, $4) returning id`,
        [base, text, poble, VERSIO],
      );
      if (fila) ids.push(fila.id);
    }
    return ids;
  }

  it("anon no hi té accés", async () => {
    await enTransaccio("anon", null, async (s) => {
      expect(await s.esperaError("select * from public.aportacions_pendents()")).toMatch(PERMIS);
      expect(await s.esperaError("select * from public.modera_aportacio(1, 'accepta')")).toMatch(PERMIS);
      expect(await s.esperaError("select public.esborra_aportacio_a_peticio('Una forma')")).toMatch(PERMIS);
    });
    await enTransaccio("authenticated", "00000000-0000-4000-8000-0000000000c9", async (s) => {
      expect(await s.esperaError("select * from public.aportacions_pendents()")).toMatch(NOMES_MODERADORS);
    });
  });

  it("acceptar-la la publica com a variant de la forma principal, amb el poble i el registre", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const [id] = await prepara(s, variantExistent, ["Una variant acceptada de prova."], vic);
      const cua = await s.consulta<{ tipus: string; text_proposat: string; poble: string }>(
        "select tipus, text_proposat, poble from public.aportacions_pendents()",
      );
      expect(cua).toEqual([
        { tipus: "variant", text_proposat: "Una variant acceptada de prova.", poble: "Vic" },
      ]);
      expect(await s.consulta("select * from public.modera_aportacio($1, 'accepta')", [id])).toEqual([
        { resultat: "acceptada", dita_id: variantExistent },
      ]);
      const publicada = await s.comARol<{ id: string; tipus: string; principal_id: string; origen: string }>(
        "anon",
        "select id, tipus::text as tipus, principal_id, origen::text as origen from public.dites where text = 'Una variant acceptada de prova.'",
      );
      expect(publicada).toEqual([
        {
          id: expect.stringMatching(/^us-[0-9a-f]{12}$/) as unknown,
          tipus: "variant",
          principal_id: principal,
          origen: "usuari",
        },
      ]);
      expect(
        await s.comARol(
          "anon",
          "select capa::text as capa, origen::text as origen from public.dites_llocs where dita_id = $1",
          [publicada[0]?.id],
        ),
      ).toEqual([{ capa: "on_es_diu", origen: "usuari" }]);
      expect(
        await s.comAdmin(
          "select accio, usuari_id from public.registre_moderacio where taula = 'aportacions' and fila_id = $1",
          [id],
        ),
      ).toEqual([{ accio: "accepta", usuari_id: MODERADORA }]);
      expect(await s.consulta("select resultat from public.modera_aportacio($1, 'rebutja')", [id])).toEqual([
        { resultat: "ja-decidida" },
      ]);
    });
  });

  it("si mentrestant el text ja és a l'Atles, no es publica dos cops; rebutjar no publica res", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const [repetida, rebutjada] = await prepara(s, dita, [
        textDita + "!",
        "Una variant rebutjada de prova.",
      ]);
      expect(
        await s.consulta("select resultat from public.modera_aportacio($1, 'accepta')", [repetida]),
      ).toEqual([{ resultat: "ja-existeix" }]);
      expect(
        await s.consulta("select resultat from public.modera_aportacio($1, 'rebutja')", [rebutjada]),
      ).toEqual([{ resultat: "rebutjada" }]);
      expect(
        await s.comARol("anon", "select id from public.dites where text = 'Una variant rebutjada de prova.'"),
      ).toEqual([]);
      expect(await s.esperaError("select * from public.modera_aportacio($1, 'publica')", [repetida])).toMatch(
        /Decisió desconeguda/,
      );
    });
  });

  it("esborrament a petició pel text exacte (sense accents ni majúscules), sense deixar el text al registre", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const [id] = await prepara(s, dita, ["Una variant per esborrar, àvia."]);
      expect(
        await s.consulta("select public.esborra_aportacio_a_peticio('una variant per esborrar avia') as n"),
      ).toEqual([{ n: 1 }]);
      expect(
        await s.comAdmin("select count(*)::int as n from public.aportacions where id = $1", [id]),
      ).toEqual([{ n: 0 }]);
      expect(
        await s.comAdmin(
          "select accio, detall from public.registre_moderacio where taula = 'aportacions' and fila_id = $1",
          [id],
        ),
      ).toEqual([{ accio: "esborra_a_peticio", detall: null }]);
    });
  });

  it("esborrament a petició d'una variant JA ACCEPTADA: també la treu de la fitxa pública", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const [id] = await prepara(s, variantExistent, ["Una variant acceptada per esborrar, àvia."], vic);
      const [decisio] = await s.consulta<{ dita_id: string }>(
        "select dita_id from public.modera_aportacio($1, 'accepta')",
        [id],
      );
      const [publicada] = await s.comARol<{ id: string }>(
        "anon",
        "select id from public.dites where text = 'Una variant acceptada per esborrar, àvia.'",
      );
      expect(decisio?.dita_id).toBe(variantExistent);
      expect(publicada?.id).toMatch(/^us-[0-9a-f]{12}$/);

      expect(
        await s.consulta(
          "select public.esborra_aportacio_a_peticio('una variant acceptada per esborrar avia') as n",
        ),
      ).toEqual([{ n: 2 }]);

      expect(await s.comARol("anon", "select id from public.dites where id = $1", [publicada?.id])).toEqual(
        [],
      );
      expect(
        await s.comARol("anon", "select 1 from public.dites_llocs where dita_id = $1", [publicada?.id]),
      ).toEqual([]);
      expect(await s.comAdmin("select 1 from public.aportacions where id = $1", [id])).toEqual([]);
      expect(await s.comARol("anon", "select id from public.dites where id = $1", [variantExistent])).toEqual(
        [{ id: variantExistent }],
      );
      expect(
        await s.comAdmin(
          "select taula, accio, detall from public.registre_moderacio where fila_id = $1 and accio = 'esborra_a_peticio'",
          [publicada?.id],
        ),
      ).toEqual([{ taula: "dites", accio: "esborra_a_peticio", detall: null }]);
      expect(
        await s.consulta(
          "select public.esborra_aportacio_a_peticio('una variant acceptada per esborrar avia') as n",
        ),
      ).toEqual([{ n: 0 }]);
    });
  });

  it("esborrament a petició d'un refrany nou acceptat: les variants publicades que en penjaven es queden com a refranys", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      await prepara(s, dita, []);
      await s.comARol(
        "atles_participacio",
        "select participacio.proposa_refrany($1, null, true, true, $2, $3)",
        ["Refrany nou per esborrar, àvia.", VERSIO, XARXA],
      );
      const [refrany] = await s.comAdmin<{ id: string }>(
        "select id from public.aportacions where tipus = 'nova_dita'",
      );
      const [publicat] = await s.consulta<{ dita_id: string }>(
        "select dita_id from public.modera_aportacio($1, 'accepta')",
        [refrany?.id],
      );
      const [variant] = await prepara(s, publicat?.dita_id ?? "", ["Variant que penja del refrany nou."]);
      const [filla] = await s.consulta<{ dita_id: string }>(
        "select dita_id from public.modera_aportacio($1, 'accepta')",
        [variant],
      );
      const [fillaPublicada] = await s.comARol<{ id: string; principal_id: string }>(
        "anon",
        "select id, principal_id from public.dites where text = 'Variant que penja del refrany nou.'",
      );
      expect(filla?.dita_id).toBe(publicat?.dita_id);
      expect(fillaPublicada?.principal_id).toBe(publicat?.dita_id);
      const [pendent] = await prepara(s, publicat?.dita_id ?? "", ["Una altra variant encara pendent."]);

      expect(
        await s.consulta("select public.esborra_aportacio_a_peticio('refrany nou per esborrar avia') as n"),
      ).toEqual([{ n: 2 }]);

      expect(
        await s.comARol("anon", "select id from public.dites where id = $1", [publicat?.dita_id]),
      ).toEqual([]);
      expect(
        await s.comARol("anon", "select tipus::text as tipus, principal_id from public.dites where id = $1", [
          fillaPublicada?.id,
        ]),
      ).toEqual([{ tipus: "principal", principal_id: null }]);
      expect(await s.comAdmin("select 1 from public.aportacions where id = $1", [pendent])).toEqual([]);
    });
  });

  it("retenció: les pendents o rebutjades de més d'1 mes s'esborren", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const [vella, nova] = await prepara(s, dita, [
        "Una variant vella de prova.",
        "Una variant nova de prova.",
      ]);
      await s.comAdmin(
        "update public.aportacions set creat_el = now() - interval '1 month 1 day' where id = $1",
        [vella],
      );
      expect(await s.comAdmin("select participacio.purga_propostes() as n")).toEqual([{ n: 1 }]);
      expect(await s.comAdmin<{ id: string }>("select id from public.aportacions")).toEqual([{ id: nova }]);
    });
  });
});

describe("«Aporta un refrany nou» (participacio.proposa_refrany i moderació)", () => {
  const proposaRefrany = (s: Sessio, text: string, poble: number | null = null) =>
    s.consulta<{ r: string }>("select participacio.proposa_refrany($1, $2, true, true, $3, $4) as r", [
      text,
      poble,
      VERSIO,
      XARXA,
    ]);

  it("anon i authenticated no la poden executar", async () => {
    for (const rol of ["anon", "authenticated"] as const)
      await enTransaccio(rol, null, async (s) => {
        expect(
          await s.esperaError(
            "select participacio.proposa_refrany('xxxxx', null, true, true, '2026-12-15', 'x')",
          ),
        ).toMatch(PERMIS);
      });
  });

  it("entra pendent i sense dita de base; un de repetit no gasta quota; el que ja hi és no es desa", async () => {
    await enTransaccio("atles_participacio", null, async (s) => {
      expect(await proposaRefrany(s, "Refrany nou de prova per a l'Atles.", vic)).toEqual([{ r: "rebut" }]);
      expect(await proposaRefrany(s, "REFRANY NOU de prova per a l’Atles")).toEqual([{ r: "rebut" }]);
      expect(await proposaRefrany(s, textDita)).toEqual([{ r: "ja-existeix" }]);
      expect(await proposaRefrany(s, "Refrany nou de prova.", 999_999_999)).toEqual([{ r: "poble-invalid" }]);
      expect(await proposaRefrany(s, "Hola")).toEqual([{ r: "invalid" }]);
      for (const invisible of ["\u200b", "\u00ad", "\u061c", "\u2028", "\u2029", "\u2060", "\u2064"])
        expect(await proposaRefrany(s, `Un refrany${invisible}de prova.`), invisible).toEqual([
          { r: "invalid" },
        ]);
      expect(
        await s.comAdmin(
          "select tipus, dita_id, estat::text as estat, poblacio_id::int as poble from public.aportacions",
        ),
      ).toEqual([{ tipus: "nova_dita", dita_id: null, estat: "pendent", poble: vic }]);
      expect(
        await s.comAdmin(
          "select n from participacio.comptadors where tipus = 'refrany_nou' and ambit = 'xarxa'",
        ),
      ).toEqual([{ n: 1 }]);
    });
  });

  it("acceptar-lo el publica com a refrany principal de la comunitat amb el poble al mapa", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      await s.comAdmin("insert into auth.users (id, email) values ($1, 'mod3@exemple.cat')", [MODERADORA]);
      await s.comAdmin(
        "insert into public.perfils (id, rol, declara_14_anys) values ($1, 'moderador', true)",
        [MODERADORA],
      );
      expect(
        await s.comARol(
          "atles_participacio",
          "select participacio.proposa_refrany($1, $2, true, true, $3, $4) as r",
          ["Refrany acceptat de prova per a l'Atles.", vic, VERSIO, XARXA],
        ),
      ).toEqual([{ r: "rebut" }]);
      const [fila] = await s.comAdmin<{ id: string }>("select id from public.aportacions");
      const [decisio] = await s.consulta<{ resultat: string; dita_id: string }>(
        "select * from public.modera_aportacio($1, 'accepta')",
        [fila?.id],
      );
      expect(decisio?.resultat).toBe("acceptada");
      expect(decisio?.dita_id).toMatch(/^us-[0-9a-f]{12}$/);
      expect(
        await s.comARol(
          "anon",
          `select d.tipus::text as tipus, d.principal_id, d.origen::text as origen, l.capa::text as capa
             from public.dites d join public.dites_llocs l on l.dita_id = d.id where d.id = $1`,
          [decisio?.dita_id],
        ),
      ).toEqual([{ tipus: "principal", principal_id: null, origen: "usuari", capa: "on_es_diu" }]);
      expect(await s.comAdmin("select dita_id from public.aportacions")).toEqual([
        { dita_id: decisio?.dita_id },
      ]);
    });
  });
});
