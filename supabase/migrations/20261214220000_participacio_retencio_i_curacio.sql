-- Peça 1, segona volta: revisió P2 del Director de Seguretat (14-12-2026), validació del Curador de
-- Continguts i lliurament de privacitat de l'Advocat Tecnològic.

-- 1. Text de la comunitat sense caràcters de control, bidireccionals ni d'amplada zero, també a la BD.
alter table public.explicacions add constraint explicacions_usuari_sense_invisibles check (
  origen <> 'usuari'
  or significat !~ '[\x01-\x09\x0b-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]'
);

-- 2. Cessió expressa de la llicència CC BY-SA 4.0 i versió de l'avís acceptat.
alter table public.explicacions add column cedeix_llicencia boolean not null default false;
alter table public.explicacions add column versio_avis text;
alter table public.explicacions drop constraint explicacions_usuari_valida;
alter table public.explicacions add constraint explicacions_usuari_valida check (
  origen <> 'usuari'
  or (declara_14_anys and cedeix_llicencia and coalesce(versio_avis ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', false)
      and char_length(significat) between 15 and 600)
);

-- 3. Paràmetres: termini de conservació (PROVISIONAL) i límits dels enllaços del panell.
alter table public.config_participacio drop constraint config_participacio_clau_check;
alter table public.config_participacio add constraint config_participacio_clau_check check (clau in (
  'limit_refranys_nous_dia', 'limit_jo_tambe_dia', 'limit_explicacions_dia', 'limit_xarxa_dia', 'limit_global_dia',
  'termini_propostes_mesos', 'limit_panell_xarxa_dia', 'limit_panell_global_dia'));
insert into public.config_participacio (clau, valor, descripcio) values
  ('termini_propostes_mesos', 12,
   'PROVISIONAL (14-12-2026, ho ha de decidir Daniel): mesos que es conserven les propostes pendents o rebutjades'),
  ('limit_panell_xarxa_dia', 5, 'Enllaços d''accés al panell demanats per xarxa i dia'),
  ('limit_panell_global_dia', 30, 'Enllaços d''accés al panell demanats en total per dia');

alter table participacio.comptadors drop constraint comptadors_tipus_check;
alter table participacio.comptadors add constraint comptadors_tipus_check
  check (tipus in ('explicacio', 'jo_tambe', 'refrany_nou', 'panell'));

-- 4. Retenció: propostes pendents o rebutjades més antigues que el termini.
create function participacio.purga_propostes() returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_mesos int := participacio.limit_de('termini_propostes_mesos');
  v_n int;
begin
  if v_mesos is null or v_mesos < 1 then
    raise exception 'Falta termini_propostes_mesos a config_participacio.' using errcode = '22023';
  end if;
  delete from public.explicacions e
  where e.origen = 'usuari' and e.estat in ('pendent', 'rebutjada')
    and e.creat_el < now() - make_interval(months => v_mesos);
  get diagnostics v_n = row_count;
  return v_n;
end
$$;

drop function participacio.estat_retencio();
create function participacio.estat_retencio()
returns table (comptadors_antics int, sals_antigues int, propostes_caducades int)
language sql stable security definer
set search_path = ''
as $$
  select
    (select count(*)::int from participacio.comptadors where dia < participacio.avui() - 1),
    (select count(*)::int from participacio.sals_diaries where dia < participacio.avui() - 1),
    (select count(*)::int from public.explicacions e
      where e.origen = 'usuari' and e.estat in ('pendent', 'rebutjada')
        and e.creat_el < now() - make_interval(months => participacio.limit_de('termini_propostes_mesos')))
$$;

-- 5. Quotes reutilitzables i quota dels enllaços del panell.
create function participacio.compta(p_tipus text, p_ambit text, p_clau text, p_limit int)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_n int;
begin
  if p_limit is null then
    raise exception 'Falta el límit de % (%) a config_participacio.', p_tipus, p_ambit using errcode = '22023';
  end if;
  insert into participacio.comptadors as c (dia, tipus, ambit, clau, n)
  values (participacio.avui(), p_tipus, p_ambit, p_clau, 1)
  on conflict (dia, tipus, ambit, clau) do update set n = c.n + 1 where c.n < p_limit
  returning c.n into v_n;
  if v_n is null or v_n > p_limit then
    raise exception 'Límit diari de participació' using errcode = 'AT429';
  end if;
end
$$;

create function participacio.consumeix_enllac_panell(p_xarxa text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_xarxa is null or p_xarxa !~ '^[0-9a-f]{64}$' then
    raise exception 'Cal el hash de xarxa per comptar la quota.' using errcode = '22023';
  end if;
  perform participacio.purga_xarxa();
  begin
    perform participacio.compta('panell', 'global', 'tots', participacio.limit_de('limit_panell_global_dia'));
    perform participacio.compta('panell', 'xarxa', p_xarxa, participacio.limit_de('limit_panell_xarxa_dia'));
  exception when sqlstate 'AT429' then
    return false;
  end;
  return true;
end
$$;

-- 6. «Aporta el significat» amb la cessió i la versió de l'avís.
drop function participacio.proposa_significat(text, text, boolean, text);
create function participacio.proposa_significat(
  p_dita text, p_significat text, p_declara_14_anys boolean, p_cedeix_llicencia boolean,
  p_versio_avis text, p_xarxa text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_declara_14_anys is not true or p_cedeix_llicencia is not true
     or p_versio_avis is null or p_versio_avis !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or p_significat is null or char_length(p_significat) not between 15 and 600
     or p_significat ~ '[\x01-\x09\x0b-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]' then
    return 'invalid';
  end if;
  if not exists (select 1 from public.dites d where d.id = p_dita and d.publica) then
    return 'no-trobada';
  end if;
  if exists (select 1 from public.explicacions e where e.dita_id = p_dita and e.estat = 'aprovada') then
    return 'ja-te-significat';
  end if;
  if exists (
    select 1 from public.explicacions e
    where e.dita_id = p_dita and e.origen = 'usuari'
      and md5(public.normalitza(e.significat)) = md5(public.normalitza(p_significat))
  ) then
    return 'rebut';
  end if;

  perform participacio.purga_xarxa();
  begin
    perform participacio.consumeix_quota('explicacio', p_xarxa, null);
  exception when sqlstate 'AT429' then
    return 'limit';
  end;

  insert into public.explicacions
    (dita_id, significat, origen, estat, declara_14_anys, cedeix_llicencia, versio_avis)
  values (p_dita, p_significat, 'usuari', 'pendent', true, true, p_versio_avis)
  on conflict (dita_id, md5(public.normalitza(significat))) where origen = 'usuari' do nothing;
  return 'rebut';
end
$$;

revoke all on all functions in schema participacio from public, anon, authenticated, service_role;
grant execute on function participacio.sal_xarxa() to atles_participacio;
grant execute on function participacio.proposa_significat(text, text, boolean, boolean, text, text)
  to atles_participacio;
grant execute on function participacio.purga_xarxa() to atles_participacio;
grant execute on function participacio.estat_retencio() to atles_participacio;
grant execute on function participacio.consumeix_enllac_panell(text) to atles_participacio;

-- 7. Purga programada: la sal i els comptadors s'esborren encara que no hi hagi enviaments (B1 de la
-- revisió P2). pg_cron és a Supabase; en local i a la CI no hi és i la purga només es fa en cada enviament.
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron no és disponible (%): no es programa la purga.', sqlerrm;
  end;
  if exists (select from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('atles-purga-xarxa', '7 * * * *', 'select participacio.purga_xarxa()');
    perform cron.schedule('atles-purga-propostes', '17 3 * * *', 'select participacio.purga_propostes()');
  end if;
end $$;

-- 8. Els registres d'error de Postgres no han de copiar els paràmetres (text i hash) del rol limitat.
-- És un paràmetre de superusuari: si el rol de la migració no el pot fixar, ho diu i la llista de llançament
-- (docs/desplegament.md) ho fa comprovar.
do $$
begin
  alter role atles_participacio set log_parameter_max_length_on_error = 0;
exception when insufficient_privilege then
  raise notice 'No s''ha pogut fixar log_parameter_max_length_on_error per a atles_participacio: %', sqlerrm;
end $$;

-- 9. Classificació dels llocs (Curador, 14-12-2026): «andorrans» és un gentilici i «càmping» està per
-- verificar. Les dades noves la reben de dades/font/poblacions_classificacio.csv a la importació.
alter table public.poblacions add column classificacio text not null default 'lloc'
  check (classificacio in ('lloc', 'no_es_lloc', 'per_verificar'));
update public.poblacions set classificacio = 'no_es_lloc' where id_font = 'pob-3e8d6f80f6';
update public.poblacions set classificacio = 'per_verificar' where id_font = 'pob-67352990b3';

create or replace view public.v_poblacions_resum with (security_invoker = true) as
select p.id, p.slug, p.nom_public as nom_ca, p.tipus, p.comarca, p.lat, p.lon, t.nom as territori,
  coalesce(sum(m.n_dites) filter (where m.capa = 'on_es_diu'), 0)::int as n_on_es_diu,
  coalesce(sum(m.n_dites) filter (where m.capa = 'sobre_lloc'), 0)::int as n_sobre_lloc
from public.poblacions p
left join public.territoris t on t.id = p.territori_id
left join public.v_mapa_capes m on m.poblacio_id = p.id
where p.nom_public is not null and p.classificacio <> 'no_es_lloc'
group by p.id, t.nom;

create view public.v_poblacions_autocompletat with (security_invoker = true) as
select p.id, p.slug, p.nom_public as nom_ca, p.tipus, p.comarca
from public.poblacions p
where p.nom_public is not null and p.classificacio = 'lloc';
grant select on public.v_poblacions_autocompletat to anon, authenticated;
