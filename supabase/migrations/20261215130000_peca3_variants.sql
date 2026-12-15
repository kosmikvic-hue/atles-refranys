-- Peça 3: «Proposa una variant» d'una dita, moderada al panell.
-- Dades mínimes (decisió de Daniel, 15-12-2026): el text de la variant, el refrany de base, opcionalment una
-- població de l'autocompletat, la declaració d'edat, la cessió i la versió de l'avís. Res més.

-- 1. Mateixa normalització que dites.text_norm (normalitzaEstricte de src/domini/text.ts).
create function public.text_estricte(p text) returns text
language sql immutable strict parallel safe
set search_path = ''
as $$
  select regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary,
    replace(replace(p, 'l·l', 'll'), 'l.l', 'll'))), '[^a-z0-9]+', '', 'g')
$$;

-- 2. Aportacions anònimes: sempre amb edat, cessió i versió; text curt i sense caràcters invisibles.
alter table public.aportacions add column declara_14_anys boolean not null default false;
alter table public.aportacions add column versio_avis text;
alter table public.aportacions drop constraint aportacions_check;
alter table public.aportacions add constraint aportacions_autoria check (
  autor_id is not null or dispositiu_hash is not null
  or (declara_14_anys and accepta_llicencia and coalesce(versio_avis ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', false))
);
alter table public.aportacions add constraint aportacions_text_valid check (
  tipus not in ('variant', 'nova_dita')
  or (char_length(text_proposat) between 5 and 300
      and text_proposat !~ '[\x01-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]')
);
create unique index aportacions_anonimes_text_unic on public.aportacions
  (tipus, coalesce(dita_id, ''), public.text_estricte(text_proposat))
  where autor_id is null and tipus in ('variant', 'nova_dita');
create index aportacions_pendents on public.aportacions (creat_el, id) where estat = 'pendent';

alter table participacio.comptadors drop constraint comptadors_tipus_check;
alter table participacio.comptadors add constraint comptadors_tipus_check
  check (tipus in ('explicacio', 'jo_tambe', 'variant', 'refrany_nou', 'panell'));

-- 3. Enviament des del servidor. Resultats: rebut, limit, no-trobada, ja-existeix, poble-invalid, invalid.
-- Una variant que ja és a l'Atles (mateix text normalitzat) no es desa; una de repetida torna «rebut».
create function participacio.proposa_variant(
  p_dita text, p_text text, p_poblacio bigint, p_declara_14_anys boolean, p_cedeix_llicencia boolean,
  p_versio_avis text, p_xarxa text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_declara_14_anys is not true or p_cedeix_llicencia is not true
     or p_versio_avis is null or p_versio_avis !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or p_text is null or char_length(p_text) not between 5 and 300
     or p_text ~ '[\x01-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]'
     or public.text_estricte(p_text) = '' then
    return 'invalid';
  end if;
  if not exists (select 1 from public.dites d where d.id = p_dita and d.publica) then
    return 'no-trobada';
  end if;
  if exists (select 1 from public.dites d where d.text_norm = public.text_estricte(p_text)) then
    return 'ja-existeix';
  end if;
  if p_poblacio is not null
     and not exists (select 1 from public.v_poblacions_autocompletat a where a.id = p_poblacio) then
    return 'poble-invalid';
  end if;
  if exists (
    select 1 from public.aportacions a
    where a.tipus = 'variant' and a.autor_id is null and a.dita_id = p_dita
      and public.text_estricte(a.text_proposat) = public.text_estricte(p_text)
  ) then
    return 'rebut';
  end if;

  perform participacio.purga_xarxa();
  begin
    perform participacio.consumeix_quota('variant', p_xarxa, null);
  exception when sqlstate 'AT429' then
    return 'limit';
  end;

  insert into public.aportacions
    (tipus, dita_id, text_proposat, poblacio_id, capa, estat, declara_14_anys, accepta_llicencia, versio_avis)
  values ('variant', p_dita, p_text, p_poblacio, case when p_poblacio is null then null else 'on_es_diu' end::public.capa_mapa,
    'pendent', true, true, p_versio_avis)
  on conflict do nothing;
  return 'rebut';
end
$$;
revoke all on function participacio.proposa_variant(text, text, bigint, boolean, boolean, text, text)
  from public, anon, authenticated, service_role;
grant execute on function participacio.proposa_variant(text, text, bigint, boolean, boolean, text, text)
  to atles_participacio;

-- 4. Moderació: la cua d'aportacions (variants i, a la peça 4, refranys nous) i la decisió. En acceptar una
-- variant, es publica com a dita de la comunitat (origen «usuari») lligada a la forma principal, amb el poble
-- a la capa «on es diu» si n'hi ha.
create function public.aportacions_pendents()
returns table (id bigint, tipus text, dita_id text, dita_text text, text_proposat text, poble text,
  comarca text, creat_el timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform participacio.moderador_actual();
  return query
    select a.id, a.tipus, a.dita_id, d.text, a.text_proposat, p.nom_public, p.comarca, a.creat_el
    from public.aportacions a
    left join public.dites d on d.id = a.dita_id
    left join public.poblacions p on p.id = a.poblacio_id
    where a.estat = 'pendent' and a.tipus in ('variant', 'nova_dita')
    order by a.creat_el, a.id
    limit 200;
end
$$;

create function participacio.publica_aportacio(p_text text, p_principal text, p_poblacio bigint)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_norm text := public.text_estricte(p_text);
  v_id text := 'us-' || substr(md5(public.text_estricte(p_text)), 1, 12);
begin
  insert into public.dites (id, text, text_norm, tipus, principal_id, origen, estat)
  values (v_id, p_text, v_norm, case when p_principal is null then 'principal' else 'variant' end::public.tipus_dita,
    p_principal, 'usuari', 'publicada');
  if p_poblacio is not null then
    insert into public.dites_llocs (dita_id, poblacio_id, lloc_text_font, capa, confianca, motiu, origen, estat)
    select v_id, p.id, p.nom_public, 'on_es_diu', 'mitjana', 'Aportació de la comunitat revisada al panell',
      'usuari', 'aprovada'
    from public.poblacions p where p.id = p_poblacio and p.nom_public is not null;
  end if;
  return v_id;
end
$$;
revoke all on function participacio.publica_aportacio(text, text, bigint) from public, anon, authenticated, service_role;

create function public.modera_aportacio(p_id bigint, p_decisio text)
returns table (resultat text, dita_id text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_moderador uuid := participacio.moderador_actual();
  v_a public.aportacions%rowtype;
  v_principal text;
  v_publicada text;
begin
  if p_decisio is null or p_decisio not in ('accepta', 'rebutja') then
    raise exception 'Decisió desconeguda: %', p_decisio using errcode = '22023';
  end if;
  select * into v_a from public.aportacions a
  where a.id = p_id and a.tipus in ('variant', 'nova_dita')
  for update;
  if not found then
    return query select 'no-trobada'::text, null::text;
    return;
  end if;
  if v_a.estat <> 'pendent' then
    return query select 'ja-decidida'::text, v_a.dita_id;
    return;
  end if;

  if p_decisio = 'accepta' then
    if v_a.tipus = 'variant' then
      select coalesce(d.principal_id, d.id) into v_principal from public.dites d where d.id = v_a.dita_id and d.publica;
      if v_principal is null then
        return query select 'no-trobada'::text, v_a.dita_id;
        return;
      end if;
    end if;
    begin
      v_publicada := participacio.publica_aportacio(v_a.text_proposat, v_principal, v_a.poblacio_id);
    exception when unique_violation then
      return query select 'ja-existeix'::text, v_a.dita_id;
      return;
    end;
  end if;

  update public.aportacions
  set estat = case p_decisio when 'accepta' then 'aprovada' else 'rebutjada' end::public.estat_revisio,
      revisat_per = v_moderador,
      revisat_el = now(),
      dita_id = coalesce(v_a.dita_id, v_publicada)
  where id = p_id;
  insert into public.registre_moderacio (taula, fila_id, accio, usuari_id, detall)
  values ('aportacions', p_id::text, p_decisio, v_moderador,
    jsonb_build_object('tipus', v_a.tipus, 'dita_id', coalesce(v_a.dita_id, v_publicada), 'publicada', v_publicada));
  return query select (case p_decisio when 'accepta' then 'acceptada' else 'rebutjada' end)::text,
    coalesce(v_a.dita_id, v_publicada);
end
$$;

-- 5. Esborrament a petició pel text exacte (sense accents ni majúscules). Al registre no en queda el text.
create function public.esborra_aportacio_a_peticio(p_text text)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_gestor uuid := (select auth.uid());
  v_id bigint;
  v_n int := 0;
begin
  if not ((v_gestor is not null and public.es_gestor())
          or (current_setting('role') = 'none' and session_user in ('postgres', 'supabase_admin'))) then
    raise exception 'Només les persones moderadores o l''administració de la base de dades poden esborrar a petició.'
      using errcode = '42501';
  end if;
  if p_text is null or char_length(btrim(p_text)) < 5 then
    raise exception 'Cal el text exacte de la proposta.' using errcode = '22023';
  end if;
  for v_id in
    delete from public.aportacions a
    where a.autor_id is null and a.tipus in ('variant', 'nova_dita')
      and public.text_estricte(a.text_proposat) = public.text_estricte(p_text)
    returning a.id
  loop
    insert into public.registre_moderacio (taula, fila_id, accio, usuari_id, detall)
    values ('aportacions', v_id::text, 'esborra_a_peticio', v_gestor, null);
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

revoke all on function public.text_estricte(text) from public, anon, authenticated;
revoke all on function public.aportacions_pendents() from public, anon;
revoke all on function public.modera_aportacio(bigint, text) from public, anon;
revoke all on function public.esborra_aportacio_a_peticio(text) from public, anon;
grant execute on function public.aportacions_pendents() to authenticated;
grant execute on function public.modera_aportacio(bigint, text) to authenticated;
grant execute on function public.esborra_aportacio_a_peticio(text) to authenticated;
