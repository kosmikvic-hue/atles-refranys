-- B1 (revisió del Director de Seguretat, 15-12-2026): l'esborrament a petició d'una variant o d'un refrany
-- ja acceptat també treu de la fitxa la dita publicada (public.dites i, en cascada, dites_llocs, «Jo també ho
-- dic» i altres dependents). L'identificador és el mateix que calcula participacio.publica_aportacio:
-- 'us-' + els 12 primers caràcters de l'md5 del text normalitzat.
-- Les variants publicades que penjaven de la dita esborrada es queden com a refranys principals; les
-- propostes de variant que encara hi penjaven s'esborren. Retorna el nombre de files esborrades
-- (propostes + dita publicada). Al registre no en queda mai el text.

create or replace function public.esborra_aportacio_a_peticio(p_text text)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_gestor uuid := (select auth.uid());
  v_id bigint;
  v_n int := 0;
  v_dita text;
begin
  if not ((v_gestor is not null and public.es_gestor())
          or (current_setting('role') = 'none' and session_user in ('postgres', 'supabase_admin'))) then
    raise exception 'Només les persones moderadores o l''administració de la base de dades poden esborrar a petició.'
      using errcode = '42501';
  end if;
  if p_text is null or char_length(btrim(p_text)) < 5 then
    raise exception 'Cal el text exacte de la proposta.' using errcode = '22023';
  end if;
  v_dita := 'us-' || substr(md5(public.text_estricte(p_text)), 1, 12);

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

  if exists (select 1 from public.dites d where d.id = v_dita and d.origen = 'usuari') then
    update public.dites set tipus = 'principal', principal_id = null, variant_de_id = null
    where principal_id = v_dita;
    update public.dites set variant_de_id = null where variant_de_id = v_dita;
    delete from public.aportacions where dita_id = v_dita;
    delete from public.dites where id = v_dita;
    insert into public.registre_moderacio (taula, fila_id, accio, usuari_id, detall)
    values ('dites', v_dita, 'esborra_a_peticio', v_gestor, null);
    v_n := v_n + 1;
  end if;
  return v_n;
end
$$;
