-- «Jo també ho dic» no demana l'edat (decisió de Daniel, 7-12-2026): no es recull cap dada personal, només
-- el refrany, una població de l'autocompletat, la cessió i la versió de l'avís. Se'n treu la columna i el
-- paràmetre. Variants i refranys nous mantenen la declaració de 14 anys.

alter table public.jo_tambe_ho_dic drop constraint jo_tambe_ho_dic_autoria;
alter table public.jo_tambe_ho_dic drop column declara_14_anys;
alter table public.jo_tambe_ho_dic add constraint jo_tambe_ho_dic_autoria check (
  usuari_id is not null or dispositiu_hash is not null
  or (cedeix_llicencia and coalesce(versio_avis ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', false))
);

drop function participacio.diu_tambe(text, bigint, boolean, boolean, text, text);

-- Resultats: rebut, limit, no-trobada, poble-invalid, invalid.
create function participacio.diu_tambe(
  p_dita text, p_poblacio bigint, p_cedeix_llicencia boolean, p_versio_avis text, p_xarxa text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_cedeix_llicencia is not true or p_poblacio is null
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

  insert into public.jo_tambe_ho_dic (dita_id, poblacio_id, estat, cedeix_llicencia, versio_avis)
  values (p_dita, p_poblacio, 'pendent', true, p_versio_avis);
  return 'rebut';
end
$$;
revoke all on function participacio.diu_tambe(text, bigint, boolean, text, text)
  from public, anon, authenticated, service_role;
grant execute on function participacio.diu_tambe(text, bigint, boolean, text, text)
  to atles_participacio;
