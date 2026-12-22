import { beforeAll, describe, expect, it } from "vitest";
import { enTransaccio, pool } from "./suport";
import type { Sessio } from "./suport";

const XARXA = "c".repeat(64);
const VERSIO = "2026-12-15";
const MODERADORA = "00000000-0000-4000-8000-0000000000b1";
const USUARIA = "00000000-0000-4000-8000-0000000000b2";
const NOMES_MODERADORS = /Només els moderadors/;
const PERMIS = /permission denied/;

let dita = "";
let ditaNoPublica = "";
let vic = 0;
let noEsLloc = 0;

beforeAll(async () => {
  const { rows } = await pool.query<{ dita: string; no_publica: string; vic: string; no_lloc: string }>(
    `select (select id from public.dites where publica order by id limit 1) as dita,
            (select id from public.dites where not publica order by id limit 1) as no_publica,
            (select id from public.poblacions where slug = 'vic') as vic,
            (select id from public.poblacions where classificacio <> 'lloc' order by id limit 1) as no_lloc`,
  );
  const fila = rows[0];
  if (!fila?.dita || !fila.no_publica || !fila.vic || !fila.no_lloc)
    throw new Error("Calen dades importades (pnpm dades:importa).");
  dita = fila.dita;
  ditaNoPublica = fila.no_publica;
  vic = Number(fila.vic);
  noEsLloc = Number(fila.no_lloc);
});

const diu = (s: Sessio, d: string, poble: number | null, cessio = true, versio: string | null = VERSIO) =>
  s.consulta<{ r: string }>("select participacio.diu_tambe($1, $2, $3, $4, $5) as r", [
    d,
    poble,
    cessio,
    versio,
    XARXA,
  ]);

describe("«Jo també ho dic» (participacio.diu_tambe)", () => {
  it("anon i authenticated no la poden executar", async () => {
    for (const rol of ["anon", "authenticated"] as const) {
      await enTransaccio(rol, null, async (s) => {
        expect(await s.esperaError("select participacio.diu_tambe('x', 1, true, '2026-12-15', 'x')")).toMatch(
          PERMIS,
        );
      });
    }
  });

  it("entra pendent amb només el refrany, la població, la cessió i la versió (sense edat); no es veu en públic", async () => {
    await enTransaccio("atles_participacio", null, async (s) => {
      expect(await diu(s, dita, vic)).toEqual([{ r: "rebut" }]);
      const files = await s.comAdmin(
        `select estat, usuari_id, dispositiu_hash, cedeix_llicencia, versio_avis
           from public.jo_tambe_ho_dic where dita_id = $1 and poblacio_id = $2`,
        [dita, vic],
      );
      expect(files).toEqual([
        {
          estat: "pendent",
          usuari_id: null,
          dispositiu_hash: null,
          cedeix_llicencia: true,
          versio_avis: VERSIO,
        },
      ]);
      expect(await s.comARol("anon", "select * from public.llocs_comunitat($1)", [dita])).toEqual([]);
    });
  });

  it("rebutja dites no públiques, poblacions que no són a l'autocompletat i declaracions que falten", async () => {
    await enTransaccio("atles_participacio", null, async (s) => {
      expect(await diu(s, ditaNoPublica, vic)).toEqual([{ r: "no-trobada" }]);
      expect(await diu(s, dita, noEsLloc)).toEqual([{ r: "poble-invalid" }]);
      expect(await diu(s, dita, 999_999_999)).toEqual([{ r: "poble-invalid" }]);
      expect(await diu(s, dita, null)).toEqual([{ r: "invalid" }]);
      expect(await diu(s, dita, vic, false)).toEqual([{ r: "invalid" }]);
      expect(await diu(s, dita, vic, true, "ahir")).toEqual([{ r: "invalid" }]);
      expect(await s.comAdmin("select count(*)::int as n from public.jo_tambe_ho_dic")).toEqual([{ n: 0 }]);
    });
  });

  it("la BD tampoc no accepta una resposta anònima sense cessió o versió, i ja no té la columna de l'edat", async () => {
    await enTransaccio("service_role", null, async (s) => {
      for (const [cessio, versio] of [
        [false, VERSIO],
        [true, null],
      ] as const)
        expect(
          await s.esperaError(
            `insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, estat, cedeix_llicencia, versio_avis)
             values ($1, $2, 'pendent', $3, $4)`,
            [dita, vic, cessio, versio],
          ),
        ).toMatch(/jo_tambe_ho_dic_autoria/);
      expect(
        await s.comAdmin(
          `select count(*)::int as n from information_schema.columns
            where table_schema = 'public' and table_name = 'jo_tambe_ho_dic' and column_name = 'declara_14_anys'`,
        ),
      ).toEqual([{ n: 0 }]);
    });
  });

  it("aplica el límit diari per xarxa (limit_xarxa_dia) també a «Jo també ho dic»", async () => {
    await enTransaccio("atles_participacio", null, async (s) => {
      await s.comAdmin("update public.config_participacio set valor = 2 where clau = 'limit_xarxa_dia'");
      const resultats = [];
      for (let i = 0; i < 3; i++) resultats.push((await diu(s, dita, vic))[0]?.r);
      expect(resultats).toEqual(["rebut", "rebut", "limit"]);
    });
  });
});

describe("moderació de «Jo també ho dic» i mapa de la comunitat", () => {
  async function prepara(s: Sessio): Promise<string[]> {
    await s.comAdmin(
      "insert into auth.users (id, email) values ($1, 'mod2@exemple.cat'), ($2, 'usu2@exemple.cat')",
      [MODERADORA, USUARIA],
    );
    await s.comAdmin(
      "insert into public.perfils (id, rol, declara_14_anys) values ($1, 'moderador', true), ($2, 'usuari', true)",
      [MODERADORA, USUARIA],
    );
    const files = await s.comAdmin<{ id: string }>(
      `insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, estat, cedeix_llicencia, versio_avis)
       values ($1, $2, 'pendent', true, $3), ($1, $2, 'pendent', true, $3) returning id`,
      [dita, vic, VERSIO],
    );
    return files.map((f) => f.id);
  }

  it("anon i una persona sense rol de moderació no hi tenen accés", async () => {
    await enTransaccio("anon", null, async (s) => {
      expect(await s.esperaError("select * from public.jo_tambe_pendents()")).toMatch(PERMIS);
      expect(await s.esperaError("select * from public.modera_jo_tambe(1, 'accepta')")).toMatch(PERMIS);
    });
    await enTransaccio("authenticated", USUARIA, async (s) => {
      const [id] = await prepara(s);
      expect(await s.esperaError("select * from public.jo_tambe_pendents()")).toMatch(NOMES_MODERADORS);
      expect(await s.esperaError("select * from public.modera_jo_tambe($1, 'accepta')", [id])).toMatch(
        NOMES_MODERADORS,
      );
    });
  });

  it("acceptar-ne una la compta al mapa (llocs_comunitat) i queda al registre; rebutjar-ne una no", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const [primera, segona] = await prepara(s);
      const cua = await s.consulta<{ poble: string }>("select poble from public.jo_tambe_pendents()");
      expect(cua.map((c) => c.poble)).toEqual(["Vic", "Vic"]);
      expect(await s.consulta("select * from public.modera_jo_tambe($1, 'accepta')", [primera])).toEqual([
        { resultat: "acceptada", dita_id: dita },
      ]);
      expect(await s.consulta("select * from public.modera_jo_tambe($1, 'rebutja')", [segona])).toEqual([
        { resultat: "rebutjada", dita_id: dita },
      ]);
      expect(
        await s.consulta("select resultat from public.modera_jo_tambe($1, 'accepta')", [segona]),
      ).toEqual([{ resultat: "ja-decidida" }]);
      expect(await s.esperaError("select * from public.modera_jo_tambe($1, 'publica')", [primera])).toMatch(
        /Decisió desconeguda/,
      );
      expect(
        await s.comARol<{ slug: string; persones: number }>(
          "anon",
          "select slug, persones from public.llocs_comunitat($1)",
          [dita],
        ),
      ).toEqual([{ slug: "vic", persones: 1 }]);
      expect(
        await s.comAdmin(
          "select accio, usuari_id from public.registre_moderacio where taula = 'jo_tambe_ho_dic' order by fila_id",
        ),
      ).toEqual([
        { accio: "accepta", usuari_id: MODERADORA },
        { accio: "rebutja", usuari_id: MODERADORA },
      ]);
    });
  });

  it("retenció: les pendents o rebutjades de més d'1 mes s'esborren; les acceptades es queden", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const [primera, segona] = await prepara(s);
      await s.consulta("select * from public.modera_jo_tambe($1, 'accepta')", [primera]);
      await s.comAdmin(
        `update public.jo_tambe_ho_dic set creat_el = now() - interval '1 month 1 day' where id = any($1::bigint[])`,
        [[primera, segona]],
      );
      expect(await s.comAdmin("select propostes_caducades from participacio.estat_retencio()")).toEqual([
        { propostes_caducades: 1 },
      ]);
      expect(await s.comAdmin("select participacio.purga_propostes() as n")).toEqual([{ n: 1 }]);
      expect(
        await s.comAdmin<{ id: string }>(
          "select id from public.jo_tambe_ho_dic where id = any($1::bigint[])",
          [[primera, segona]],
        ),
      ).toEqual([{ id: primera }]);
    });
  });
});

describe("autocompletat de poblacions (cerca_poblacions)", () => {
  it("sense accents, pels àlies en altres llengües i amb els comodins escapats", async () => {
    await enTransaccio("anon", null, async (s) => {
      const noms = async (text: string) =>
        (await s.consulta<{ nom: string }>("select nom from public.cerca_poblacions($1)", [text])).map(
          (f) => f.nom,
        );
      expect((await noms("perpignan"))[0]).toBe("Perpinyà");
      expect((await noms("PERPINYA"))[0]).toBe("Perpinyà");
      expect((await noms("vic"))[0]).toBe("Vic");
      expect(await noms("v")).toEqual([]);
      expect(await noms("%%")).toEqual([]);
      expect(await noms("__")).toEqual([]);
      expect((await noms("vic")).length).toBeLessThanOrEqual(8);
    });
  });

  it("no hi surten les poblacions que no són «lloc»", async () => {
    await enTransaccio("anon", null, async (s) => {
      expect(await s.consulta("select * from public.cerca_poblacions('andorrans')")).toEqual([]);
    });
  });

  it("troba l'Alguer amb totes les formes i el distingeix clarament de s'Alguer (Palamós)", async () => {
    await enTransaccio("anon", null, async (s) => {
      const cerca = async (text: string) =>
        s.consulta<{ id: number; nom: string; comarca: string | null }>(
          "select id, nom, comarca from public.cerca_poblacions($1)",
          [text],
        );

      for (const consulta of ["l'Alguer", "L’Alguer", "Alguer", "Alghero"]) {
        const resultat = await cerca(consulta);
        expect(resultat[0]?.nom, `La cerca «${consulta}» ha de posar l'Alguer primer.`).toBe("l'Alguer");
        expect(resultat[0]?.comarca, `La cerca «${consulta}» ha de mostrar Sardenya.`).toBe("Sardenya");
      }

      const ambAlguer = await cerca("Alguer");
      const sAlguer = ambAlguer.find((r) => r.nom === "s'Alguer");
      expect(sAlguer?.comarca).toContain("Palamós");

      const resum = await s.consulta<{
        slug: string;
        nom_ca: string;
        territori: string;
        lat: number | null;
        lon: number | null;
        n_on_es_diu: number;
      }>(
        "select slug, nom_ca, territori, lat, lon, n_on_es_diu from public.v_poblacions_resum where slug = 'l-alguer'",
      );
      expect(resum).toHaveLength(1);
      expect(resum[0]?.nom_ca).toBe("l'Alguer");
      expect(resum[0]?.territori).toBe("l'Alguer");
      expect(resum[0]?.lat).toBeCloseTo(40.558, 2);
      expect(resum[0]?.lon).toBeCloseTo(8.3193, 2);
      expect(resum[0]?.n_on_es_diu).toBeGreaterThan(0);
    });
  });

  it("exclou totes les àrees dialectals de cerca_poblacions i troba Illes Balears per «Balears» i «Illes Balears»", async () => {
    await enTransaccio("anon", null, async (s) => {
      const areasAAutocompletat = await s.consulta<{ id: number }>(
        "select id from public.v_poblacions_autocompletat where tipus = 'area_dialectal'",
      );
      expect(areasAAutocompletat).toEqual([]);

      const noms = async (text: string) =>
        (await s.consulta<{ nom: string }>("select nom from public.cerca_poblacions($1)", [text])).map(
          (f) => f.nom,
        );

      const prohibits = new Set([
        "baleàric",
        "mallorquí",
        "menorquí",
        "rossellonès",
        "català oriental",
        "català occidental",
      ]);

      for (const q of [
        "balear",
        "mallorqu",
        "menorqu",
        "rossellon",
        "catala",
        "catala oriental",
        "catala occidental",
      ]) {
        const res = await noms(q);
        for (const nom of res) {
          expect(prohibits.has(nom), `La cerca «${q}» no hauria de retornar l'àrea dialectal «${nom}».`).toBe(
            false,
          );
        }
      }

      expect(await noms("Balears")).toContain("Illes Balears");
      expect((await noms("Illes Balears"))[0]).toBe("Illes Balears");
      expect((await noms("Mallorca"))[0]).toBe("Mallorca");
      expect((await noms("Menorca"))[0]).toBe("Menorca");
      expect(await noms("Rosselló")).toContain("Rosselló");
    });
  });

  it("conserva les dites dels 4 parlars als seus llocs reals sense duplicats i retira els parlars de v_poblacions_resum", async () => {
    await enTransaccio("anon", null, async (s) => {
      const retirats = await s.consulta<{ slug: string }>(
        "select slug from public.v_poblacions_resum where slug in ('balearic', 'mallorqui', 'menorqui', 'rossellones')",
      );
      expect(retirats).toEqual([]);

      const ditesEnRetirats = await s.comAdmin<{ n: string }>(
        `select count(*) as n
         from public.dites_llocs dl
         join public.poblacions p on p.id = dl.poblacio_id
         where p.id_font in ('ll-balearic', 'll-mallorqui', 'll-menorqui', 'll-rossellones')`,
      );
      expect(ditesEnRetirats[0]?.n).toBe("0");

      const totals = await s.comAdmin<{ id_font: string; n: string }>(
        `select p.id_font, count(dl.id) as n
         from public.poblacions p
         left join public.dites_llocs dl on dl.poblacio_id = p.id
         where p.id_font in (
           'll-illesbalears', 'll-mallorca', 'll-menorca', 'll-rossello',
           'll-catalaoccidental', 'll-catalaoriental'
         )
         group by p.id_font`,
      );
      const perId = new Map(totals.map((r) => [r.id_font, Number(r.n)]));
      expect(perId.get("ll-illesbalears")).toBeGreaterThanOrEqual(31);
      expect(perId.get("ll-mallorca")).toBeGreaterThanOrEqual(168);
      expect(perId.get("ll-menorca")).toBeGreaterThanOrEqual(105);
      expect(perId.get("ll-rossello")).toBeGreaterThanOrEqual(10);
      expect(perId.get("ll-catalaoccidental")).toBeGreaterThanOrEqual(11);
      expect(perId.get("ll-catalaoriental")).toBeGreaterThanOrEqual(15);
    });
  });
});
