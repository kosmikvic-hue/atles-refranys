-- Peça 2: «Jo també ho dic» amb el poble on es diu la dita.
-- Decisió de Daniel (15-12-2026): minimització. Només el refrany, una població de l'autocompletat, la
-- declaració d'edat, la cessió i la versió de l'avís; cap dada de contacte ni text lliure. Les propostes
-- pendents o rebutjades es purguen al termini de termini_propostes_mesos (1 mes) amb la purga diària.

-- 1. Dades mínimes d'una resposta anònima: entra sempre «pendent».
alter table public.jo_tambe_ho_dic add column declara_14_anys boolean not null default false;
alter table public.jo_tambe_ho_dic add column cedeix_llicencia boolean not null default false;
alter table public.jo_tambe_ho_dic add column versio_avis text;
alter table public.jo_tambe_ho_dic drop constraint jo_tambe_ho_dic_check;
alter table public.jo_tambe_ho_dic add constraint jo_tambe_ho_dic_autoria check (
  usuari_id is not null or dispositiu_hash is not null
  or (declara_14_anys and cedeix_llicencia and coalesce(versio_avis ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', false))
);
create index jo_tambe_pendents on public.jo_tambe_ho_dic (creat_el, id) where estat = 'pendent';

-- 2. Autocompletat de poblacions: sense accents, també pels àlies en castellà o francès, i només
-- poblacions classificades com a «lloc». Els comodins de LIKE de l'entrada s'escapen.
create function public.cerca_poblacions(p_text text)
returns table (id bigint, nom text, comarca text)
language sql stable security invoker
set search_path = ''
as $$
  with q as (
    select replace(replace(replace(replace(public.normalitza(btrim(left(coalesce(p_text, ''), 60))),
      '’', ''''), chr(92), chr(92) || chr(92)), '%', chr(92) || '%'), '_', chr(92) || '_') as t
  ),
  candidats as (
    select a.id, a.nom_ca, a.comarca,
      case when replace(public.normalitza(a.nom_ca), '’', '''') like q.t || '%' then 0 else 1 end as ordre
    from public.v_poblacions_autocompletat a, q
    where char_length(q.t) >= 2 and replace(public.normalitza(a.nom_ca), '’', '''') like '%' || q.t || '%'
    union all
    select a.id, a.nom_ca, a.comarca, 2
    from public.poblacions_alies al
    join public.v_poblacions_autocompletat a on a.id = al.poblacio_id, q
    where char_length(q.t) >= 2 and al.alies_norm like q.t || '%'
  )
  select c.id, c.nom_ca, c.comarca
  from (select distinct on (k.id) k.* from candidats k order by k.id, k.ordre) c
  order by c.ordre, char_length(c.nom_ca), c.nom_ca
  limit 8
$$;
revoke all on function public.cerca_poblacions(text) from public;
grant execute on function public.cerca_poblacions(text) to anon, authenticated;

-- 3. Llocs on la comunitat diu el refrany (només respostes aprovades).
create function public.llocs_comunitat(p_dita text)
returns table (slug text, nom text, tipus public.tipus_poblacio, comarca text, lat double precision,
  lon double precision, persones int)
language sql stable security definer
set search_path = ''
as $$
  select p.slug, p.nom_public, p.tipus, p.comarca, p.lat, p.lon, count(*)::int
  from public.jo_tambe_ho_dic j
  join public.dites d on d.id = j.dita_id and d.publica
  join public.poblacions p on p.id = j.poblacio_id and p.nom_public is not null
  where j.dita_id = p_dita and j.estat = 'aprovada'
  group by p.id
$$;
revoke all on function public.llocs_comunitat(text) from public;
grant execute on function public.llocs_comunitat(text) to anon, authenticated;

-- 4. Enviament des del servidor (rol limitat). Resultats: rebut, limit, no-trobada, poble-invalid, invalid.
create function participacio.diu_tambe(
  p_dita text, p_poblacio bigint, p_declara_14_anys boolean, p_cedeix_llicencia boolean,
  p_versio_avis text, p_xarxa text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_declara_14_anys is not true or p_cedeix_llicencia is not true or p_poblacio is null
     or p_versio_avis is null or p_versio_avis !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return 'invalid';
  end if;
  if not exists (select 1 from public.dites d where d.id = p_dita and d.publica) then
    return 'no-trobada';
  end if;
  if not exists (select 1 from public.v_poblacions_autocompletat a where a.id = p_poblacio) then
    return 'poble-invalid';
  end if;

  perform participacio.purga_xarxa();
  begin
    perform participacio.consumeix_quota('jo_tambe', p_xarxa, null);
  exception when sqlstate 'AT429' then
    return 'limit';
  end;

  insert into public.jo_tambe_ho_dic
    (dita_id, poblacio_id, estat, declara_14_anys, cedeix_llicencia, versio_avis)
  values (p_dita, p_poblacio, 'pendent', true, true, p_versio_avis);
  return 'rebut';
end
$$;
revoke all on function participacio.diu_tambe(text, bigint, boolean, boolean, text, text)
  from public, anon, authenticated, service_role;
grant execute on function participacio.diu_tambe(text, bigint, boolean, boolean, text, text)
  to atles_participacio;

-- 5. Moderació des del panell.
create function participacio.moderador_actual() returns uuid
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_moderador uuid := (select auth.uid());
begin
  if v_moderador is null or not public.es_gestor() then
    raise exception 'Només els moderadors poden moderar.' using errcode = '42501';
  end if;
  return v_moderador;
end
$$;
revoke all on function participacio.moderador_actual() from public, anon, authenticated, service_role;

create function public.jo_tambe_pendents()
returns table (id bigint, dita_id text, dita_text text, poble text, comarca text, creat_el timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform participacio.moderador_actual();
  return query
    select j.id, j.dita_id, d.text, p.nom_public, p.comarca, j.creat_el
    from public.jo_tambe_ho_dic j
    join public.dites d on d.id = j.dita_id
    join public.poblacions p on p.id = j.poblacio_id
    where j.estat = 'pendent'
    order by j.creat_el, j.id
    limit 200;
end
$$;

create function public.modera_jo_tambe(p_id bigint, p_decisio text)
returns table (resultat text, dita_id text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_moderador uuid := participacio.moderador_actual();
  v_dita text;
  v_estat public.estat_revisio;
begin
  if p_decisio is null or p_decisio not in ('accepta', 'rebutja') then
    raise exception 'Decisió desconeguda: %', p_decisio using errcode = '22023';
  end if;
  select j.dita_id, j.estat into v_dita, v_estat from public.jo_tambe_ho_dic j where j.id = p_id for update;
  if not found then
    return query select 'no-trobada'::text, null::text;
    return;
  end if;
  if v_estat <> 'pendent' then
    return query select 'ja-decidida'::text, v_dita;
    return;
  end if;
  update public.jo_tambe_ho_dic
  set estat = case p_decisio when 'accepta' then 'aprovada' else 'rebutjada' end::public.estat_revisio
  where id = p_id;
  insert into public.registre_moderacio (taula, fila_id, accio, usuari_id, detall)
  values ('jo_tambe_ho_dic', p_id::text, p_decisio, v_moderador, jsonb_build_object('dita_id', v_dita));
  return query select (case p_decisio when 'accepta' then 'acceptada' else 'rebutjada' end)::text, v_dita;
end
$$;

revoke all on function public.jo_tambe_pendents() from public, anon;
revoke all on function public.modera_jo_tambe(bigint, text) from public, anon;
grant execute on function public.jo_tambe_pendents() to authenticated;
grant execute on function public.modera_jo_tambe(bigint, text) to authenticated;

-- 6. Retenció comuna de totes les propostes de la comunitat (significats, «Jo també ho dic», variants i
-- refranys nous): les pendents o rebutjades s'esborren en passar termini_propostes_mesos.
create or replace function participacio.purga_propostes() returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_mesos int := participacio.limit_de('termini_propostes_mesos');
  v_limit timestamptz;
  v_n int;
  v_total int := 0;
begin
  if v_mesos is null or v_mesos < 1 then
    raise exception 'Falta termini_propostes_mesos a config_participacio.' using errcode = '22023';
  end if;
  v_limit := now() - make_interval(months => v_mesos);
  delete from public.explicacions e
  where e.origen = 'usuari' and e.estat in ('pendent', 'rebutjada') and e.creat_el < v_limit;
  get diagnostics v_n = row_count;
  v_total := v_total + v_n;
  delete from public.jo_tambe_ho_dic j where j.estat in ('pendent', 'rebutjada') and j.creat_el < v_limit;
  get diagnostics v_n = row_count;
  v_total := v_total + v_n;
  delete from public.aportacions a where a.estat in ('pendent', 'rebutjada') and a.creat_el < v_limit;
  get diagnostics v_n = row_count;
  return v_total + v_n;
end
$$;

create or replace function participacio.estat_retencio()
returns table (comptadors_antics int, sals_antigues int, propostes_caducades int, moderadors_caducats int)
language sql stable security definer
set search_path = ''
as $$
  with l as (select now() - make_interval(months => participacio.limit_de('termini_propostes_mesos')) as t)
  select
    (select count(*)::int from participacio.comptadors where dia < participacio.avui() - 1),
    (select count(*)::int from participacio.sals_diaries where dia < participacio.avui() - 1),
    (select count(*)::int from public.explicacions e, l
      where e.origen = 'usuari' and e.estat in ('pendent', 'rebutjada') and e.creat_el < l.t)
    + (select count(*)::int from public.jo_tambe_ho_dic j, l
      where j.estat in ('pendent', 'rebutjada') and j.creat_el < l.t)
    + (select count(*)::int from public.aportacions a, l
      where a.estat in ('pendent', 'rebutjada') and a.creat_el < l.t),
    (select count(*)::int from public.perfils p
      where p.rol not in ('moderador', 'admin') and p.baixa_el < now() - interval '6 months')
$$;
revoke all on function participacio.purga_propostes() from public, anon, authenticated, service_role;
revoke all on function participacio.estat_retencio() from public, anon, authenticated, service_role;
grant execute on function participacio.estat_retencio() to atles_participacio;
