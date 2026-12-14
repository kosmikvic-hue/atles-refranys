import pg from "pg";
import type { DadesPreparades } from "./prepara";
import { FONTS } from "./fonts";
import { TERRITORIS } from "@/domini/llocs";

type Client = pg.PoolClient | pg.Client;

async function mapaIds(client: Client, sql: string): Promise<Map<string, number>> {
  const { rows } = await client.query<{ clau: string; id: string | number }>(sql);
  return new Map(rows.map((r) => [r.clau, Number(r.id)]));
}

function idDe(mapa: ReadonlyMap<string, number>, clau: string, que: string): number {
  const id = mapa.get(clau);
  if (id === undefined) throw new Error(`No trobo ${que} «${clau}» a la base de dades.`);
  return id;
}

const json = (files: unknown[]): string => JSON.stringify(files);

export const MOTIU_EXCLUSIO_DESPECTIU =
  "despectiu (decisió de Daniel Bosch, 7-12-2026: no es publiquen de moment)";

export async function escriuDades(client: Client, dades: DadesPreparades): Promise<void> {
  await client.query("set constraints all deferred");

  await client.query(
    `insert into public.fonts (codi, nom, organisme, url, llicencia, llicencia_url, text_atribucio, data_consulta)
     select codi, nom, organisme, url, llicencia, llicencia_url, text_atribucio, data_consulta
     from jsonb_to_recordset($1::jsonb) as x(codi text, nom text, organisme text, url text, llicencia text,
       llicencia_url text, text_atribucio text, data_consulta date)
     on conflict (codi) do update set nom = excluded.nom, organisme = excluded.organisme, url = excluded.url,
       llicencia = excluded.llicencia, llicencia_url = excluded.llicencia_url,
       text_atribucio = excluded.text_atribucio, data_consulta = excluded.data_consulta`,
    [json([...FONTS])],
  );
  const fonts = await mapaIds(client, "select codi as clau, id from public.fonts");

  await client.query(
    `insert into public.territoris (slug, nom) select slug, nom from jsonb_to_recordset($1::jsonb) as x(slug text, nom text)
     on conflict (slug) do update set nom = excluded.nom`,
    [json(TERRITORIS.map(({ slug, nom }) => ({ slug, nom })))],
  );
  const territoris = await mapaIds(client, "select slug as clau, id from public.territoris");

  await client.query(
    `insert into public.grups_tematics (slug, nom) select slug, nom from jsonb_to_recordset($1::jsonb) as x(slug text, nom text)
     on conflict (slug) do update set nom = excluded.nom`,
    [json(dades.grups)],
  );
  const grups = await mapaIds(client, "select slug as clau, id from public.grups_tematics");

  await client.query(
    `insert into public.categories (slug, nom)
     select slug, nom from jsonb_to_recordset($1::jsonb) as x(slug text, nom text)
     on conflict (slug) do update set nom = excluded.nom`,
    [json(dades.categories)],
  );
  const categories = await mapaIds(client, "select slug as clau, id from public.categories");

  const assignacio = dades.assignacioGrups.map((a) => ({
    categoria_id: idDe(categories, a.categoria, "la categoria"),
    grup_id: idDe(grups, a.grup, "el grup"),
  }));
  await client.query(
    `delete from public.categories_grups cg where cg.origen = 'proposta_curador' and not exists (
       select 1 from jsonb_to_recordset($1::jsonb) as x(categoria_id smallint, grup_id smallint)
       where x.categoria_id = cg.categoria_id)`,
    [json(assignacio)],
  );
  await client.query(
    `insert into public.categories_grups (categoria_id, grup_id, origen)
     select categoria_id, grup_id, 'proposta_curador'
     from jsonb_to_recordset($1::jsonb) as x(categoria_id smallint, grup_id smallint)
     on conflict (categoria_id) do update set grup_id = excluded.grup_id
     where categories_grups.origen = 'proposta_curador'`,
    [json(assignacio)],
  );

  await client.query(
    `insert into public.categories_correspondencia (categoria_original, categoria_id, regla)
     select categoria_original, categoria_id, regla
     from jsonb_to_recordset($1::jsonb) as x(categoria_original text, categoria_id smallint, regla text)
     on conflict (categoria_original) do update set categoria_id = excluded.categoria_id, regla = excluded.regla`,
    [
      json(
        dades.correspondencia.map((c) => ({
          ...c,
          categoria_id: idDe(categories, c.categoria, "la categoria"),
        })),
      ),
    ],
  );

  await client.query(
    `insert into public.poblacions (tipus, nom_ca, nom_font, slug, territori_id, comarca, codi_oficial, lat, lon,
       coord_font_id, font_id, id_font, estat_dada, classificacio, font_descripcio, url_font, llicencia, notes)
     select tipus, nom_ca, nom_font, slug, territori_id, comarca, codi_oficial, lat, lon, coord_font_id, font_id, id_font,
       estat_dada, classificacio, font_descripcio, url_font, llicencia, notes
     from jsonb_to_recordset($1::jsonb) as x(tipus public.tipus_poblacio, nom_ca text, nom_font text, slug text,
       territori_id smallint, comarca text, codi_oficial text, lat double precision, lon double precision,
       coord_font_id smallint, font_id smallint, id_font text, estat_dada public.estat_dada, classificacio text,
       font_descripcio text, url_font text, llicencia text, notes text)
     on conflict (font_id, id_font) do update set tipus = excluded.tipus, nom_ca = excluded.nom_ca,
       nom_font = excluded.nom_font, slug = excluded.slug, territori_id = excluded.territori_id, comarca = excluded.comarca,
       codi_oficial = excluded.codi_oficial, lat = excluded.lat, lon = excluded.lon,
       coord_font_id = excluded.coord_font_id, estat_dada = excluded.estat_dada,
       classificacio = excluded.classificacio,
       font_descripcio = excluded.font_descripcio, url_font = excluded.url_font,
       llicencia = excluded.llicencia, notes = excluded.notes`,
    [
      json(
        dades.poblacions.map((p) => ({
          tipus: p.tipus,
          nom_ca: p.nom_ca,
          nom_font: p.nom_font,
          slug: p.slug,
          territori_id: p.territori ? idDe(territoris, p.territori, "el territori") : null,
          comarca: p.comarca,
          codi_oficial: p.codi_oficial,
          lat: p.lat,
          lon: p.lon,
          coord_font_id: p.coord_font ? idDe(fonts, p.coord_font, "la font") : null,
          font_id: idDe(fonts, p.font, "la font"),
          id_font: p.id_font,
          estat_dada: p.estat_dada,
          classificacio: p.classificacio,
          font_descripcio: p.font_descripcio,
          url_font: p.url_font,
          llicencia: p.llicencia,
          notes: p.notes,
        })),
      ),
    ],
  );
  const poblacions = await mapaIds(
    client,
    "select f.codi || '|' || p.id_font as clau, p.id from public.poblacions p join public.fonts f on f.id = p.font_id",
  );

  await client.query(
    `with x as (select * from jsonb_to_recordset($1::jsonb) as x(id bigint, municipi text)),
     candidats as (
       select x.id, m.id as pare
       from x
       join public.poblacions fill on fill.id = x.id
       join public.poblacions m on m.tipus = 'municipi' and m.nom_ca_norm = public.normalitza(x.municipi)
         and m.territori_id is not distinct from fill.territori_id),
     unics as (select id, min(pare) as pare from candidats group by id having count(*) = 1)
     update public.poblacions p set pare_id = u.pare from unics u
     where p.id = u.id and p.pare_id is distinct from u.pare`,
    [
      json(
        dades.poblacions
          .filter((p) => p.municipi_pare !== null)
          .map((p) => ({
            id: idDe(poblacions, `${p.font}|${p.id_font}`, "la població"),
            municipi: p.municipi_pare,
          })),
      ),
    ],
  );

  const alies = dades.poblacions.flatMap((p) =>
    p.alies.map((a) => ({
      poblacio_id: idDe(poblacions, `${p.font}|${p.id_font}`, "la població"),
      alies: a.alies,
      llengua: a.llengua,
      font_id: idDe(fonts, p.font, "la font"),
      font_descripcio: a.font_descripcio,
      llicencia: a.llicencia,
    })),
  );
  await client.query(
    `delete from public.poblacions_alies pa where not exists (
       select 1 from jsonb_to_recordset($1::jsonb) as x(poblacio_id bigint, alies text, llengua public.llengua_alies)
       where x.poblacio_id = pa.poblacio_id and x.alies = pa.alies and x.llengua = pa.llengua)`,
    [json(alies)],
  );
  await client.query(
    `insert into public.poblacions_alies (poblacio_id, alies, llengua, oficial, font_id, font_descripcio, llicencia)
     select poblacio_id, alies, llengua, false, font_id, font_descripcio, llicencia
     from jsonb_to_recordset($1::jsonb) as x(poblacio_id bigint, alies text, llengua public.llengua_alies, font_id smallint,
       font_descripcio text, llicencia text)
     on conflict (poblacio_id, alies, llengua) do update set font_descripcio = excluded.font_descripcio,
       llicencia = excluded.llicencia`,
    [json(alies)],
  );

  await client.query(
    `insert into public.dites (id, text, text_norm, tipus, principal_id, variant_de_id, origen, estat, nota_font,
       problemes_qualitat, prioritat, puntuacio_prioritat, despectiu, despectiu_nivell, despectiu_tipus,
       despectiu_motiu, exclosa_motiu)
     select id, text, text_norm, tipus, principal_id, variant_de_id, 'viquidites', 'publicada', nota_font,
       problemes_qualitat, prioritat, puntuacio_prioritat, despectiu, despectiu_nivell, despectiu_tipus,
       despectiu_motiu, case when despectiu then $2 end
     from jsonb_to_recordset($1::jsonb) as x(id text, text text, text_norm text, tipus public.tipus_dita,
       principal_id text, variant_de_id text, nota_font text, problemes_qualitat text[], prioritat boolean, puntuacio_prioritat numeric,
       despectiu boolean, despectiu_nivell public.nivell_despectiu, despectiu_tipus text, despectiu_motiu text)
     on conflict (id) do update set text = excluded.text, text_norm = excluded.text_norm, tipus = excluded.tipus,
       principal_id = excluded.principal_id, variant_de_id = excluded.variant_de_id, nota_font = excluded.nota_font,
       estat = case when dites.estat = 'retirada' then 'publicada' else dites.estat end,
       problemes_qualitat = excluded.problemes_qualitat, prioritat = excluded.prioritat,
       puntuacio_prioritat = excluded.puntuacio_prioritat, despectiu = excluded.despectiu,
       despectiu_nivell = excluded.despectiu_nivell, despectiu_tipus = excluded.despectiu_tipus,
       despectiu_motiu = excluded.despectiu_motiu,
       exclosa_motiu = case when dites.exclosa_motiu is null or dites.exclosa_motiu = $2
                            then excluded.exclosa_motiu else dites.exclosa_motiu end,
       actualitzat_el = now()
     where dites.estat = 'retirada'
       or (dites.text, dites.tipus, dites.principal_id, dites.variant_de_id, dites.nota_font, dites.problemes_qualitat,
            dites.prioritat, dites.puntuacio_prioritat, dites.despectiu, dites.despectiu_nivell,
            dites.despectiu_tipus, dites.despectiu_motiu)
       is distinct from (excluded.text, excluded.tipus, excluded.principal_id, excluded.variant_de_id, excluded.nota_font,
            excluded.problemes_qualitat, excluded.prioritat, excluded.puntuacio_prioritat, excluded.despectiu,
            excluded.despectiu_nivell, excluded.despectiu_tipus, excluded.despectiu_motiu)
       or (dites.exclosa_motiu is null or dites.exclosa_motiu = $2)
          and dites.exclosa_motiu is distinct from excluded.exclosa_motiu`,
    [json(dades.dites), MOTIU_EXCLUSIO_DESPECTIU],
  );
  await client.query(
    `update public.dites set estat = 'retirada', actualitzat_el = now()
     where origen = 'viquidites' and estat <> 'retirada' and id <> all ($1::text[])`,
    [dades.dites.map((d) => d.id)],
  );

  await client.query(
    `delete from public.dites_relacions r where not exists (
       select 1 from jsonb_to_recordset($1::jsonb) as x(dita_a_id text, dita_b_id text, tipus public.tipus_relacio_dites)
       where x.dita_a_id = r.dita_a_id and x.dita_b_id = r.dita_b_id and x.tipus = r.tipus)`,
    [json(dades.relacions)],
  );
  await client.query(
    `insert into public.dites_relacions (dita_a_id, dita_b_id, tipus, original_id, decisio_origen, decisio_v3,
       confianca, motiu, font, estat)
     select dita_a_id, dita_b_id, tipus, original_id, decisio_origen, decisio_v3, confianca, motiu, font, estat
     from jsonb_to_recordset($1::jsonb) as x(dita_a_id text, dita_b_id text, tipus public.tipus_relacio_dites,
       original_id text, decisio_origen text, decisio_v3 text, confianca text, motiu text, font text, estat text)
     on conflict (dita_a_id, dita_b_id, tipus) do update set original_id = excluded.original_id,
       decisio_origen = excluded.decisio_origen, decisio_v3 = excluded.decisio_v3, confianca = excluded.confianca,
       motiu = excluded.motiu, font = excluded.font, estat = excluded.estat`,
    [json(dades.relacions)],
  );

  const viquidites = idDe(fonts, "viquidites", "la font");
  await client.query(
    `insert into public.dites_atribucions (dita_id, font_id, pagina, url, oldid, data_revisio)
     select dita_id, $2, pagina, url, oldid, data_revisio
     from jsonb_to_recordset($1::jsonb) as x(dita_id text, pagina text, url text, oldid bigint, data_revisio timestamptz)
     on conflict (dita_id, url) do update set pagina = excluded.pagina, oldid = excluded.oldid,
       data_revisio = excluded.data_revisio`,
    [json(dades.atribucions), viquidites],
  );
  await client.query(
    `delete from public.dites_atribucions a where a.font_id = $2 and not exists (
       select 1 from jsonb_to_recordset($1::jsonb) as x(dita_id text, url text)
       where x.dita_id = a.dita_id and x.url = a.url)`,
    [json(dades.atribucions.map(({ dita_id, url }) => ({ dita_id, url }))), viquidites],
  );

  const ditesCategories = dades.ditesCategories.map((dc) => ({
    dita_id: dc.dita_id,
    categoria_id: idDe(categories, dc.categoria, "la categoria"),
  }));
  await client.query(
    `delete from public.dites_categories dc using public.dites d
     where d.id = dc.dita_id and d.origen = 'viquidites' and not exists (
       select 1 from jsonb_to_recordset($1::jsonb) as x(dita_id text, categoria_id smallint)
       where x.dita_id = dc.dita_id and x.categoria_id = dc.categoria_id)`,
    [json(ditesCategories)],
  );
  await client.query(
    `insert into public.dites_categories (dita_id, categoria_id)
     select dita_id, categoria_id from jsonb_to_recordset($1::jsonb) as x(dita_id text, categoria_id smallint)
     on conflict do nothing`,
    [json(ditesCategories)],
  );

  const ditesLlocs = dades.ditesLlocs.map((dl) => ({
    dita_id: dl.dita_id,
    poblacio_id: idDe(poblacions, dl.poblacio, "la població"),
    lloc_text_font: dl.lloc_text_font,
    capa: dl.capa,
    confianca: dl.confianca,
    motiu: dl.motiu,
    estat: dl.estat,
  }));
  await client.query(
    `delete from public.dites_llocs dl where dl.origen = 'viquidites' and not exists (
       select 1 from jsonb_to_recordset($1::jsonb) as x(dita_id text, poblacio_id bigint, capa public.capa_mapa)
       where x.dita_id = dl.dita_id and x.poblacio_id = dl.poblacio_id and x.capa = dl.capa)`,
    [json(ditesLlocs)],
  );
  await client.query(
    `insert into public.dites_llocs (dita_id, poblacio_id, lloc_text_font, capa, confianca, motiu, origen, estat)
     select dita_id, poblacio_id, lloc_text_font, capa, confianca, motiu, 'viquidites', estat
     from jsonb_to_recordset($1::jsonb) as x(dita_id text, poblacio_id bigint, lloc_text_font text,
       capa public.capa_mapa, confianca public.nivell_confianca, motiu text, estat public.estat_revisio)
     on conflict (dita_id, poblacio_id, capa) do update set lloc_text_font = excluded.lloc_text_font,
       confianca = excluded.confianca, motiu = excluded.motiu, estat = excluded.estat`,
    [json(ditesLlocs)],
  );
}

export interface Recomptes {
  [clau: string]: number;
}

export async function recomptes(client: Client): Promise<Recomptes> {
  const { rows } = await client.query<Record<string, string>>(`
    select
      (select count(*) from public.dites) as dites,
      (select count(*) from public.dites where tipus = 'principal') as dites_principals,
      (select count(*) from public.dites where tipus = 'variant') as dites_variants,
      (select count(*) from public.dites where prioritat) as dites_prioritaries,
      (select count(*) from public.dites where despectiu) as dites_despectives,
      (select count(*) from public.dites where publica) as dites_publiques,
      (select count(*) from public.categories_grups) as categories_amb_grup,
      (select count(*) from public.poblacions where estat_dada = 'provisional') as poblacions_provisionals,
      (select count(*) from public.dites_atribucions) as atribucions,
      (select count(*) from public.grups_tematics) as grups_tematics,
      (select count(*) from public.categories) as categories,
      (select count(*) from public.categories_correspondencia) as categories_originals,
      (select count(*) from public.dites_categories) as dites_categories,
      (select count(*) from public.poblacions) as poblacions,
      (select count(*) from public.poblacions where lat is not null) as poblacions_amb_coordenades,
      (select count(*) from public.poblacions_alies) as poblacions_alies,
      (select count(*) from public.dites_llocs) as parelles_dita_lloc,
      (select count(*) from public.dites_llocs where capa = 'on_es_diu') as parelles_on_es_diu,
      (select count(*) from public.dites_llocs where capa = 'sobre_lloc') as parelles_sobre_lloc,
      (select count(distinct dita_id) from public.dites_llocs where capa = 'on_es_diu') as dites_amb_on_es_diu,
      (select count(distinct dita_id) from public.dites_llocs where capa = 'sobre_lloc') as dites_amb_sobre_lloc,
      (select count(distinct dl.dita_id) from public.dites_llocs dl join public.dites d on d.id = dl.dita_id
        where dl.capa = 'on_es_diu' and dl.estat = 'aprovada' and d.publica) as dites_publiques_amb_on_es_diu,
      (select count(distinct dl.dita_id) from public.dites_llocs dl join public.dites d on d.id = dl.dita_id
        where dl.capa = 'sobre_lloc' and dl.estat = 'aprovada' and d.publica) as dites_publiques_amb_sobre_lloc,
      (select count(*) from public.dites_llocs where estat = 'en_revisio') as parelles_en_revisio,
      (select count(distinct dl.dita_id) from public.dites_llocs dl join public.poblacions p on p.id = dl.poblacio_id
        where dl.capa = 'on_es_diu' and p.lat is not null) as dites_on_es_diu_amb_punt_al_mapa,
      (select count(*) from public.dites where estat = 'retirada') as dites_retirades,
      (select count(*) from public.dites where despectiu and publica) as despectives_publiques,
      (select count(*) from public.dites where variant_de_id is not null and estat <> 'retirada') as variants_de_revisio,
      (select count(*) from public.dites_relacions) as relacions_entre_dites,
      (select count(*) from public.dites d where d.estat = 'retirada' and d.publica) as retirades_publiques
  `);
  const fila = rows[0] ?? {};
  return Object.fromEntries(Object.entries(fila).map(([k, v]) => [k, Number(v)]));
}

export async function importa(
  urlBaseDeDades: string,
  carpeta: string,
  dades: DadesPreparades,
): Promise<Recomptes> {
  const client = new pg.Client({ connectionString: urlBaseDeDades });
  await client.connect();
  try {
    await client.query("begin");
    await escriuDades(client, dades);
    await client.query("commit");
    return await recomptes(client);
  } catch (error) {
    await client.query("rollback");
    throw new Error(`La importació de ${carpeta} ha fallat i no s'ha desat res.`, { cause: error });
  } finally {
    await client.end();
  }
}
