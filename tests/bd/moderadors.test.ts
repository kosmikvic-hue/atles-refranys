import { afterAll, describe, expect, it } from "vitest";
import { enTransaccio, pool } from "./suport";
import type { Sessio } from "./suport";

const ADMIN = "00000000-0000-4000-8000-0000000000b1";
const EX_MODERADORA = "00000000-0000-4000-8000-0000000000b2";
const EX_RECENT = "00000000-0000-4000-8000-0000000000b3";
const ACTIVA = "00000000-0000-4000-8000-0000000000b4";
const PERMIS = /permission denied/;

afterAll(async () => {
  await pool.end();
});

async function creaPerfil(s: Sessio, id: string, rol: string): Promise<void> {
  await s.comAdmin("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@exemple.cat`]);
  await s.comAdmin("insert into public.perfils (id, rol, declara_14_anys) values ($1, $2, true)", [id, rol]);
}

const baixaFaMesos = (s: Sessio, id: string, mesos: number) =>
  s.comAdmin("update public.perfils set baixa_el = now() - make_interval(months => $2) where id = $1", [
    id,
    mesos,
  ]);

describe("dades de les persones moderadores: 6 mesos després de la baixa", () => {
  it("la baixa es desa en perdre el rol de moderació i es treu en recuperar-lo", async () => {
    await enTransaccio("service_role", null, async (s) => {
      await creaPerfil(s, EX_MODERADORA, "moderador");
      const baixa = () =>
        s.comAdmin<{ baixa_el: Date | null }>("select baixa_el from public.perfils where id = $1", [
          EX_MODERADORA,
        ]);
      expect(await baixa()).toEqual([{ baixa_el: null }]);
      await s.comAdmin("update public.perfils set rol = 'usuari' where id = $1", [EX_MODERADORA]);
      expect((await baixa())[0]?.baixa_el).toBeInstanceOf(Date);
      await s.comAdmin("update public.perfils set rol = 'admin' where id = $1", [EX_MODERADORA]);
      expect(await baixa()).toEqual([{ baixa_el: null }]);
    });
  });

  it("la purga esborra només qui porta més de 6 mesos de baixa i conserva les decisions sense identificador", async () => {
    await enTransaccio("service_role", null, async (s) => {
      await creaPerfil(s, ADMIN, "admin");
      await creaPerfil(s, EX_MODERADORA, "moderador");
      await creaPerfil(s, EX_RECENT, "moderador");
      await creaPerfil(s, ACTIVA, "moderador");
      const [dita] = await s.comAdmin<{ id: string }>(
        "select id from public.dites d where publica and not exists (select 1 from public.explicacions e where e.dita_id = d.id) order by id limit 1",
      );
      await s.comAdmin(
        `insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis, autor_id, revisat_per, revisat_el)
         values ($1, 'Significat aprovat per una ex-moderadora.', 'usuari', 'aprovada', true, true, '2026-12-15', $2, $2, now())`,
        [dita?.id, EX_MODERADORA],
      );
      await s.comAdmin(
        "insert into public.registre_moderacio (taula, fila_id, accio, usuari_id) values ('explicacions', '1', 'aprova', $1)",
        [EX_MODERADORA],
      );
      for (const id of [EX_MODERADORA, EX_RECENT])
        await s.comAdmin("update public.perfils set rol = 'usuari' where id = $1", [id]);
      await baixaFaMesos(s, EX_MODERADORA, 7);
      await baixaFaMesos(s, EX_RECENT, 5);

      expect(await s.comAdmin("select moderadors_caducats from participacio.estat_retencio()")).toEqual([
        { moderadors_caducats: 1 },
      ]);
      expect(await s.comAdmin("select participacio.purga_moderadors() as n")).toEqual([{ n: 1 }]);

      const perfils = await s.comAdmin<{ id: string }>(
        "select id from public.perfils where id = any($1) order by id",
        [[ADMIN, EX_MODERADORA, EX_RECENT, ACTIVA]],
      );
      expect(perfils.map((p) => p.id)).toEqual([ADMIN, EX_RECENT, ACTIVA]);
      expect(await s.comAdmin("select 1 from auth.users where id = $1", [EX_MODERADORA])).toEqual([]);
      expect(
        await s.comAdmin(
          "select autor_id, revisat_per, revisat_el is not null as te_data, estat from public.explicacions where dita_id = $1",
          [dita?.id],
        ),
      ).toEqual([{ autor_id: null, revisat_per: null, te_data: true, estat: "aprovada" }]);
      expect(
        await s.comAdmin("select usuari_id from public.registre_moderacio where accio = 'aprova'"),
      ).toEqual([{ usuari_id: null }]);
      expect(await s.comAdmin("select participacio.purga_moderadors() as n")).toEqual([{ n: 0 }]);
    });
  });

  it("també s'esborra una persona amb vots i sense cap altra dada, i el rol limitat no pot purgar", async () => {
    await enTransaccio("service_role", null, async (s) => {
      await creaPerfil(s, EX_MODERADORA, "moderador");
      const [dita] = await s.comAdmin<{ id: string }>(
        "select id from public.dites where publica order by id limit 1",
      );
      await s.comAdmin(
        "insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, usuari_id) values ($1, (select min(id) from public.poblacions), $2)",
        [dita?.id, EX_MODERADORA],
      );
      await s.comAdmin("update public.perfils set rol = 'usuari' where id = $1", [EX_MODERADORA]);
      await baixaFaMesos(s, EX_MODERADORA, 7);
      expect(await s.comAdmin("select participacio.purga_moderadors() as n")).toEqual([{ n: 1 }]);
      expect(
        await s.comAdmin("select 1 from public.jo_tambe_ho_dic where usuari_id = $1", [EX_MODERADORA]),
      ).toEqual([]);
    });
    await enTransaccio("atles_participacio", null, async (s) => {
      expect(await s.esperaError("select participacio.purga_moderadors()")).toMatch(PERMIS);
    });
  });
});
