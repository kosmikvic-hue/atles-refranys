-- Fa funcional el municipi de l'Alguer (Sardenya) a tot l'Atles:
-- nom català, slug coherent, coordenades verificades (Wikidata Q166282), àlies,
-- reassignació de les dites de Viquidites mal assignades a s'Alguer (Palamós)
-- i distinció clara a l'autocompletat i a cerca_poblacions.

-- 1. Municipi de l'Alguer: nom_ca, slug, territori i coordenades
update public.poblacions
set
  nom_ca = 'l''Alguer',
  slug = 'l-alguer',
  territori_id = (select id from public.territoris where slug = 'alguer'),
  lat = 40.5580,
  lon = 8.3193,
  coord_font_id = (select id from public.fonts where codi = 'wikidata'),
  notes = 'Nom català i coordenades (Wikidata Q166282) completats.'
where id_font = 'pob-baa85116cb'
  and codi_oficial = '090003';

-- 2. Vincula el nucli ISTAT «Alghero» al municipi de l'Alguer perquè tingui context
update public.poblacions
set pare_id = (
  select id from public.poblacions where id_font = 'pob-baa85116cb' and codi_oficial = '090003'
)
where id_font = 'pob-e25f429651'
  and pare_id is null;

-- 3. Àlies de l'Alguer (idempotent)
insert into public.poblacions_alies (poblacio_id, alies, llengua, oficial, font_id, font_descripcio, llicencia)
select
  p.id,
  v.alies,
  v.llengua::public.llengua_alies,
  v.oficial,
  f.id,
  'Wikidata Q166282 (noms català i italià de l''Alguer)',
  'CC0 1.0'
from public.poblacions p
cross join (
  values
    ('l''Alguer', 'ca', true),
    ('Alguer', 'ca', false),
    ('Alghero', 'it', true)
) as v(alies, llengua, oficial)
join public.fonts f on f.codi = 'wikidata'
where p.id_font = 'pob-baa85116cb'
  and p.codi_oficial = '090003'
on conflict (poblacio_id, alies, llengua) do nothing;

-- 4. Reassigna les dites de Viquidites amb lloc_text_font «Alguer» / «Alg.» de s'Alguer (Palamós) a l'Alguer (Sardenya)
update public.dites_llocs dl
set poblacio_id = alguer.id
from public.poblacions s_alguer,
     public.poblacions alguer
where s_alguer.id_font = 'pob-8b3b6ae9c6'
  and alguer.id_font = 'pob-baa85116cb'
  and alguer.codi_oficial = '090003'
  and dl.poblacio_id = s_alguer.id
  and dl.lloc_text_font in ('Alguer', 'Alg.')
  and not exists (
    select 1
    from public.dites_llocs existent
    where existent.dita_id = dl.dita_id
      and existent.poblacio_id = alguer.id
      and existent.capa = dl.capa
  );

-- 5. Vista d'autocompletat amb context clar quan manca comarca (p. ex. l'Alguer -> Sardenya, s'Alguer -> Palamós, Baix Empordà)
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
  and p.classificacio = 'lloc';

-- 6. Cerca de poblacions: normalitza apòstrofs tipogràfics a nom i àlies i prioritza coincidència exacta i municipis
create or replace function public.cerca_poblacions(p_text text)
returns table (id bigint, nom text, comarca text)
language sql
stable
set search_path to ''
as $$
  with q as (
    select replace(replace(replace(replace(public.normalitza(btrim(left(coalesce(p_text, ''), 60))),
      '’', ''''), chr(92), chr(92) || chr(92)), '%', chr(92) || '%'), '_', chr(92) || '_') as t
  ),
  candidats as (
    select
      a.id,
      a.nom_ca,
      a.comarca,
      a.tipus,
      case
        when replace(public.normalitza(a.nom_ca), '’', '''') = q.t then 0
        when replace(public.normalitza(a.nom_ca), '’', '''') like q.t || '%' then 1
        else 3
      end as ordre
    from public.v_poblacions_autocompletat a, q
    where char_length(q.t) >= 2
      and replace(public.normalitza(a.nom_ca), '’', '''') like '%' || q.t || '%'
    union all
    select
      a.id,
      a.nom_ca,
      a.comarca,
      a.tipus,
      case
        when replace(al.alies_norm, '’', '''') = q.t then 0
        else 2
      end as ordre
    from public.poblacions_alies al
    join public.v_poblacions_autocompletat a on a.id = al.poblacio_id, q
    where char_length(q.t) >= 2
      and replace(al.alies_norm, '’', '''') like q.t || '%'
  )
  select c.id, c.nom_ca, c.comarca
  from (
    select distinct on (k.id) k.*
    from candidats k
    order by k.id, k.ordre
  ) c
  order by
    c.ordre,
    case when c.tipus = 'municipi' then 0 else 1 end,
    char_length(c.nom_ca),
    c.nom_ca
  limit 8
$$;
