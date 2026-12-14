-- Etapa 2, peça 1: base de participació moderada i «Aporta el significat».
-- Criteri del Director de Seguretat (8-12-2026): rol limitat sense permisos de taula, esquema privat no
-- exposat a l'API, 0 polítiques d'escriptura a public, sal de xarxa diària esborrada als 2 dies i
-- quotes atòmiques (sense comprovar i després inserir).

create extension if not exists pgcrypto with schema extensions;

-- 1. Doble pany: cap política d'escriptura a public (B1-bis ja treu els permisos).
drop policy alta_propia on public.perfils;
drop policy edicio_propia on public.perfils;
drop policy alta_propia on public.aportacions;
drop policy decisio_gestor on public.aportacions;
drop policy alta_propia on public.jo_tambe_ho_dic;
drop policy baixa_propia on public.jo_tambe_ho_dic;
drop policy revisio_gestor on public.jo_tambe_ho_dic;
drop policy alta_propia on public.explicacions;
drop policy revisio_gestor on public.explicacions;
drop policy alta_gestor on public.registre_moderacio;
drop policy edicio_gestor on public.config_participacio;
drop policy gestio on public.poblacions;
drop policy gestio on public.poblacions_alies;
drop policy gestio on public.categories;
drop policy gestio on public.grups_tematics;
drop policy gestio on public.categories_grups;
drop policy gestio on public.categories_correspondencia;
drop policy gestio on public.dites;
drop policy gestio on public.dites_atribucions;
drop policy gestio on public.dites_categories;
drop policy gestio on public.dites_llocs;

create policy lectura_gestor on public.dites for select to authenticated
  using ((select public.es_gestor()));
create policy lectura_gestor on public.dites_atribucions for select to authenticated
  using ((select public.es_gestor()));
create policy lectura_gestor on public.dites_categories for select to authenticated
  using ((select public.es_gestor()));
create policy lectura_gestor on public.dites_llocs for select to authenticated
  using ((select public.es_gestor()));

-- 2. Explicacions de la comunitat: sempre entren «pendent»; l'aprovació la signa un moderador.
alter table public.explicacions add column declara_14_anys boolean not null default false;
alter table public.explicacions drop constraint explicacions_check;
alter table public.explicacions add constraint explicacions_aprovada_revisada check (
  estat <> 'aprovada'
  or (revisat_per is not null and (origen = 'usuari' or jsonb_array_length(fonts_verificacio) > 0))
);
alter table public.explicacions add constraint explicacions_usuari_valida check (
  origen <> 'usuari'
  or (declara_14_anys and char_length(significat) between 15 and 600)
);
create unique index explicacions_usuari_text_unic on public.explicacions
  (dita_id, md5(public.normalitza(significat))) where origen = 'usuari';
create index explicacions_pendents on public.explicacions (creat_el, id) where estat = 'pendent';

-- 3. Límits configurables per xarxa i globals (per tipus i dia; superats, es rebutja).
alter table public.config_participacio drop constraint config_participacio_clau_check;
alter table public.config_participacio add constraint config_participacio_clau_check check (clau in (
  'limit_refranys_nous_dia', 'limit_jo_tambe_dia', 'limit_explicacions_dia', 'limit_xarxa_dia', 'limit_global_dia'));
insert into public.config_participacio (clau, valor, descripcio) values
  ('limit_xarxa_dia', 20, 'Participacions de cada tipus per xarxa (hash amb sal diària) i dia'),
  ('limit_global_dia', 300, 'Participacions de cada tipus en total per dia (topall contra l''abús)');

-- 4. Esquema privat: no és a l'API de dades i només el fa servir el rol limitat del servidor.
create schema participacio;
revoke all on schema participacio from public;
alter default privileges in schema participacio revoke all on tables from public;
alter default privileges in schema participacio revoke execute on functions from public;

do $$
begin
  if not exists (select from pg_roles where rolname = 'atles_participacio') then
    create role atles_participacio nologin noinherit;
  end if;
end $$;
grant usage on schema participacio to atles_participacio;

create table participacio.sals_diaries (
  dia date primary key,
  sal bytea not null check (octet_length(sal) = 32)
);

create table participacio.comptadors (
  dia date not null,
  tipus text not null check (tipus in ('explicacio', 'jo_tambe', 'refrany_nou')),
  ambit text not null check (ambit in ('global', 'xarxa', 'dispositiu')),
  clau text not null check (clau = 'tots' or clau ~ '^[0-9a-f]{64}$'),
  n int not null check (n > 0),
  primary key (dia, tipus, ambit, clau)
);

alter table participacio.sals_diaries enable row level security;
alter table participacio.comptadors enable row level security;
revoke all on all tables in schema participacio from public, anon, authenticated, service_role;

create function participacio.avui() returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'Europe/Madrid')::date $$;

create function participacio.sal_xarxa() returns bytea
language plpgsql security definer
set search_path = ''
as $$
declare
  v_sal bytea;
begin
  insert into participacio.sals_diaries (dia, sal)
  values (participacio.avui(), extensions.gen_random_bytes(32))
  on conflict (dia) do nothing;
  select s.sal into v_sal from participacio.sals_diaries s where s.dia = participacio.avui();
  return v_sal;
end
$$;

create function participacio.purga_xarxa() returns void
language sql security definer
set search_path = ''
as $$
  delete from participacio.comptadors where dia < participacio.avui() - 1;
  delete from participacio.sals_diaries where dia < participacio.avui() - 1;
$$;

create function participacio.estat_retencio() returns table (comptadors_antics int, sals_antigues int)
language sql stable security definer
set search_path = ''
as $$
  select
    (select count(*)::int from participacio.comptadors where dia < participacio.avui() - 1),
    (select count(*)::int from participacio.sals_diaries where dia < participacio.avui() - 1)
$$;

create function participacio.limit_de(p_clau text) returns int
language sql stable
set search_path = ''
as $$ select c.valor from public.config_participacio c where c.clau = p_clau $$;

-- Suma 1 a cada àmbit amb un sol insert atòmic per àmbit; si algun és ple, llença AT429 i la
-- transacció (o el bloc que la crida) desfà també els altres increments.
create function participacio.consumeix_quota(p_tipus text, p_xarxa text, p_dispositiu text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_ambits text[] := array['global', 'xarxa', 'dispositiu'];
  v_claus text[] := array['tots', p_xarxa, p_dispositiu];
  v_limits int[] := array[
    participacio.limit_de('limit_global_dia'),
    participacio.limit_de('limit_xarxa_dia'),
    participacio.limit_de(case p_tipus
      when 'explicacio' then 'limit_explicacions_dia'
      when 'jo_tambe' then 'limit_jo_tambe_dia'
      when 'refrany_nou' then 'limit_refranys_nous_dia' end)];
  v_n int;
begin
  if p_xarxa is null then
    raise exception 'Cal el hash de xarxa per comptar la quota.' using errcode = '22023';
  end if;
  for i in 1 .. 3 loop
    continue when v_claus[i] is null;
    if v_limits[i] is null then
      raise exception 'Falta el límit de % a config_participacio.', v_ambits[i] using errcode = '22023';
    end if;
    v_n := null;
    insert into participacio.comptadors as c (dia, tipus, ambit, clau, n)
    values (participacio.avui(), p_tipus, v_ambits[i], v_claus[i], 1)
    on conflict (dia, tipus, ambit, clau) do update set n = c.n + 1 where c.n < v_limits[i]
    returning c.n into v_n;
    if v_n is null or v_n > v_limits[i] then
      raise exception 'Límit diari de participació' using errcode = 'AT429';
    end if;
  end loop;
end
$$;

-- 5. «Aporta el significat»: entra sempre «pendent». Resultats: rebut, limit, no-trobada,
-- ja-te-significat, invalid. Un text repetit per a la mateixa dita torna «rebut» sense gastar quota.
create function participacio.proposa_significat(
  p_dita text, p_significat text, p_declara_14_anys boolean, p_xarxa text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_declara_14_anys is not true or p_significat is null
     or char_length(p_significat) not between 15 and 600 then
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

  insert into public.explicacions (dita_id, significat, origen, estat, declara_14_anys)
  values (p_dita, p_significat, 'usuari', 'pendent', true)
  on conflict (dita_id, md5(public.normalitza(significat))) where origen = 'usuari' do nothing;
  return 'rebut';
end
$$;

revoke all on all functions in schema participacio from public, anon, authenticated, service_role;
grant execute on function participacio.sal_xarxa() to atles_participacio;
grant execute on function participacio.proposa_significat(text, text, boolean, text) to atles_participacio;
grant execute on function participacio.purga_xarxa() to atles_participacio;
grant execute on function participacio.estat_retencio() to atles_participacio;

-- 6. Moderació des del panell: la sessió del moderador (JWT d'Auth) crida aquestes funcions per
-- l'API. Comproven es_gestor(); anon no les pot executar.
create function public.explicacions_pendents()
returns table (id bigint, dita_id text, dita_text text, significat text, creat_el timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.es_gestor() then
    raise exception 'Només els moderadors poden veure la cua.' using errcode = '42501';
  end if;
  return query
    select e.id, e.dita_id, d.text, e.significat, e.creat_el
    from public.explicacions e
    join public.dites d on d.id = e.dita_id
    where e.estat = 'pendent' and e.origen = 'usuari'
    order by e.creat_el, e.id
    limit 200;
end
$$;

create function public.modera_explicacio(p_id bigint, p_decisio text)
returns table (resultat text, dita_id text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_moderador uuid := (select auth.uid());
  v_dita text;
  v_estat public.estat_revisio;
begin
  if v_moderador is null or not public.es_gestor() then
    raise exception 'Només els moderadors poden decidir.' using errcode = '42501';
  end if;
  if p_decisio is null or p_decisio not in ('accepta', 'rebutja') then
    raise exception 'Decisió desconeguda: %', p_decisio using errcode = '22023';
  end if;

  select e.dita_id, e.estat into v_dita, v_estat
  from public.explicacions e
  where e.id = p_id and e.origen = 'usuari'
  for update;
  if not found then
    return query select 'no-trobada'::text, null::text;
    return;
  end if;
  if v_estat <> 'pendent' then
    return query select 'ja-decidida'::text, v_dita;
    return;
  end if;

  begin
    update public.explicacions
    set estat = case p_decisio when 'accepta' then 'aprovada' else 'rebutjada' end::public.estat_revisio,
        revisat_per = v_moderador,
        revisat_el = now()
    where id = p_id;
  exception when unique_violation then
    return query select 'ja-te-significat'::text, v_dita;
    return;
  end;

  insert into public.registre_moderacio (taula, fila_id, accio, usuari_id, detall)
  values ('explicacions', p_id::text, p_decisio, v_moderador, jsonb_build_object('dita_id', v_dita));

  return query select (case p_decisio when 'accepta' then 'acceptada' else 'rebutjada' end)::text, v_dita;
end
$$;

revoke all on function public.explicacions_pendents() from public, anon;
revoke all on function public.modera_explicacio(bigint, text) from public, anon;
grant execute on function public.explicacions_pendents() to authenticated;
grant execute on function public.modera_explicacio(bigint, text) to authenticated;
