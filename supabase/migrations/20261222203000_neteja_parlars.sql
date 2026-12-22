-- Neteja completa dels parlars (area_dialectal):
-- 1. Reassigna les dites i referències dels 4 parlars amb lloc directe al seu lloc real
--    (baleàric -> Illes Balears, mallorquí -> Mallorca, menorquí -> Menorca, rossellonès -> Rosselló).
-- 2. Assegura els àlies «Illes Balears» i «Balears» per a Illes Balears.
-- 3. Retira els 4 parlars com a llocs públics (classificacio = 'no_es_lloc') sense trencar claus foranes.
-- 4. Exclou totes les àrees dialectals (inclosos català oriental i català occidental) de v_poblacions_autocompletat.

with map_parlars(orig_id_font, dest_id_font) as (
  values
    ('ll-balearic', 'll-illesbalears'),
    ('ll-mallorqui', 'll-mallorca'),
    ('ll-menorqui', 'll-menorca'),
    ('ll-rossellones', 'll-rossello')
),
parelles as (
  select o.id as orig_id, d.id as dest_id
  from map_parlars m
  join public.fonts f on f.codi = 'viquidites'
  join public.poblacions o on o.font_id = f.id and o.id_font = m.orig_id_font
  join public.poblacions d on d.font_id = f.id and d.id_font = m.dest_id_font
)
update public.dites_llocs dl
set poblacio_id = p.dest_id
from parelles p
where dl.poblacio_id = p.orig_id
  and not exists (
    select 1
    from public.dites_llocs existent
    where existent.dita_id = dl.dita_id
      and existent.poblacio_id = p.dest_id
      and existent.capa = dl.capa
  );

with map_parlars(orig_id_font, dest_id_font) as (
  values
    ('ll-balearic', 'll-illesbalears'),
    ('ll-mallorqui', 'll-mallorca'),
    ('ll-menorqui', 'll-menorca'),
    ('ll-rossellones', 'll-rossello')
),
parelles as (
  select o.id as orig_id, d.id as dest_id
  from map_parlars m
  join public.fonts f on f.codi = 'viquidites'
  join public.poblacions o on o.font_id = f.id and o.id_font = m.orig_id_font
  join public.poblacions d on d.font_id = f.id and d.id_font = m.dest_id_font
)
delete from public.dites_llocs dl
using parelles p
where dl.poblacio_id = p.orig_id;

with map_parlars(orig_id_font, dest_id_font) as (
  values
    ('ll-balearic', 'll-illesbalears'),
    ('ll-mallorqui', 'll-mallorca'),
    ('ll-menorqui', 'll-menorca'),
    ('ll-rossellones', 'll-rossello')
),
parelles as (
  select o.id as orig_id, d.id as dest_id
  from map_parlars m
  join public.fonts f on f.codi = 'viquidites'
  join public.poblacions o on o.font_id = f.id and o.id_font = m.orig_id_font
  join public.poblacions d on d.font_id = f.id and d.id_font = m.dest_id_font
)
update public.aportacions a
set poblacio_id = p.dest_id
from parelles p
where a.poblacio_id = p.orig_id;

with map_parlars(orig_id_font, dest_id_font) as (
  values
    ('ll-balearic', 'll-illesbalears'),
    ('ll-mallorqui', 'll-mallorca'),
    ('ll-menorqui', 'll-menorca'),
    ('ll-rossellones', 'll-rossello')
),
parelles as (
  select o.id as orig_id, d.id as dest_id
  from map_parlars m
  join public.fonts f on f.codi = 'viquidites'
  join public.poblacions o on o.font_id = f.id and o.id_font = m.orig_id_font
  join public.poblacions d on d.font_id = f.id and d.id_font = m.dest_id_font
)
update public.jo_tambe_ho_dic j
set poblacio_id = p.dest_id
from parelles p
where j.poblacio_id = p.orig_id
  and not exists (
    select 1
    from public.jo_tambe_ho_dic existent
    where existent.dita_id = j.dita_id
      and existent.poblacio_id = p.dest_id
      and coalesce(existent.usuari_id::text, existent.dispositiu_hash)
        = coalesce(j.usuari_id::text, j.dispositiu_hash)
  );

with map_parlars(orig_id_font, dest_id_font) as (
  values
    ('ll-balearic', 'll-illesbalears'),
    ('ll-mallorqui', 'll-mallorca'),
    ('ll-menorqui', 'll-menorca'),
    ('ll-rossellones', 'll-rossello')
),
parelles as (
  select o.id as orig_id, d.id as dest_id
  from map_parlars m
  join public.fonts f on f.codi = 'viquidites'
  join public.poblacions o on o.font_id = f.id and o.id_font = m.orig_id_font
  join public.poblacions d on d.font_id = f.id and d.id_font = m.dest_id_font
)
delete from public.jo_tambe_ho_dic j
using parelles p
where j.poblacio_id = p.orig_id;

with map_parlars(orig_id_font, dest_id_font) as (
  values
    ('ll-balearic', 'll-illesbalears'),
    ('ll-mallorqui', 'll-mallorca'),
    ('ll-menorqui', 'll-menorca'),
    ('ll-rossellones', 'll-rossello')
),
parelles as (
  select o.id as orig_id, d.id as dest_id
  from map_parlars m
  join public.fonts f on f.codi = 'viquidites'
  join public.poblacions o on o.font_id = f.id and o.id_font = m.orig_id_font
  join public.poblacions d on d.font_id = f.id and d.id_font = m.dest_id_font
)
update public.perfils pf
set poble_referencia_id = p.dest_id
from parelles p
where pf.poble_referencia_id = p.orig_id;

with map_parlars(orig_id_font, dest_id_font) as (
  values
    ('ll-balearic', 'll-illesbalears'),
    ('ll-mallorqui', 'll-mallorca'),
    ('ll-menorqui', 'll-menorca'),
    ('ll-rossellones', 'll-rossello')
),
parelles as (
  select o.id as orig_id, d.id as dest_id
  from map_parlars m
  join public.fonts f on f.codi = 'viquidites'
  join public.poblacions o on o.font_id = f.id and o.id_font = m.orig_id_font
  join public.poblacions d on d.font_id = f.id and d.id_font = m.dest_id_font
)
update public.poblacions fill
set pare_id = p.dest_id
from parelles p
where fill.pare_id = p.orig_id;

insert into public.poblacions_alies (poblacio_id, alies, llengua, oficial, font_id, font_descripcio, llicencia)
select
  p.id,
  v.alies,
  'ca'::public.llengua_alies,
  v.oficial,
  f.id,
  'Noms catalans de les Illes Balears',
  'CC BY-SA 4.0'
from public.poblacions p
join public.fonts f on f.id = p.font_id and f.codi = 'viquidites'
cross join (
  values
    ('Illes Balears', true),
    ('Balears', false)
) as v(alies, oficial)
where p.id_font = 'll-illesbalears'
on conflict (poblacio_id, alies, llengua) do nothing;

update public.poblacions p
set
  classificacio = 'no_es_lloc',
  notes = coalesce(p.notes || ' ', '') || 'Parlar reassignat al seu lloc real i retirat com a lloc públic.'
from public.fonts f
where f.id = p.font_id
  and f.codi = 'viquidites'
  and p.id_font in ('ll-balearic', 'll-mallorqui', 'll-menorqui', 'll-rossellones')
  and p.classificacio <> 'no_es_lloc';

create or replace view public.v_poblacions_autocompletat with (security_invoker = true) as
select
  p.id,
  p.slug,
  p.nom_public as nom_ca,
  p.tipus,
  case
    when p.comarca is not null then p.comarca
    when pare.id is not null then
      pare.nom_public || case when pare.comarca is not null then ', ' || pare.comarca else '' end
    when t.slug = 'alguer' then 'Sardenya'
    else t.nom
  end as comarca
from public.poblacions p
left join public.poblacions pare on pare.id = p.pare_id
left join public.territoris t on t.id = p.territori_id
where p.nom_public is not null
  and p.classificacio = 'lloc'
  and p.tipus <> 'area_dialectal';
