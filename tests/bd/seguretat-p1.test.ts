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

const ROLS_SENSE_ESCRIPTURA = ["anon", "authenticated"] as const;

/** Excepcions permeses d'escriptura (B1-bis), amb el format «rol:objecte:privilegi». Ara és buida. */
const EXCEPCIONS_ESCRIPTURA: readonly string[] = [];

describe("B1-bis: ni anon ni authenticated poden escriure a cap taula ni seqüència de public", () => {
  it("cap permís d'escriptura efectiu (taula, columna, TRUNCATE, REFERENCES o TRIGGER) a cap taula ni vista de public", async () => {
    const { rows } = await pool.query<{ permis: string }>(
      `select r.rolname || ':' || c.relname || ':' || p.privilegi as permis
         from pg_class c
         cross join pg_roles r
         cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p(privilegi)
        where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
          and r.rolname = any($1)
          and (
            has_table_privilege(r.oid, c.oid, p.privilegi)
            or (p.privilegi in ('INSERT', 'UPDATE', 'REFERENCES')
                and has_any_column_privilege(r.oid, c.oid, p.privilegi))
          )
       union
       select 'objectes-comprovats:' || count(*) from pg_class c
        where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
       having count(*) = 0
        order by 1`,
      [[...ROLS_SENSE_ESCRIPTURA]],
    );
    expect(
      rows.map((r) => r.permis).filter((p) => !EXCEPCIONS_ESCRIPTURA.includes(p)),
      "anon o authenticated tenen un permís d'escriptura efectiu a una taula o vista de public (també si ve de PUBLIC). Retira'l amb una migració: «revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon, authenticated, public;» (tercera revisió P1, punt 1). «objectes-comprovats:0» vol dir que la consulta no ha trobat cap taula: revisa la connexió. Si una excepció és volguda, afegeix-la a EXCEPCIONS_ESCRIPTURA amb la decisió que l'autoritza.",
    ).toEqual([]);
  });

  it("cap permís d'ús ni d'actualització efectiu a cap seqüència de public", async () => {
    const { rows } = await pool.query<{ permis: string }>(
      `select r.rolname || ':' || c.relname || ':' || p.privilegi as permis
         from pg_class c
         cross join pg_roles r
         cross join (values ('USAGE'), ('UPDATE')) p(privilegi)
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
          and r.rolname = any($1)
          and has_sequence_privilege(r.oid, c.oid, p.privilegi)
       union
       select 'sequencies-comprovades:' || count(*) from pg_class c
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
       having count(*) = 0
        order by 1`,
      [[...ROLS_SENSE_ESCRIPTURA]],
    );
    expect(
      rows.map((r) => r.permis).filter((p) => !EXCEPCIONS_ESCRIPTURA.includes(p)),
      "anon o authenticated poden fer servir una seqüència de public (també si el permís ve de PUBLIC). Retira-ho amb «revoke usage, update on all sequences in schema public from anon, authenticated, public;» (tercera revisió P1, punt 1). «sequencies-comprovades:0» vol dir que la consulta no ha trobat cap seqüència: revisa la connexió.",
    ).toEqual([]);
  });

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
          `select significat from public.explicacions where significat in ('Visible.', 'Amagada.') order by significat`,
        );
        expect(
          vistes.map((v) => v.significat),
          `Una explicació aprovada d'una dita no pública es veu com a ${rol}. Revisa que la política lectura_aprovades tingui «and exists (select 1 from public.dites d where d.id = explicacions.dita_id and d.publica)».`,
        ).toEqual(["Visible."]);
      });
    });
  });

  describe.each([
    { nom: "l'autora", uid: USUARI },
    { nom: "el gestor", uid: GESTORA },
  ])("propies_o_gestor: $nom", ({ uid }) => {
    it("no veu les explicacions pendents d'una dita no pública, però sí les d'una dita pública", async () => {
      await enTransaccio("authenticated", uid, async (s) => {
        await prepara(s);
        const [publica] = await s.comAdmin<{ id: string }>(
          `select id from public.dites where publica order by id limit 1`,
        );
        const [noPublica] = await s.comAdmin<{ id: string }>(
          `select id from public.dites where not publica order by id limit 1`,
        );
        if (!publica || !noPublica) throw new Error("Calen dades importades.");
        await s.comAdmin(
          `insert into public.explicacions (dita_id, significat, origen, estat, autor_id, declara_14_anys, cedeix_llicencia, versio_avis)
           values ($1, 'Pendent d''una dita pública.', 'usuari', 'pendent', $3, true, true, '2026-12-14'),
                  ($2, 'Pendent d''una dita no pública.', 'usuari', 'pendent', $3, true, true, '2026-12-14')`,
          [publica.id, noPublica.id, USUARI],
        );
        const vistes = await s.consulta<{ significat: string }>(
          `select significat from public.explicacions
            where significat in ('Pendent d''una dita pública.', 'Pendent d''una dita no pública.') order by significat`,
        );
        expect(
          vistes.map((v) => v.significat),
          "Una explicació d'una dita no pública es veu a authenticated. Revisa que la política propies_o_gestor tingui «and exists (select 1 from public.dites d where d.id = explicacions.dita_id and d.publica)» (segona revisió P1, punt 2).",
        ).toEqual(["Pendent d'una dita pública."]);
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
    const { rows } = await pool.query<{
      buides: string;
      amb_oficial: string;
      sense_nom: string;
      no_es_lloc: string;
    }>(
      `select count(*) filter (where nom_ca = '') as buides,
              count(*) filter (where nom_ca = '' and nom_font is not null) as amb_oficial,
              count(*) filter (where nom_public is null) as sense_nom,
              count(*) filter (where nom_public is not null and classificacio = 'no_es_lloc') as no_es_lloc
       from public.poblacions`,
    );
    expect(Number(rows[0]?.buides)).toBe(buides.length);
    expect(Number(rows[0]?.amb_oficial)).toBe(ambOficial);

    const vista = await pool.query<{ n: string; buits: string }>(
      `select count(*) as n, count(*) filter (where coalesce(nom_ca, '') = '') as buits from public.v_poblacions_resum`,
    );
    expect(Number(vista.rows[0]?.buits), "La vista pública no ha de mostrar cap població sense nom.").toBe(0);
    const total = await pool.query<{ n: string }>(`select count(*) as n from public.poblacions`);
    expect(Number(vista.rows[0]?.n)).toBe(
      Number(total.rows[0]?.n) - Number(rows[0]?.sense_nom) - Number(rows[0]?.no_es_lloc),
    );
  });

  it("cap població no té un nom públic diferent del català o, si falta, de l'oficial de la font", async () => {
    const { rows } = await pool.query<{ n: string }>(
      `select count(*) as n from public.poblacions
       where nom_public is distinct from coalesce(nullif(btrim(nom_ca), ''), nullif(btrim(nom_font), ''))`,
    );
    expect(rows[0]?.n).toBe("0");
  });
});
