-- Significat fins a 1.200 caràcters (aprovat per Daniel Bosch el 25-12-2026, 21.15 CET).
-- Només canvia el màxim de 600 a 1.200; la resta de comprovacions, security definer, search_path i permisos es mantenen.

alter table public.explicacions drop constraint explicacions_usuari_valida;
alter table public.explicacions add constraint explicacions_usuari_valida check (
  origen <> 'usuari'
  or (declara_14_anys and cedeix_llicencia and coalesce(versio_avis ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', false)
      and char_length(significat) between 15 and 1200)
);

CREATE OR REPLACE FUNCTION participacio.proposa_significat(p_dita text, p_significat text, p_declara_14_anys boolean, p_cedeix_llicencia boolean, p_versio_avis text, p_xarxa text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_declara_14_anys is not true or p_cedeix_llicencia is not true
     or p_versio_avis is null or p_versio_avis !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or p_significat is null or char_length(p_significat) not between 15 and 1200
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
