-- Peça 4: «Aporta un refrany nou», moderat al panell.
-- Dades mínimes (decisió de Daniel, 15-12-2026): el text del refrany, opcionalment una població de
-- l'autocompletat, la declaració d'edat, la cessió i la versió de l'avís. La cua, la decisió, la publicació,
-- l'esborrament a petició i la retenció són els de la peça 3 (aportacions).

-- Resultats: rebut, limit, ja-existeix, poble-invalid, invalid. Un refrany repetit torna «rebut».
create function participacio.proposa_refrany(
  p_text text, p_poblacio bigint, p_declara_14_anys boolean, p_cedeix_llicencia boolean,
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
$$;
revoke all on function participacio.proposa_refrany(text, bigint, boolean, boolean, text, text)
  from public, anon, authenticated, service_role;
grant execute on function participacio.proposa_refrany(text, bigint, boolean, boolean, text, text)
  to atles_participacio;
