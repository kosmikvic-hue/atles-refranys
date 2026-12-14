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

const FUNCIONS_DEL_ROL = [
  "participacio.estat_retencio()",
  "participacio.proposa_significat(text,text,boolean,text)",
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

const proposa = (s: Sessio, dita: string, text: string, xarxa = XARXA_A, edat = true) =>
  s
    .consulta<{ r: string }>("select participacio.proposa_significat($1, $2, $3, $4) as r", [
      dita,
      text,
      edat,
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
          await s.esperaError(`select participacio.proposa_significat('x', 'y', true, '${XARXA_A}')`),
        ).toMatch(PERMIS);
      });
    }
  });

  it("entra sempre pendent, sense identificadors de persona, i no es veu en públic", async () => {
    await comRol(async (s) => {
      expect(await proposa(s, ditaPublica, "Vol dir que cal tenir paciència amb tot.")).toBe("rebut");
      const files = await s.comAdmin(
        `select estat, origen, autor_id, dispositiu_hash, declara_14_anys from public.explicacions where dita_id = $1`,
        [ditaPublica],
      );
      expect(files).toEqual([
        { estat: "pendent", origen: "usuari", autor_id: null, dispositiu_hash: null, declara_14_anys: true },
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
      expect(await proposa(s, ditaPublica, "Un significat qualsevol de prova.", XARXA_A, false)).toBe(
        "invalid",
      );
      expect(await proposa(s, ditaPublica, "Curt.")).toBe("invalid");
      expect(await proposa(s, ditaPublica, "x".repeat(601))).toBe("invalid");
      await s.comAdmin(`insert into auth.users (id, email) values ($1, 'mod@exemple.cat')`, [MODERADORA]);
      await s.comAdmin(`insert into public.perfils (id, rol, declara_14_anys) values ($1, 'admin', true)`, [
        MODERADORA,
      ]);
      await s.comAdmin(
        `insert into public.explicacions (dita_id, significat, origen, estat, revisat_per, declara_14_anys)
         values ($1, 'Significat aprovat de prova.', 'usuari', 'aprovada', $2, true)`,
        [ditaPublica, MODERADORA],
      );
      expect(await proposa(s, ditaPublica, "Un altre significat de prova.")).toBe("ja-te-significat");
    });
  });

  it("la base de dades també impedeix desar-ne una de la comunitat sense els 14 anys", async () => {
    await enTransaccio("service_role", null, async (s) => {
      expect(
        await s.esperaError(
          `insert into public.explicacions (dita_id, significat, origen, estat) values ($1, 'Significat sense edat declarada.', 'usuari', 'pendent')`,
          [ditaPublica],
        ),
      ).toMatch(/explicacions_usuari_valida/);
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
        { comptadors_antics: 1, sals_antigues: 1 },
      ]);
      await s.consulta("select participacio.purga_xarxa()");
      expect(await s.consulta("select * from participacio.estat_retencio()")).toEqual([
        { comptadors_antics: 0, sals_antigues: 0 },
      ]);
    });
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
              "select participacio.proposa_significat($1, $2, true, $3) as r",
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
      `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys)
       values ($1, 'Primera proposta de significat.', 'usuari', 'pendent', true),
              ($1, 'Segona proposta de significat.', 'usuari', 'pendent', true)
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

describe("noms públics dels llocs", () => {
  const ARTICLE_INICIAL = /^(?:(?:el|la|els|les|es|sa|ses|so|lo|los|las|na|en) |[lsn]['’])/;
  const NOMS_OFICIALS_PENDENTS_DEL_CURADOR: Readonly<Record<string, string>> = {
    andorrans: "nucli de Wikidata sense dites; nom de la font",
    càmping: "nucli de l'ICV sense dites; nom de la font",
  };

  it("cap nom públic de lloc no comença amb minúscula (llevat de l'article)", async () => {
    const { rows } = await pool.query<{ nom: string; slug: string; tipus: string }>(
      `select nom_public as nom, slug, tipus::text from public.poblacions where nom_public ~ '^[[:lower:]]' order by 1`,
    );
    const errors = rows
      .filter((r) => !ARTICLE_INICIAL.test(r.nom))
      .filter((r) => !(r.nom in NOMS_OFICIALS_PENDENTS_DEL_CURADOR))
      .map((r) => `${r.nom} (${r.tipus}, /lloc/${r.slug})`);
    expect(
      errors,
      "Aquests llocs surten amb minúscula inicial. Corregeix el nom al CSV de dades/font (i SHA256SUMS) i fes una migració de dades com supabase/migrations/20261214200100_noms_arees_dialectals.sql; el Curador de Continguts ho ha de validar.",
    ).toEqual([]);
  });

  it("les excepcions encara existeixen i encara comencen amb minúscula (si no, treu-les de la llista)", async () => {
    const { rows } = await pool.query<{ nom: string }>(
      "select nom_public as nom from public.poblacions where nom_public = any($1)",
      [Object.keys(NOMS_OFICIALS_PENDENTS_DEL_CURADOR)],
    );
    expect(rows.map((r) => r.nom).sort()).toEqual(Object.keys(NOMS_OFICIALS_PENDENTS_DEL_CURADOR).sort());
  });
});
