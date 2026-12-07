import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { llegeixCsv } from "@/importacio/csv";
import { enTransaccio, pool } from "./suport";
import type { Sessio } from "./suport";

const USUARI = "00000000-0000-4000-8000-0000000000e1";
const GESTORA = "00000000-0000-4000-8000-0000000000e2";
const PERMIS = /permission denied/;

afterAll(async () => {
  await pool.end();
});

async function prepara(s: Sessio): Promise<void> {
  await s.comAdmin(`insert into auth.users (id) values ($1), ($2)`, [USUARI, GESTORA]);
  await s.comAdmin(
    `insert into public.perfils (id, rol, declara_14_anys) values ($1, 'usuari', true), ($2, 'admin', true)`,
    [USUARI, GESTORA],
  );
}

const TAULES_PARTICIPACIO = ["perfils", "jo_tambe_ho_dic", "aportacions", "explicacions"] as const;

describe("B1: la participació no està activa fins a la fita 2", () => {
  it.each(TAULES_PARTICIPACIO)(
    "authenticated no té cap permís d'escriptura a %s (ni l'usuari ni el gestor)",
    async (taula) => {
      const { rows } = await pool.query<{ privilegi: string }>(
        `select privilege_type as privilegi from information_schema.table_privileges
         where table_schema = 'public' and table_name = $1 and grantee = 'authenticated'
           and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
         union
         select privilege_type from information_schema.column_privileges
         where table_schema = 'public' and table_name = $1 and grantee = 'authenticated'
           and privilege_type in ('INSERT', 'UPDATE')`,
        [taula],
      );
      expect(
        rows,
        `authenticated pot escriure a ${taula}. Retira-li insert/update/delete amb una migració (revisió P1, B1); a la fita 2 els vots entraran com a «pendent».`,
      ).toEqual([]);
    },
  );

  it("authenticated no pot inserir a les taules de participació", async () => {
    await enTransaccio("authenticated", USUARI, async (s) => {
      await prepara(s);
      const [dita] = await s.comAdmin<{ id: string }>(`select id from public.dites where publica limit 1`);
      const intents = [
        `insert into public.perfils (id) values ('${USUARI}')`,
        `insert into public.jo_tambe_ho_dic (dita_id, usuari_id, estat) values ('${dita?.id ?? ""}', '${USUARI}', 'aprovada')`,
        `insert into public.aportacions (tipus, text_proposat, autor_id, accepta_llicencia) values ('nova_dita', 'x', '${USUARI}', true)`,
        `insert into public.explicacions (dita_id, significat, origen, autor_id) values ('${dita?.id ?? ""}', 'x', 'usuari', '${USUARI}')`,
      ];
      for (const sql of intents) expect(await s.esperaError(sql), sql).toMatch(PERMIS);
    });
  });
});

describe("A1: explicacions (anon i authenticated, mateix criteri de columnes)", () => {
  const ROLS = ["anon", "authenticated"] as const;
  const PRIVADES = ["autor_id", "dispositiu_hash", "revisat_per"] as const;
  const PUBLIQUES = `id, dita_id, significat, exemple_us, origen, model_ia, fonts_verificacio, estat,
    revisat_el, llicencia, versio, creat_el`;

  describe.each(ROLS)("%s", (rol) => {
    const uid = rol === "authenticated" ? USUARI : null;

    it.each(PRIVADES)("no pot llegir %s", async (columna) => {
      await enTransaccio(rol, uid, async (s) => {
        expect(
          await s.esperaError(`select ${columna} from public.explicacions`),
          `${rol} pot llegir ${columna} de les explicacions. Retira-li el SELECT de tota la taula i dona-li només les 12 columnes públiques (revisió P1, A1).`,
        ).toMatch(PERMIS);
      });
    });

    it("no pot fer select *", async () => {
      await enTransaccio(rol, uid, async (s) => {
        expect(await s.esperaError(`select * from public.explicacions`)).toMatch(PERMIS);
      });
    });

    it("pot llegir les columnes públiques", async () => {
      await enTransaccio(rol, uid, async (s) => {
        await expect(s.consulta(`select ${PUBLIQUES} from public.explicacions`)).resolves.toBeDefined();
      });
    });

    it("una explicació aprovada d'una dita no pública no es veu", async () => {
      await enTransaccio(rol, uid, async (s) => {
        await prepara(s);
        const [publica] = await s.comAdmin<{ id: string }>(
          `select id from public.dites where publica order by id limit 1`,
        );
        const [noPublica] = await s.comAdmin<{ id: string }>(
          `select id from public.dites where not publica order by id limit 1`,
        );
        if (!publica || !noPublica) throw new Error("Calen dades importades.");
        await s.comAdmin(
          `insert into public.explicacions (dita_id, significat, origen, estat, fonts_verificacio, revisat_per, revisat_el)
           values ($1, 'Visible.', 'moderacio', 'aprovada', '["font"]', $3, now()),
                  ($2, 'Amagada.', 'moderacio', 'aprovada', '["font"]', $3, now())`,
          [publica.id, noPublica.id, GESTORA],
        );
        const vistes = await s.consulta<{ significat: string }>(
          `select significat from public.explicacions order by significat`,
        );
        expect(
          vistes.map((v) => v.significat),
          `Una explicació aprovada d'una dita no pública es veu com a ${rol}. Revisa que la política lectura_aprovades tingui «and exists (select 1 from public.dites d where d.id = explicacions.dita_id and d.publica)».`,
        ).toEqual(["Visible."]);
      });
    });
  });

  it("el gestor (authenticated) tampoc no pot llegir les columnes privades directament", async () => {
    await enTransaccio("authenticated", GESTORA, async (s) => {
      await prepara(s);
      for (const columna of PRIVADES) {
        expect(await s.esperaError(`select ${columna} from public.explicacions`)).toMatch(PERMIS);
      }
    });
  });
});

describe("A2: «publica» exclou les despectives a l'esquema", () => {
  it("una dita despectiva publicada sense motiu d'exclusió no és pública", async () => {
    await enTransaccio("anon", null, async (s) => {
      await s.comAdmin(
        `insert into public.dites (id, text, text_norm, origen, estat, despectiu)
         values ('prova-desp-1', 'Prova despectiva', 'prova despectiva', 'viquidites', 'publicada', true)`,
      );
      const [fila] = await s.comAdmin<{ publica: boolean }>(
        `select publica from public.dites where id = 'prova-desp-1'`,
      );
      expect(
        fila?.publica,
        "Una dita despectiva surt com a pública: la columna generada «publica» ha d'incloure «and not despectiu».",
      ).toBe(false);
      expect(await s.consulta(`select id from public.dites where id = 'prova-desp-1'`)).toEqual([]);
    });
  });
});

describe("Poblacions sense nom català (Estrateg, 7-12-2026, 22.36)", () => {
  it("es mostren amb el nom oficial de la font; sense cap nom, no surten a la vista pública", async () => {
    const csv = llegeixCsv(resolve("dades/font"), "poblacions_taula_v3.csv");
    const buides = csv.filter((f) => (f["nom_ca"] ?? "").trim() === "");
    const ambOficial = buides.filter((f) => (f["nom_font"] ?? "").trim() !== "").length;
    const { rows } = await pool.query<{ buides: string; amb_oficial: string; sense_nom: string }>(
      `select count(*) filter (where nom_ca = '') as buides,
              count(*) filter (where nom_ca = '' and nom_font is not null) as amb_oficial,
              count(*) filter (where nom_public is null) as sense_nom
       from public.poblacions`,
    );
    expect(Number(rows[0]?.buides)).toBe(buides.length);
    expect(Number(rows[0]?.amb_oficial)).toBe(ambOficial);

    const vista = await pool.query<{ n: string; buits: string }>(
      `select count(*) as n, count(*) filter (where coalesce(nom_ca, '') = '') as buits from public.v_poblacions_resum`,
    );
    expect(Number(vista.rows[0]?.buits), "La vista pública no ha de mostrar cap població sense nom.").toBe(0);
    const total = await pool.query<{ n: string }>(`select count(*) as n from public.poblacions`);
    expect(Number(vista.rows[0]?.n)).toBe(Number(total.rows[0]?.n) - Number(rows[0]?.sense_nom));
  });

  it("cap població no té un nom públic diferent del català o, si falta, de l'oficial de la font", async () => {
    const { rows } = await pool.query<{ n: string }>(
      `select count(*) as n from public.poblacions
       where nom_public is distinct from coalesce(nullif(btrim(nom_ca), ''), nullif(btrim(nom_font), ''))`,
    );
    expect(rows[0]?.n).toBe("0");
  });
});
