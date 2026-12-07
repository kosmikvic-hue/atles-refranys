-- Poblacions sense nom català (Estrateg, 7-12-2026, 22.36): es mostra el nom oficial de la font
-- (nom_font). Si no n'hi ha cap, la població no es mostra enlloc de públic (vistes públiques).
-- No s'inventa cap nom català.

alter table public.poblacions add column nom_font text;

alter table public.poblacions add column nom_public text
  generated always as (coalesce(nullif(btrim(nom_ca), ''), nullif(btrim(nom_font), ''))) stored;

create or replace view public.v_poblacions_resum with (security_invoker = true) as
select p.id, p.slug, p.nom_public as nom_ca, p.tipus, p.comarca, p.lat, p.lon, t.nom as territori,
  coalesce(sum(m.n_dites) filter (where m.capa = 'on_es_diu'), 0)::int as n_on_es_diu,
  coalesce(sum(m.n_dites) filter (where m.capa = 'sobre_lloc'), 0)::int as n_sobre_lloc
from public.poblacions p
left join public.territoris t on t.id = p.territori_id
left join public.v_mapa_capes m on m.poblacio_id = p.id
where p.nom_public is not null
group by p.id, t.nom;
