import { resolve } from "node:path";
import { llegeixCsv } from "@/importacio/csv";
import { afterAll, describe, expect, it } from "vitest";
import { enTransaccio, pool } from "./suport";
import type { Sessio } from "./suport";

const AUTORA = "00000000-0000-4000-8000-00000000000a";
const ALTRA = "00000000-0000-4000-8000-00000000000b";
const GESTORA = "00000000-0000-4000-8000-00000000000c";
const MENOR = "00000000-0000-4000-8000-00000000000d";

const CARPETA = resolve("dades/font");

afterAll(async () => {
  await pool.end();
});

async function preparaUsuaris(s: Sessio): Promise<{ dita: string; poblacio: number }> {
  await s.comAdmin(
    `insert into auth.users (id, email) values ($1, 'a@exemple.cat'), ($2, 'b@exemple.cat'), ($3, 'g@exemple.cat'), ($4, 'm@exemple.cat')`,
    [AUTORA, ALTRA, GESTORA, MENOR],
  );
  await s.comAdmin(
    `insert into public.perfils (id, rol, declara_14_anys) values ($1, 'usuari', true), ($2, 'usuari', true), ($3, 'moderador', true), ($4, 'usuari', false)`,
    [AUTORA, ALTRA, GESTORA, MENOR],
  );
  const [dita] = await s.comAdmin<{ id: string }>(
    `select id from public.dites where estat = 'publicada' order by id limit 1`,
  );
  const [poblacio] = await s.comAdmin<{ id: string }>(
    `select id from public.poblacions where slug = 'manresa'`,
  );
  if (!dita || !poblacio) throw new Error("Calen dades importades (pnpm dades:importa).");
  return { dita: dita.id, poblacio: Number(poblacio.id) };
}

const PERMIS = /permission denied|row-level security/;

describe("RLS a totes les taules", () => {
  it("cap taula de public no queda sense RLS", async () => {
    const { rows } = await pool.query<{ taula: string }>(
      `select c.relname as taula from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity`,
    );
    expect(
      rows.map((r) => r.taula),
      "Activa l'RLS a la migració (alter table … enable row level security)",
    ).toEqual([]);
  });

  it("anon i authenticated no poden executar funcions que no s'han concedit expressament", async () => {
    const { rows } = await pool.query<{ funcio: string }>(
      `select p.proname as funcio from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
       order by 1`,
    );
    expect(rows.map((r) => r.funcio)).toEqual([
      "cerca_dites",
      "cerca_poblacions",
      "dita_del_dia",
      "llocs_comunitat",
      "normalitza",
      "recompte_jo_tambe",
    ]);
  });
});

describe("anon (visitant sense sessió)", () => {
  it("llegeix les dites publicades i no les pendents", async () => {
    await enTransaccio("anon", null, async (s) => {
      await s.comAdmin(
        `insert into public.dites (id, text, text_norm, origen, estat) values ('us-prova-pendent', 'Dita pendent de prova.', 'ditapendentdeprova', 'usuari', 'pendent')`,
      );
      const publicades = await s.consulta<{ n: string }>(`select count(*) as n from public.dites`);
      const totals = await s.comAdmin<{ n: string }>(`select count(*) as n from public.dites where publica`);
      expect(publicades[0]?.n).toBe(totals[0]?.n);
      expect(await s.consulta(`select id from public.dites where id = 'us-prova-pendent'`)).toEqual([]);
    });
  });

  it("no veu els llocs en revisió", async () => {
    await enTransaccio("anon", null, async (s) => {
      const visibles = await s.consulta<{ n: string }>(
        `select count(*) as n from public.dites_llocs where estat <> 'aprovada'`,
      );
      expect(visibles[0]?.n).toBe("0");
    });
  });

  it("no pot escriure directament enlloc", async () => {
    await enTransaccio("anon", null, async (s) => {
      const { dita, poblacio } = await preparaUsuaris(s);
      for (const sql of [
        `insert into public.dites (id, text, text_norm, origen) values ('us-x', 'x', 'x', 'usuari')`,
        `insert into public.aportacions (tipus, text_proposat, dispositiu_hash, accepta_llicencia) values ('nova_dita', 'x', 'h', true)`,
        `insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, dispositiu_hash) values ('${dita}', ${poblacio}, 'h')`,
        `insert into public.explicacions (dita_id, significat, origen, dispositiu_hash, estat) values ('${dita}', 'x', 'usuari', 'h', 'pendent')`,
        `update public.dites set text = 'canviat' where id = '${dita}'`,
        `delete from public.poblacions where id = ${poblacio}`,
        `update public.config_participacio set valor = 999`,
      ]) {
        expect(await s.esperaError(sql)).toMatch(PERMIS);
      }
    });
  });

  it("no llegeix dades personals ni de moderació", async () => {
    await enTransaccio("anon", null, async (s) => {
      for (const taula of [
        "aportacions",
        "perfils",
        "jo_tambe_ho_dic",
        "subscripcions_butlleti",
        "config_participacio",
        "registre_moderacio",
      ]) {
        expect(await s.esperaError(`select * from public.${taula}`)).toMatch(PERMIS);
      }
    });
  });

  it("veu el recompte del «Jo també ho dic» però no qui ho ha dit", async () => {
    await enTransaccio("anon", null, async (s) => {
      const { dita, poblacio } = await preparaUsuaris(s);
      await s.comAdmin(
        `insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, dispositiu_hash, pes) values ($1, $2, 'hash-1', 0.5), ($1, $2, 'hash-2', 0.5)`,
        [dita, poblacio],
      );
      const recompte = await s.consulta<{ poblacio_id: string; persones: number }>(
        `select * from public.recompte_jo_tambe($1)`,
        [dita],
      );
      expect(recompte).toEqual([{ poblacio_id: String(poblacio), persones: 2 }]);
    });
  });

  it("no pot comprovar els límits de participació (només el servidor)", async () => {
    await enTransaccio("anon", null, async (s) => {
      expect(await s.esperaError(`select public.dins_limit_diari('h', 'jo_tambe')`)).toMatch(PERMIS);
    });
  });
});

describe("refranys despectius (decisió de Daniel, 7-12-2026: no es publiquen)", () => {
  it("es conserven a la base de dades amb la marca i el motiu d'exclusió", async () => {
    const { rows } = await pool.query<{ n: string; sense_motiu: string; sense_nivell: string }>(
      `select count(*) as n, count(*) filter (where exclosa_motiu is null) as sense_motiu,
              count(*) filter (where despectiu_nivell is null) as sense_nivell
       from public.dites where despectiu`,
    );
    const marcades = llegeixCsv(CARPETA, "dites_v3.csv").filter((f) => f["despectiu"] === "sí").length;
    expect(marcades).toBeGreaterThan(0);
    expect(rows[0]).toEqual({ n: String(marcades), sense_motiu: "0", sense_nivell: "0" });
  });

  it("anon no en veu cap: ni a la taula, ni a la cerca, ni als llocs, ni a les categories", async () => {
    await enTransaccio("anon", null, async (s) => {
      const despectius = await s.comAdmin<{ id: string; text: string }>(
        `select id, text from public.dites where despectiu`,
      );
      const ids = despectius.map((d) => d.id);
      expect(await s.consulta(`select id from public.dites where id = any($1)`, [ids])).toEqual([]);
      expect(
        await s.consulta(`select dita_id from public.dites_llocs where dita_id = any($1)`, [ids]),
      ).toEqual([]);
      expect(
        await s.consulta(`select dita_id from public.dites_categories where dita_id = any($1)`, [ids]),
      ).toEqual([]);
      expect(
        await s.consulta(`select dita_id from public.dites_atribucions where dita_id = any($1)`, [ids]),
      ).toEqual([]);
      for (const d of despectius) {
        const trobades = await s.consulta<{ id: string }>(
          `select id from public.cerca_dites($1, null, 200)`,
          [d.text],
        );
        expect(trobades.map((t) => t.id)).not.toContain(d.id);
      }
    });
  });

  it("el gestor els continua veient per poder-los revisar", async () => {
    await enTransaccio("authenticated", GESTORA, async (s) => {
      await preparaUsuaris(s);
      const [fila] = await s.consulta<{ n: string }>(
        `select count(*) as n from public.dites where despectiu`,
      );
      const marcades = llegeixCsv(CARPETA, "dites_v3.csv").filter((f) => f["despectiu"] === "sí").length;
      expect(fila?.n).toBe(String(marcades));
    });
  });
});

describe("authenticated (persona amb sessió, fase 3)", () => {
  it("veu només les seves aportacions pendents (la participació no està activa fins a la fita 2: B1)", async () => {
    await enTransaccio("authenticated", AUTORA, async (s) => {
      await preparaUsuaris(s);
      await s.comAdmin(
        `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'De l''altra persona.', $1, true)`,
        [ALTRA],
      );
      await s.comAdmin(
        `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'Meva.', $1, true)`,
        [AUTORA],
      );
      const visibles = await s.consulta<{ text_proposat: string }>(
        `select text_proposat from public.aportacions`,
      );
      expect(visibles.map((v) => v.text_proposat)).toEqual(["Meva."]);
    });
  });

  it("no pot aportar en nom d'una altra persona, ni ja aprovat, ni sense cedir la llicència", async () => {
    await enTransaccio("authenticated", AUTORA, async (s) => {
      await preparaUsuaris(s);
      expect(
        await s.esperaError(
          `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'x', $1, true)`,
          [ALTRA],
        ),
      ).toMatch(PERMIS);
      expect(
        await s.esperaError(
          `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia, estat) values ('nova_dita', 'x', $1, true, 'aprovada')`,
          [AUTORA],
        ),
      ).toMatch(PERMIS);
      expect(
        await s.esperaError(
          `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'x', $1, false)`,
          [AUTORA],
        ),
      ).toMatch(PERMIS);
    });
  });

  it("sense declarar que té 14 anys o més no pot participar", async () => {
    await enTransaccio("authenticated", MENOR, async (s) => {
      const { dita, poblacio } = await preparaUsuaris(s);
      expect(
        await s.esperaError(
          `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'x', $1, true)`,
          [MENOR],
        ),
      ).toMatch(PERMIS);
      expect(
        await s.esperaError(
          `insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, usuari_id) values ($1, $2, $3)`,
          [dita, poblacio, MENOR],
        ),
      ).toMatch(PERMIS);
    });
  });

  it("una variant ha d'anar enllaçada a la dita original", async () => {
    await enTransaccio("authenticated", AUTORA, async (s) => {
      await preparaUsuaris(s);
      expect(
        await s.esperaError(
          `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('variant', 'x', $1, true)`,
          [AUTORA],
        ),
      ).toMatch(PERMIS);
      expect(
        await s.esperaError(
          `insert into public.dites (id, text, text_norm, tipus, origen) values ('prova-variant', 'x', 'x', 'variant', 'usuari')`,
        ),
      ).toMatch(PERMIS);
    });
  });

  it("no es pot donar a si mateixa el rol de gestora", async () => {
    await enTransaccio("authenticated", AUTORA, async (s) => {
      await preparaUsuaris(s);
      expect(await s.esperaError(`update public.perfils set rol = 'admin' where id = $1`, [AUTORA])).toMatch(
        PERMIS,
      );
      expect(
        await s.esperaError(`update public.perfils set nom_visible = 'Anna' where id = $1`, [AUTORA]),
      ).toMatch(PERMIS);
    });
  });

  it("no veu la configuració ni el butlletí", async () => {
    await enTransaccio("authenticated", AUTORA, async (s) => {
      await preparaUsuaris(s);
      expect(await s.consulta(`select * from public.config_participacio`)).toEqual([]);
      expect(await s.consulta(`select * from public.subscripcions_butlleti`)).toEqual([]);
    });
  });
});

describe("gestor (moderador o admin)", () => {
  it("veu totes les aportacions, però no les pot aprovar mentre la participació no estigui activa (B1)", async () => {
    await enTransaccio("authenticated", GESTORA, async (s) => {
      await preparaUsuaris(s);
      await s.comAdmin(
        `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'Una dita.', $1, true)`,
        [AUTORA],
      );
      await s.comAdmin(
        `insert into public.aportacions (tipus, text_proposat, dispositiu_hash, accepta_llicencia) values ('nova_dita', 'Dues dites.', 'hash-anonim', true)`,
      );
      const totes = await s.consulta<{ text_proposat: string }>(
        `select text_proposat from public.aportacions order by id`,
      );
      expect(totes.map((a) => a.text_proposat)).toEqual(["Una dita.", "Dues dites."]);
      expect(
        await s.esperaError(
          `update public.aportacions set estat = 'aprovada', revisat_per = $1, revisat_el = now()`,
          [GESTORA],
        ),
      ).toMatch(PERMIS);
    });
  });

  it("veu els límits de participació, però no els pot canviar (B1-bis: el gestor de la fita 2 escriurà pel servidor)", async () => {
    await enTransaccio("authenticated", GESTORA, async (s) => {
      await preparaUsuaris(s);
      const limits = await s.consulta<{ clau: string; valor: number }>(
        `select clau, valor from public.config_participacio order by clau`,
      );
      expect(limits).toEqual([
        { clau: "limit_explicacions_dia", valor: 5 },
        { clau: "limit_global_dia", valor: 300 },
        { clau: "limit_jo_tambe_dia", valor: 10 },
        { clau: "limit_panell_xarxa_dia", valor: 5 },
        { clau: "limit_refranys_nous_dia", valor: 5 },
        { clau: "limit_xarxa_dia", valor: 20 },
        { clau: "termini_propostes_mesos", valor: 1 },
      ]);
      expect(
        await s.esperaError(
          `update public.config_participacio set valor = 3 where clau = 'limit_jo_tambe_dia'`,
        ),
      ).toMatch(PERMIS);
    });
  });

  it("una persona sense rol de gestora no pot aprovar aportacions", async () => {
    await enTransaccio("authenticated", AUTORA, async (s) => {
      await preparaUsuaris(s);
      await s.comAdmin(
        `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'Meva.', $1, true)`,
        [AUTORA],
      );
      expect(await s.esperaError(`update public.aportacions set estat = 'aprovada' returning id`)).toMatch(
        PERMIS,
      );
    });
  });
});

describe("service_role (servidor) i límits per dispositiu i dia", () => {
  it("aplica el límit configurable del «Jo també ho dic»", async () => {
    await enTransaccio("service_role", null, async (s) => {
      const { poblacio } = await preparaUsuaris(s);
      await s.comAdmin(`update public.config_participacio set valor = 2 where clau = 'limit_jo_tambe_dia'`);
      const dites = await s.consulta<{ id: string }>(`select id from public.dites order by id limit 3`);
      const dins = async () =>
        (
          await s.consulta<{ dins: boolean }>(`select public.dins_limit_diari('disp-1', 'jo_tambe') as dins`)
        )[0]?.dins;
      expect(await dins()).toBe(true);
      for (const d of dites.slice(0, 2)) {
        await s.consulta(
          `insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, dispositiu_hash, pes) values ($1, $2, 'disp-1', 0.5)`,
          [d.id, poblacio],
        );
      }
      expect(await dins()).toBe(false);
      expect(
        (
          await s.consulta<{ dins: boolean }>(`select public.dins_limit_diari('disp-2', 'jo_tambe') as dins`)
        )[0]?.dins,
      ).toBe(true);
    });
  });

  it("aplica els límits de refranys nous i d'explicacions", async () => {
    await enTransaccio("service_role", null, async (s) => {
      const { dita } = await preparaUsuaris(s);
      await s.comAdmin(
        `update public.config_participacio set valor = 1 where clau in ('limit_refranys_nous_dia', 'limit_explicacions_dia')`,
      );
      await s.consulta(
        `insert into public.aportacions (tipus, text_proposat, dispositiu_hash, turnstile_ok, accepta_llicencia) values ('nova_dita', 'Nova.', 'disp-3', true, true)`,
      );
      await s.consulta(
        `insert into public.explicacions (dita_id, significat, origen, dispositiu_hash, estat, declara_14_anys, cedeix_llicencia, versio_avis) values ($1, 'Significat de prova prou llarg.', 'usuari', 'disp-3', 'pendent', true, true, '2026-12-14')`,
        [dita],
      );
      const fila = await s.consulta<{ refranys: boolean; explicacions: boolean }>(
        `select public.dins_limit_diari('disp-3', 'refrany_nou') as refranys, public.dins_limit_diari('disp-3', 'explicacio') as explicacions`,
      );
      expect(fila).toEqual([{ refranys: false, explicacions: false }]);
      expect(await s.esperaError(`select public.dins_limit_diari('disp-3', 'inventat')`)).toMatch(
        /desconegut/,
      );
    });
  });

  it("una dita variant sempre té la dita original", async () => {
    await enTransaccio("service_role", null, async (s) => {
      expect(
        await s.esperaError(
          `insert into public.dites (id, text, text_norm, tipus, origen) values ('us-variant', 'x', 'xvariant', 'variant', 'usuari')`,
        ),
      ).toMatch(/check constraint/);
    });
  });

  it("el butlletí exigeix un consentiment explícit i separat", async () => {
    await enTransaccio("service_role", null, async (s) => {
      expect(
        await s.esperaError(
          `insert into public.subscripcions_butlleti (correu, consentiment, versio_text_consentiment) values ('a@exemple.cat', false, 'v1')`,
        ),
      ).toMatch(/check constraint/);
      await s.consulta(
        `insert into public.subscripcions_butlleti (correu, consentiment, versio_text_consentiment) values ('a@exemple.cat', true, 'v1')`,
      );
    });
  });
});
