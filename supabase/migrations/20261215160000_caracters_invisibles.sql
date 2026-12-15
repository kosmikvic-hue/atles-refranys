-- M2 (revisió del Director de Seguretat, 15-12-2026): el filtre de caràcters invisibles també cobreix
-- U+00AD (guionet suau), U+061C (marca d'alfabet àrab), U+2028 i U+2029 (separadors de línia i paràgraf)
-- i U+2060-U+2064 (word joiner i similars). Taules i funcions de significat, variant i refrany nou.

alter table public.explicacions drop constraint explicacions_usuari_sense_invisibles;
alter table public.explicacions add constraint explicacions_usuari_sense_invisibles CHECK (((origen <> 'usuari'::text) OR (significat !~ '[\x01-\x09\x0b-\x1f\x7f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]'::text)));

alter table public.aportacions drop constraint aportacions_text_valid;
alter table public.aportacions add constraint aportacions_text_valid CHECK (((tipus <> ALL (ARRAY['variant'::text, 'nova_dita'::text])) OR (((char_length(text_proposat) >= 5) AND (char_length(text_proposat) <= 300)) AND (text_proposat !~ '[\x01-\x1f\x7f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]'::text))));

CREATE OR REPLACE FUNCTION participacio.proposa_significat(p_dita text, p_significat text, p_declara_14_anys boolean, p_cedeix_llicencia boolean, p_versio_avis text, p_xarxa text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_declara_14_anys is not true or p_cedeix_llicencia is not true
     or p_versio_avis is null or p_versio_avis !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or p_significat is null or char_length(p_significat) not between 15 and 600
     or p_significat ~ '[\x01-\x09\x0b-\x1f\x7f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]' then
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
$function$;

CREATE OR REPLACE FUNCTION participacio.proposa_variant(p_dita text, p_text text, p_poblacio bigint, p_declara_14_anys boolean, p_cedeix_llicencia boolean, p_versio_avis text, p_xarxa text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_declara_14_anys is not true or p_cedeix_llicencia is not true
     or p_versio_avis is null or p_versio_avis !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or p_text is null or char_length(p_text) not between 5 and 300
     or p_text ~ '[\x01-\x1f\x7f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]'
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
$function$;

CREATE OR REPLACE FUNCTION participacio.proposa_refrany(p_text text, p_poblacio bigint, p_declara_14_anys boolean, p_cedeix_llicencia boolean, p_versio_avis text, p_xarxa text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_declara_14_anys is not true or p_cedeix_llicencia is not true
     or p_versio_avis is null or p_versio_avis !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or p_text is null or char_length(p_text) not between 5 and 300
     or p_text ~ '[\x01-\x1f\x7f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]'
     or public.text_estricte(p_text) = '' then
    return 'invalid';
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
    where a.tipus = 'nova_dita' and a.autor_id is null
      and public.text_estricte(a.text_proposat) = public.text_estricte(p_text)
  ) then
    return 'rebut';
  end if;

  perform participacio.purga_xarxa();
  begin
    perform participacio.consumeix_quota('refrany_nou', p_xarxa, null);
  exception when sqlstate 'AT429' then
    return 'limit';
  end;

  insert into public.aportacions
    (tipus, text_proposat, poblacio_id, capa, estat, declara_14_anys, accepta_llicencia, versio_avis)
  values ('nova_dita', p_text, p_poblacio,
    case when p_poblacio is null then null else 'on_es_diu' end::public.capa_mapa,
    'pendent', true, true, p_versio_avis)
  on conflict do nothing;
  return 'rebut';
end
$function$;

