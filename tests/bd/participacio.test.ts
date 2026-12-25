import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { enTransaccio, pool } from "./suport";
import type { Sessio } from "./suport";

const URL_PARTICIPACIO = process.env["DATABASE_URL_PARTICIPACIO"] ?? "";
if (!URL_PARTICIPACIO)
  throw new Error("Falta DATABASE_URL_PARTICIPACIO: executeu pnpm local:entorn i carregueu .env.local.");

const ROL = "atles_participacio";
const XARXA_A = "a".repeat(64);
const XARXA_B = "b".repeat(64);
const MODERADORA = "00000000-0000-4000-8000-0000000000a1";
const USUARIA = "00000000-0000-4000-8000-0000000000a2";
const PERMIS = /permission denied/;
const NOMES_MODERADORS = /Només els moderadors/;

const VERSIO = "2026-12-14";
const FUNCIONS_DEL_ROL = [
  "participacio.consumeix_enllac_panell(text)",
  "participacio.diu_tambe(text,bigint,boolean,text,text)",
  "participacio.estat_retencio()",
  "participacio.proposa_refrany(text,bigint,boolean,boolean,text,text)",
  "participacio.proposa_significat(text,text,boolean,boolean,text,text)",
  "participacio.proposa_variant(text,text,bigint,boolean,boolean,text,text)",
  "participacio.purga_xarxa()",
  "participacio.sal_xarxa()",
];

let ditaPublica = "";
let ditaNoPublica = "";

beforeAll(async () => {
  const { rows } = await pool.query<{ publica: string; no_publica: string }>(
    `select (select id from public.dites where publica order by id limit 1) as publica,
            (select id from public.dites where not publica order by id limit 1) as no_publica`,
  );
  ditaPublica = rows[0]?.publica ?? "";
  ditaNoPublica = rows[0]?.no_publica ?? "";
  if (!ditaPublica || !ditaNoPublica) throw new Error("Calen dades importades (pnpm dades:importa).");
});

afterAll(async () => {
  await pool.end();
});

interface Declaracions {
  edat?: boolean;
  llicencia?: boolean;
  versio?: string | null;
}

const proposa = (s: Sessio, dita: string, text: string, xarxa = XARXA_A, d: Declaracions = {}) =>
  s
    .consulta<{ r: string }>("select participacio.proposa_significat($1, $2, $3, $4, $5, $6) as r", [
      dita,
      text,
      d.edat ?? true,
      d.llicencia ?? true,
      d.versio === undefined ? VERSIO : d.versio,
      xarxa,
    ])
    .then((files) => files[0]?.r);

async function comRol(prova: (s: Sessio) => Promise<void>): Promise<void> {
  await enTransaccio("service_role", null, async (s) => {
    await prova({ ...s, consulta: (sql, params) => s.comARol(ROL, sql, params) });
  });
}

async function comRolDirecte<T>(fes: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: URL_PARTICIPACIO });
  await client.connect();
  try {
    return await fes(client);
  } finally {
    await client.end();
  }
}

describe("criteri 1: rol limitat atles_participacio", () => {
  it("no és superusuari, no salta l'RLS i no hereta cap rol", async () => {
    const { rows } = await pool.query<{
      rolsuper: boolean;
      rolbypassrls: boolean;
      rolinherit: boolean;
      membres: string;
    }>(
      `select rolsuper, rolbypassrls, rolinherit,
              (select count(*) from pg_auth_members m where m.member = r.oid)::text as membres
       from pg_roles r where rolname = $1`,
      [ROL],
    );
    expect(rows).toEqual([{ rolsuper: false, rolbypassrls: false, rolinherit: false, membres: "0" }]);
  });

  it("té 0 privilegis de taula, columna i seqüència a public i a participacio", async () => {
    const { rows } = await pool.query<{ objecte: string }>(
      `select n.nspname || '.' || c.relname as objecte
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname in ('public', 'participacio') and c.relkind in ('r', 'p', 'v', 'm', 'S')
         and (
           (c.relkind <> 'S' and (has_table_privilege($1, c.oid, 'select') or has_table_privilege($1, c.oid, 'insert')
             or has_table_privilege($1, c.oid, 'update') or has_table_privilege($1, c.oid, 'delete')
             or has_table_privilege($1, c.oid, 'truncate') or has_any_column_privilege($1, c.oid, 'select, insert, update')))
           or (c.relkind = 'S' and has_sequence_privilege($1, c.oid, 'usage, select, update'))
         )`,
      [ROL],
    );
    expect(
      rows.map((r) => r.objecte),
      "El rol del servidor només pot executar les funcions participacio.*: treu el grant de la taula (criteri de seguretat 1).",
    ).toEqual([]);
  });

  it("només pot executar la llista blanca de funcions", async () => {
    const { rows } = await pool.query<{ funcio: string }>(
      `select p.oid::regprocedure::text as funcio from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'participacio') and has_function_privilege($1, p.oid, 'execute')
       order by 1`,
      [ROL],
    );
    expect(
      rows.map((r) => r.funcio),
      "Una funció nova queda executable pel rol limitat: revoca-la (revoke all on function … from public) o afegeix-la a la llista blanca amb el vistiplau del Director de Seguretat.",
    ).toEqual(FUNCIONS_DEL_ROL);
  });

  it("anon i authenticated no veuen l'esquema participacio", async () => {
    const { rows } = await pool.query<{ rol: string; us: boolean }>(
      `select r as rol, has_schema_privilege(r, 'participacio', 'usage') as us from unnest(array['anon', 'authenticated']) r`,
    );
    expect(rows.every((r) => !r.us)).toBe(true);
  });

  it("totes les funcions security definer noves tenen search_path buit", async () => {
    const { rows } = await pool.query<{ funcio: string }>(
      `select p.oid::regprocedure::text as funcio from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'participacio') and p.prosecdef
         and not coalesce(p.proconfig, '{}') @> array['search_path=""']`,
    );
    expect(
      rows.map((r) => r.funcio),
      "Afegeix «set search_path = ''» a la funció security definer.",
    ).toEqual([]);
  });
});

describe("criteri 2: doble pany", () => {
  it("public no té cap política d'escriptura (insert, update, delete ni all)", async () => {
    const { rows } = await pool.query<{ politica: string }>(
      `select tablename || '.' || policyname as politica from pg_policies
       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')`,
    );
    expect(
      rows.map((r) => r.politica),
      "Les escriptures passen per funcions del servidor. No creïs polítiques d'escriptura a public sense una decisió escrita del Director de Seguretat.",
    ).toEqual([]);
  });

  it("totes les taules de participacio tenen l'RLS activada", async () => {
    const { rows } = await pool.query<{ taula: string }>(
      `select c.relname as taula from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'participacio' and c.relkind in ('r', 'p') and not c.relrowsecurity`,
    );
    expect(rows.map((r) => r.taula)).toEqual([]);
  });
});

describe("«Aporta el significat» (participacio.proposa_significat)", () => {
  it("anon i authenticated no la poden executar", async () => {
    for (const rol of ["anon", "authenticated"] as const) {
      await enTransaccio(rol, null, async (s) => {
        expect(
          await s.esperaError(
            `select participacio.proposa_significat('x', 'y', true, true, '${VERSIO}', '${XARXA_A}')`,
          ),
        ).toMatch(PERMIS);
      });
    }
  });

  it("entra sempre pendent, sense identificadors de persona, i no es veu en públic", async () => {
    await comRol(async (s) => {
      expect(await proposa(s, ditaPublica, "Vol dir que cal tenir paciència amb tot.")).toBe("rebut");
      const files = await s.comAdmin(
        `select estat, origen, autor_id, dispositiu_hash, declara_14_anys, cedeix_llicencia, versio_avis
           from public.explicacions where dita_id = $1`,
        [ditaPublica],
      );
      expect(files).toEqual([
        {
          estat: "pendent",
          origen: "usuari",
          autor_id: null,
          dispositiu_hash: null,
          declara_14_anys: true,
          cedeix_llicencia: true,
          versio_avis: VERSIO,
        },
      ]);
      expect(
        await s.comARol("anon", `select id from public.explicacions where dita_id = $1`, [ditaPublica]),
      ).toEqual([]);
    });
  });

  it("un text repetit (amb majúscules o accents diferents) no crea una segona fila ni gasta quota", async () => {
    await comRol(async (s) => {
      expect(await proposa(s, ditaPublica, "Vol dir que cal tenir paciència amb tot.")).toBe("rebut");
      expect(await proposa(s, ditaPublica, "VOL DIR QUE CAL TENIR PACIENCIA AMB TOT.")).toBe("rebut");
      const [n] = await s.comAdmin<{ n: string; quota: number }>(
        `select (select count(*) from public.explicacions where dita_id = $1)::text as n,
                (select n from participacio.comptadors where ambit = 'global' and tipus = 'explicacio') as quota`,
        [ditaPublica],
      );
      expect(n).toEqual({ n: "1", quota: 1 });
    });
  });

  it("rebutja dites no públiques, dites amb significat aprovat, l'edat no declarada i textos fora de mida", async () => {
    await comRol(async (s) => {
      expect(await proposa(s, ditaNoPublica, "Un significat qualsevol de prova.")).toBe("no-trobada");
      for (const d of [{ edat: false }, { llicencia: false }, { versio: null }, { versio: "14-12-2026" }])
        expect(
          await proposa(s, ditaPublica, "Un significat qualsevol de prova.", XARXA_A, d),
          JSON.stringify(d),
        ).toBe("invalid");
      expect(await proposa(s, ditaPublica, "Curt.")).toBe("invalid");
      expect(await proposa(s, ditaPublica, "x".repeat(1201))).toBe("invalid");
      await s.comAdmin(`insert into auth.users (id, email) values ($1, 'mod@exemple.cat')`, [MODERADORA]);
      await s.comAdmin(`insert into public.perfils (id, rol, declara_14_anys) values ($1, 'admin', true)`, [
        MODERADORA,
      ]);
      await s.comAdmin(
        `insert into public.explicacions (dita_id, significat, origen, estat, revisat_per, revisat_el, declara_14_anys, cedeix_llicencia, versio_avis)
         values ($1, 'Significat aprovat de prova.', 'usuari', 'aprovada', $2, now(), true, true, '2026-12-14')`,
        [ditaPublica, MODERADORA],
      );
      expect(await proposa(s, ditaPublica, "Un altre significat de prova.")).toBe("ja-te-significat");
    });
  });

  it("la base de dades també impedeix desar-ne una de la comunitat sense els 14 anys o sense la cessió", async () => {
    await enTransaccio("service_role", null, async (s) => {
      for (const [edat, llicencia, versio] of [
        [false, true, VERSIO],
        [true, false, VERSIO],
        [true, true, null],
      ] as const)
        expect(
          await s.esperaError(
            `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis)
             values ($1, 'Significat sense declaracions.', 'usuari', 'pendent', $2, $3, $4)`,
            [ditaPublica, edat, llicencia, versio],
          ),
        ).toMatch(/explicacions_usuari_valida/);
    });
  });

  const INVISIBLES = [
    "\u0001",
    "\u0009",
    "\u000b",
    "\u001f",
    "\u007f",
    "\u200b",
    "\u200c",
    "\u200d",
    "\u200e",
    "\u200f",
    "\u202a",
    "\u202b",
    "\u202c",
    "\u202d",
    "\u202e",
    "\u2066",
    "\u2067",
    "\u2068",
    "\u2069",
    "\ufeff",
    "\u00ad",
    "\u061c",
    "\u2028",
    "\u2029",
    "\u2060",
    "\u2061",
    "\u2062",
    "\u2063",
    "\u2064",
  ];

  it.each(INVISIBLES.map((c) => [c.codePointAt(0)?.toString(16).padStart(4, "0") ?? "", c]))(
    "U+%s: ni la funció ni la taula accepten el caràcter invisible o bidireccional",
    async (_codi, caracter) => {
      await comRol(async (s) => {
        expect(await proposa(s, ditaPublica, `Vol dir que cal${caracter} paciència sempre.`)).toBe("invalid");
      });
      await enTransaccio("service_role", null, async (s) => {
        expect(
          await s.esperaError(
            `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis)
             values ($1, $2, 'usuari', 'pendent', true, true, $3)`,
            [ditaPublica, `Vol dir que cal${caracter} paciència sempre.`, VERSIO],
          ),
        ).toMatch(/explicacions_usuari_sense_invisibles/);
      });
    },
  );

  it("el salt de línia sí que s'accepta", async () => {
    await comRol(async (s) => {
      expect(await proposa(s, ditaPublica, "Vol dir que cal paciència.\nI constància.")).toBe("rebut");
    });
  });

  it("aplica el límit per xarxa i el topall global, i una xarxa plena no gasta la quota global", async () => {
    await comRol(async (s) => {
      await s.comAdmin(`update public.config_participacio set valor = 2 where clau = 'limit_xarxa_dia'`);
      await s.comAdmin(`update public.config_participacio set valor = 3 where clau = 'limit_global_dia'`);
      const dites = await s.comAdmin<{ id: string }>(
        `select id from public.dites d where publica and not exists (select 1 from public.explicacions e where e.dita_id = d.id) order by id limit 5`,
      );
      const ids = dites.map((d) => d.id);
      expect(await proposa(s, ids[0] ?? "", "Primer significat de la xarxa A.")).toBe("rebut");
      expect(await proposa(s, ids[1] ?? "", "Segon significat de la xarxa A.")).toBe("rebut");
      expect(await proposa(s, ids[2] ?? "", "Tercer significat de la xarxa A.")).toBe("limit");
      const [global] = await s.comAdmin<{ n: number }>(
        `select n from participacio.comptadors where ambit = 'global' and tipus = 'explicacio'`,
      );
      expect(global?.n, "La fallada de la xarxa ha de desfer l'increment global.").toBe(2);
      expect(await proposa(s, ids[3] ?? "", "Primer significat de la xarxa B.", XARXA_B)).toBe("rebut");
      expect(await proposa(s, ids[4] ?? "", "Segon significat de la xarxa B.", XARXA_B)).toBe("limit");
    });
  });

  it("la sal de xarxa és aleatòria, de 32 bytes i la mateixa tot el dia", async () => {
    await comRol(async (s) => {
      const [a] = await s.consulta<{ sal: Buffer }>("select participacio.sal_xarxa() as sal");
      const [b] = await s.consulta<{ sal: Buffer }>("select participacio.sal_xarxa() as sal");
      expect(a?.sal.length).toBe(32);
      expect(a?.sal.equals(b?.sal ?? Buffer.alloc(0))).toBe(true);
    });
  });

  it("retenció: els comptadors de xarxa i les sals de fa més de 2 dies s'esborren", async () => {
    await comRol(async (s) => {
      await s.comAdmin(
        `insert into participacio.sals_diaries (dia, sal) values (participacio.avui() - 3, extensions.gen_random_bytes(32))`,
      );
      await s.comAdmin(
        `insert into participacio.comptadors (dia, tipus, ambit, clau, n) values (participacio.avui() - 3, 'explicacio', 'xarxa', $1, 4)`,
        [XARXA_A],
      );
      expect(await s.consulta("select * from participacio.estat_retencio()")).toEqual([
        { comptadors_antics: 1, sals_antigues: 1, propostes_caducades: 0, moderadors_caducats: 0 },
      ]);
      await s.consulta("select participacio.purga_xarxa()");
      expect(await s.consulta("select * from participacio.estat_retencio()")).toEqual([
        { comptadors_antics: 0, sals_antigues: 0, propostes_caducades: 0, moderadors_caducats: 0 },
      ]);
    });
  });

  it("retenció: les propostes pendents o rebutjades de més d'1 mes (decisió de Daniel, 15-12-2026) s'esborren", async () => {
    await comRol(async (s) => {
      const [termini] = await s.comAdmin<{ valor: number; descripcio: string }>(
        "select valor, descripcio from public.config_participacio where clau = 'termini_propostes_mesos'",
      );
      expect(termini?.valor).toBe(1);
      expect(termini?.descripcio).toMatch(/^Decidit per Daniel/);
      await s.comAdmin(`insert into auth.users (id, email) values ($1, 'mod@exemple.cat')`, [MODERADORA]);
      await s.comAdmin(`insert into public.perfils (id, rol, declara_14_anys) values ($1, 'admin', true)`, [
        MODERADORA,
      ]);
      const dites = await s.comAdmin<{ id: string }>(
        `select id from public.dites d where publica and not exists (select 1 from public.explicacions e where e.dita_id = d.id) order by id limit 4`,
      );
      const [velPendent, velRebutjada, velAprovada, recent] = dites.map((d) => d.id);
      const insereix = (dita: string | undefined, estat: string, mesos: number, text: string) =>
        s.comAdmin(
          `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis, revisat_per, revisat_el, creat_el)
           values ($1, $2, 'usuari', $3, true, true, $4, $5, $7, now() - make_interval(months => $6))`,
          [
            dita,
            text,
            estat,
            VERSIO,
            estat === "pendent" ? null : MODERADORA,
            mesos,
            estat === "pendent" ? null : new Date(),
          ],
        );
      await insereix(velPendent, "pendent", 2, "Proposta pendent de fa dos mesos.");
      await insereix(velRebutjada, "rebutjada", 2, "Proposta rebutjada de fa dos mesos.");
      await insereix(velAprovada, "aprovada", 2, "Proposta aprovada de fa dos mesos.");
      await insereix(recent, "pendent", 0, "Proposta pendent d'avui mateix.");
      await s.comAdmin(
        "update public.config_participacio set valor = 3 where clau = 'termini_propostes_mesos'",
      );
      expect(await s.comAdmin("select participacio.purga_propostes() as n")).toEqual([{ n: 0 }]);
      await s.comAdmin(
        "update public.config_participacio set valor = 1 where clau = 'termini_propostes_mesos'",
      );
      expect(await s.consulta("select propostes_caducades from participacio.estat_retencio()")).toEqual([
        { propostes_caducades: 2 },
      ]);
      expect(await s.comAdmin("select participacio.purga_propostes() as n")).toEqual([{ n: 2 }]);
      const quedan = await s.comAdmin<{ dita_id: string }>(
        "select dita_id from public.explicacions where dita_id = any($1) order by dita_id",
        [dites.map((d) => d.id)],
      );
      expect(quedan.map((q) => q.dita_id)).toEqual([velAprovada, recent].sort());
      expect(await s.consulta("select * from participacio.estat_retencio()")).toEqual([
        { comptadors_antics: 0, sals_antigues: 0, propostes_caducades: 0, moderadors_caducats: 0 },
      ]);
    });
  });

  it("el rol limitat no pot purgar propostes ni canviar el termini", async () => {
    await enTransaccio(ROL, null, async (s) => {
      expect(await s.esperaError("select participacio.purga_propostes()")).toMatch(PERMIS);
      expect(
        await s.esperaError(
          "update public.config_participacio set valor = 1 where clau = 'termini_propostes_mesos'",
        ),
      ).toMatch(PERMIS);
    });
  });

  it("quota dels enllaços del panell: només per xarxa, sense cap topall global", async () => {
    await comRol(async (s) => {
      await s.comAdmin(
        "update public.config_participacio set valor = 2 where clau = 'limit_panell_xarxa_dia'",
      );
      expect(
        await s.comAdmin("select clau from public.config_participacio where clau like 'limit_panell%'"),
      ).toEqual([{ clau: "limit_panell_xarxa_dia" }]);
      const consumeix = async (xarxa: string) =>
        (await s.consulta<{ r: boolean }>("select participacio.consumeix_enllac_panell($1) as r", [xarxa]))[0]
          ?.r;
      expect([await consumeix(XARXA_A), await consumeix(XARXA_A), await consumeix(XARXA_A)]).toEqual([
        true,
        true,
        false,
      ]);
      expect([await consumeix(XARXA_B), await consumeix(XARXA_B), await consumeix(XARXA_B)]).toEqual([
        true,
        true,
        false,
      ]);
      expect(
        await s.comAdmin(
          "select count(*)::int as n from participacio.comptadors where tipus = 'panell' and ambit = 'global'",
        ),
      ).toEqual([{ n: 0 }]);
    });
    await enTransaccio(ROL, null, async (s) => {
      expect(await s.esperaError("select participacio.consumeix_enllac_panell('no-hash')")).toMatch(
        /hash de xarxa/,
      );
    });
  });

  it("els registres d'error no copien els paràmetres del rol limitat", async () => {
    const [fila] = await pool
      .query<{ setconfig: string[] }>(
        "select setconfig from pg_db_role_setting where setrole = 'atles_participacio'::regrole and setdatabase = 0",
      )
      .then((r) => r.rows);
    expect(fila?.setconfig).toContain("log_parameter_max_length_on_error=0");
  });

  it("si hi ha pg_cron, la purga és programada cada hora i cada dia", async () => {
    const { rows } = await pool.query("select 1 from pg_extension where extname = 'pg_cron'");
    if (rows.length === 0) return;
    const feines = await pool.query<{ jobname: string; schedule: string; command: string }>(
      "select jobname, schedule, command from cron.job where jobname like 'atles-%' order by jobname",
    );
    expect(feines.rows).toEqual([
      {
        jobname: "atles-purga-moderadors",
        schedule: "27 3 * * *",
        command: "select participacio.purga_moderadors()",
      },
      {
        jobname: "atles-purga-propostes",
        schedule: "17 3 * * *",
        command: "select participacio.purga_propostes()",
      },
      { jobname: "atles-purga-xarxa", schedule: "7 * * * *", command: "select participacio.purga_xarxa()" },
    ]);
  });
});

describe("concurrència (connexions reals del rol limitat)", () => {
  it("15 enviaments simultanis amb un límit de 10 per xarxa: n'entren exactament 10", async () => {
    const xarxa = "c".repeat(64);
    const { rows } = await pool.query<{ id: string }>(
      `select id from public.dites d where publica and not exists (select 1 from public.explicacions e where e.dita_id = d.id) order by id desc limit 15`,
    );
    await pool.query(`update public.config_participacio set valor = 10 where clau = 'limit_xarxa_dia'`);
    try {
      const resultats = await Promise.all(
        rows.map((d, i) =>
          comRolDirecte(async (c) => {
            const r = await c.query<{ r: string }>(
              "select participacio.proposa_significat($1, $2, true, true, '2026-12-14', $3) as r",
              [d.id, `Significat concurrent número ${String(i)} de prova.`, xarxa],
            );
            return r.rows[0]?.r;
          }),
        ),
      );
      expect(resultats.filter((r) => r === "rebut")).toHaveLength(10);
      expect(resultats.filter((r) => r === "limit")).toHaveLength(5);
    } finally {
      await pool.query(
        `delete from public.explicacions where significat like 'Significat concurrent número %'`,
      );
      await pool.query(`delete from participacio.comptadors where clau in ($1, 'tots')`, [xarxa]);
      await pool.query(`update public.config_participacio set valor = 20 where clau = 'limit_xarxa_dia'`);
    }
  });
});

describe("moderació (explicacions_pendents i modera_explicacio)", () => {
  async function prepara(s: Sessio): Promise<{ pendents: string[] }> {
    await s.comAdmin(
      `insert into auth.users (id, email) values ($1, 'mod@exemple.cat'), ($2, 'usu@exemple.cat')`,
      [MODERADORA, USUARIA],
    );
    await s.comAdmin(
      `insert into public.perfils (id, rol, declara_14_anys) values ($1, 'moderador', true), ($2, 'usuari', true)`,
      [MODERADORA, USUARIA],
    );
    const files = await s.comAdmin<{ id: string }>(
      `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis)
       values ($1, 'Primera proposta de significat.', 'usuari', 'pendent', true, true, '2026-12-14'),
              ($1, 'Segona proposta de significat.', 'usuari', 'pendent', true, true, '2026-12-14')
       returning id`,
      [ditaPublica],
    );
    return { pendents: files.map((f) => f.id) };
  }

  it("anon no pot ni veure la cua ni decidir", async () => {
    await enTransaccio("anon", null, async (s) => {
      expect(await s.esperaError("select * from public.explicacions_pendents()")).toMatch(PERMIS);
      expect(await s.esperaError("select * from public.modera_explicacio(1, 'accepta')")).toMatch(PERMIS);
    });
  });

  it("una persona registrada sense rol de moderació no hi té accés", async () => {
    await enTransaccio("authenticated", USUARIA, async (s) => {
      const { pendents } = await prepara(s);
      expect(await s.esperaError("select * from public.explicacions_pendents()")).toMatch(NOMES_MODERADORS);
      expect(
        await s.esperaError("select * from public.modera_explicacio($1, 'accepta')", [pendents[0]]),
      ).toMatch(NOMES_MODERADORS);
    });
  });

  it("la moderadora veu la cua, accepta una proposta, la publica i queda al registre", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const { pendents } = await prepara(s);
      const cua = await s.consulta<{ id: string; significat: string }>(
        "select id, significat from public.explicacions_pendents()",
      );
      expect(cua.map((c) => c.significat)).toEqual([
        "Primera proposta de significat.",
        "Segona proposta de significat.",
      ]);
      expect(
        await s.consulta("select * from public.modera_explicacio($1, 'accepta')", [pendents[0]]),
      ).toEqual([{ resultat: "acceptada", dita_id: ditaPublica }]);
      expect(
        await s.consulta("select * from public.modera_explicacio($1, 'accepta')", [pendents[1]]),
      ).toEqual([{ resultat: "ja-te-significat", dita_id: ditaPublica }]);
      expect(
        await s.consulta("select * from public.modera_explicacio($1, 'rebutja')", [pendents[0]]),
      ).toEqual([{ resultat: "ja-decidida", dita_id: ditaPublica }]);
      const [fila] = await s.comAdmin<{ estat: string; revisat_per: string }>(
        "select estat, revisat_per from public.explicacions where id = $1",
        [pendents[0]],
      );
      expect(fila).toEqual({ estat: "aprovada", revisat_per: MODERADORA });
      const registre = await s.comAdmin<{ accio: string; usuari_id: string }>(
        "select accio, usuari_id from public.registre_moderacio where taula = 'explicacions' and fila_id = $1",
        [pendents[0]],
      );
      expect(registre).toEqual([{ accio: "accepta", usuari_id: MODERADORA }]);
      expect(
        await s.comARol<{ significat: string }>(
          "anon",
          "select significat from public.explicacions where dita_id = $1",
          [ditaPublica],
        ),
      ).toEqual([{ significat: "Primera proposta de significat." }]);
    });
  });

  it("rebutjar no publica res i una decisió desconeguda falla", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const { pendents } = await prepara(s);
      expect(
        await s.consulta("select resultat from public.modera_explicacio($1, 'rebutja')", [pendents[1]]),
      ).toEqual([{ resultat: "rebutjada" }]);
      expect(
        await s.esperaError("select * from public.modera_explicacio($1, 'publica')", [pendents[0]]),
      ).toMatch(/Decisió desconeguda/);
      expect(await s.consulta("select id from public.explicacions_pendents()")).toEqual([
        { id: pendents[0] },
      ]);
    });
  });
});

describe("esborrament a petició i baixa de persones moderadores (tercera tanda)", () => {
  const TEXT_APROVAT = "Vol dir que no cal córrer massa.";
  const TEXT_PENDENT = "Primera proposta de significat.";

  async function prepara(s: Sessio): Promise<{ aprovada: string; pendent: string }> {
    await s.comAdmin(
      `insert into auth.users (id, email) values ($1, 'mod@exemple.cat'), ($2, 'usu@exemple.cat')`,
      [MODERADORA, USUARIA],
    );
    await s.comAdmin(
      `insert into public.perfils (id, rol, declara_14_anys) values ($1, 'moderador', true), ($2, 'usuari', true)`,
      [MODERADORA, USUARIA],
    );
    const [aprovada] = await s.comAdmin<{ id: string }>(
      `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis, revisat_per, revisat_el)
       values ($1, $2, 'usuari', 'aprovada', true, true, '2026-12-14', $3, now()) returning id`,
      [ditaPublica, TEXT_APROVAT, MODERADORA],
    );
    const [pendent] = await s.comAdmin<{ id: string }>(
      `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis)
       values ($1, $2, 'usuari', 'pendent', true, true, '2026-12-14') returning id`,
      [ditaPublica, TEXT_PENDENT],
    );
    return { aprovada: aprovada?.id ?? "", pendent: pendent?.id ?? "" };
  }

  const esborra = (s: Sessio, text: string, dita = ditaPublica) =>
    s
      .consulta<{ n: number }>("select public.esborra_explicacio_a_peticio($1, $2) as n", [dita, text])
      .then((files) => files[0]?.n);

  it("anon, el rol limitat i una persona sense rol de moderació no hi poden", async () => {
    await enTransaccio("anon", null, async (s) => {
      expect(await s.esperaError("select public.esborra_explicacio_a_peticio('x', 'y')")).toMatch(PERMIS);
    });
    await enTransaccio(ROL, null, async (s) => {
      expect(await s.esperaError("select public.esborra_explicacio_a_peticio('x', 'y')")).toMatch(PERMIS);
    });
    await enTransaccio("authenticated", USUARIA, async (s) => {
      const { pendent } = await prepara(s);
      expect(
        await s.esperaError("select public.esborra_explicacio_a_peticio($1, $2)", [
          ditaPublica,
          TEXT_PENDENT,
        ]),
      ).toMatch(/Només les persones moderadores/);
      expect(await s.comAdmin("select id from public.explicacions where id = $1", [pendent])).toHaveLength(1);
    });
  });

  it("la moderadora esborra la proposta pel text exacte (sense accents ni majúscules) i al registre no en queda el text", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const { aprovada, pendent } = await prepara(s);
      expect(await esborra(s, "  VOL DIR QUE NO CAL CORRER MASSA. ")).toBe(1);
      expect(
        await s.comAdmin("select id from public.explicacions where id in ($1, $2)", [aprovada, pendent]),
      ).toEqual([{ id: pendent }]);
      const registre = await s.comAdmin<{
        accio: string;
        fila_id: string;
        usuari_id: string;
        detall: unknown;
      }>(
        "select accio, fila_id, usuari_id, detall from public.registre_moderacio where accio = 'esborra_a_peticio'",
      );
      expect(registre).toEqual([
        {
          accio: "esborra_a_peticio",
          fila_id: aprovada,
          usuari_id: MODERADORA,
          detall: { dita_id: ditaPublica },
        },
      ]);
      expect(JSON.stringify(registre)).not.toMatch(/córrer|correr/i);
    });
  });

  it("un text que no coincideix no esborra res, i un text massa curt o buit falla", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const { pendent } = await prepara(s);
      expect(await esborra(s, "Aquest text no existeix a cap proposta.")).toBe(0);
      expect(await esborra(s, TEXT_PENDENT, ditaNoPublica)).toBe(0);
      expect(
        await s.esperaError("select public.esborra_explicacio_a_peticio($1, 'curt')", [ditaPublica]),
      ).toMatch(/refrany i el text exacte/);
      expect(
        await s.esperaError("select public.esborra_explicacio_a_peticio($1, null)", [ditaPublica]),
      ).toMatch(/refrany i el text exacte/);
      expect(await s.comAdmin("select id from public.explicacions where id = $1", [pendent])).toHaveLength(1);
    });
  });

  it("l'administració de la base de dades (SQL editor: sessió de postgres, sense rol ni claims) també pot, i queda al registre sense persona", async () => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      const { rows } = await client.query<{ id: string }>(
        `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis)
         values ($1, $2, 'usuari', 'pendent', true, true, '2026-12-14') returning id`,
        [ditaPublica, TEXT_PENDENT],
      );
      const id = rows[0]?.id ?? "";
      const esborrades = await client.query<{ n: number }>(
        "select public.esborra_explicacio_a_peticio($1, $2) as n",
        [ditaPublica, TEXT_PENDENT],
      );
      expect(esborrades.rows).toEqual([{ n: 1 }]);
      const registre = await client.query(
        "select usuari_id, detall from public.registre_moderacio where accio = 'esborra_a_peticio' and fila_id = $1",
        [id],
      );
      expect(registre.rows).toEqual([{ usuari_id: null, detall: { dita_id: ditaPublica } }]);
    } finally {
      await client.query("rollback");
      client.release();
    }
  });

  it("donar de baixa una persona moderadora conserva la decisió i el registre, i anonimitza l'identificador", async () => {
    await enTransaccio("authenticated", MODERADORA, async (s) => {
      const { aprovada, pendent } = await prepara(s);
      await s.consulta("select resultat from public.modera_explicacio($1, 'rebutja')", [pendent]);
      expect(await s.comAdmin("select usuari_id from public.registre_moderacio")).toEqual([
        { usuari_id: MODERADORA },
      ]);
      await s.comAdmin("delete from auth.users where id = $1", [MODERADORA]);
      expect(
        await s.comAdmin(
          "select id, estat::text as estat, revisat_per, revisat_el is not null as revisada from public.explicacions where id in ($1, $2) order by id",
          [aprovada, pendent],
        ),
      ).toEqual(
        [
          { id: aprovada, estat: "aprovada", revisat_per: null, revisada: true },
          { id: pendent, estat: "rebutjada", revisat_per: null, revisada: true },
        ].sort((a, b) => Number(a.id) - Number(b.id)),
      );
      expect(await s.comAdmin("select accio, usuari_id from public.registre_moderacio")).toEqual([
        { accio: "rebutja", usuari_id: null },
      ]);
    });
  });
});

describe("noms públics dels llocs (criteri del Curador, 14-12-2026)", () => {
  const ARTICLE_INICIAL = /^(?:(?:el|la|els|les|es|sa|ses|so|lo|los|las|na|en) |[lsn]['’])/;

  it("els llocs comencen amb majúscula o amb article; les àrees dialectals es desen en minúscula", async () => {
    const { rows } = await pool.query<{ nom: string; slug: string; tipus: string }>(
      `select nom_public as nom, slug, tipus::text from public.poblacions
        where classificacio = 'lloc' and tipus <> 'area_dialectal' and nom_public ~ '^[[:lower:]]' order by 1`,
    );
    const errors = rows
      .filter((r) => !ARTICLE_INICIAL.test(r.nom))
      .map((r) => `${r.nom} (${r.tipus}, /lloc/${r.slug})`);
    expect(
      errors,
      "Aquests llocs comencen amb minúscula. Si és un error de la font, corregeix-lo al CSV de dades/font (i SHA256SUMS); si no és un lloc o cal verificar-lo, classifica'l a dades/font/poblacions_classificacio.csv. Ho decideix el Curador de Continguts.",
    ).toEqual([]);
  });

  it("les àrees dialectals es desen en minúscula: la majúscula és de presentació (nomPresentat)", async () => {
    const { rows } = await pool.query<{ nom: string }>(
      "select nom_public as nom from public.poblacions where tipus = 'area_dialectal' and nom_public !~ '^[[:lower:]]'",
    );
    expect(
      rows.map((r) => r.nom),
      "No posis majúscula a la BD: fes servir nomPresentat (src/domini/llocs.ts).",
    ).toEqual([]);
  });

  it("«andorrans» no és un lloc i «càmping» està per verificar: cap dels dos surt a l'autocompletat; el gentilici tampoc al mapa", async () => {
    const { rows: classificats } = await pool.query<{ id_font: string; nom: string; classificacio: string }>(
      "select id_font, nom_public as nom, classificacio from public.poblacions where classificacio <> 'lloc' order by id_font",
    );
    expect(classificats).toEqual([
      { id_font: "ll-balearic", nom: "baleàric", classificacio: "no_es_lloc" },
      { id_font: "ll-mallorqui", nom: "mallorquí", classificacio: "no_es_lloc" },
      { id_font: "ll-menorqui", nom: "menorquí", classificacio: "no_es_lloc" },
      { id_font: "ll-rossellones", nom: "rossellonès", classificacio: "no_es_lloc" },
      { id_font: "pob-3e8d6f80f6", nom: "andorrans", classificacio: "no_es_lloc" },
      { id_font: "pob-67352990b3", nom: "càmping", classificacio: "per_verificar" },
    ]);
    await enTransaccio("anon", null, async (s) => {
      expect(
        await s.consulta(
          "select nom_ca from public.v_poblacions_autocompletat where nom_ca in ('andorrans', 'càmping')",
        ),
      ).toEqual([]);
      expect(
        await s.consulta("select nom_ca from public.v_poblacions_resum where nom_ca = 'andorrans'"),
      ).toEqual([]);
      const [n] = await s.consulta<{ n: number }>(
        "select count(*)::int as n from public.v_poblacions_autocompletat",
      );
      expect(n?.n).toBeGreaterThan(100);
    });
  });
});
