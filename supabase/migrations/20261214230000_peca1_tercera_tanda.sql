-- Peça 1, tercera tanda (segona revisió P2 del Director de Seguretat i seguiment de l'Advocat, 14-12-2026).
-- Migració nova: les anteriors ja són aplicades al projecte de proves i no s'editen.

-- 1. N3: la quota dels enllaços del panell és només per xarxa (hash de la IP), no global: una quota global
-- deixaria sense accés les persones moderadores si algú l'esgotava.
alter table public.config_participacio drop constraint config_participacio_clau_check;
delete from public.config_participacio where clau = 'limit_panell_global_dia';
alter table public.config_participacio add constraint config_participacio_clau_check check (clau in (
  'limit_refranys_nous_dia', 'limit_jo_tambe_dia', 'limit_explicacions_dia', 'limit_xarxa_dia', 'limit_global_dia',
  'termini_propostes_mesos', 'limit_panell_xarxa_dia'));
delete from participacio.comptadors where tipus = 'panell' and ambit = 'global';

create or replace function participacio.consumeix_enllac_panell(p_xarxa text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_xarxa is null or p_xarxa !~ '^[0-9a-f]{64}$' then
    raise exception 'Cal el hash de xarxa per comptar la quota.' using errcode = '22023';
  end if;
  perform participacio.purga_xarxa();
  begin
    perform participacio.compta('panell', 'xarxa', p_xarxa, participacio.limit_de('limit_panell_xarxa_dia'));
  exception when sqlstate 'AT429' then
    return false;
  end;
  return true;
end
$$;

-- 2. Baixa d'una persona moderadora: es conserva la decisió i la data, i s'anonimitza l'identificador.
alter table public.explicacions drop constraint explicacions_revisat_per_fkey;
alter table public.explicacions add constraint explicacions_revisat_per_fkey
  foreign key (revisat_per) references public.perfils (id) on delete set null;
alter table public.explicacions drop constraint explicacions_aprovada_revisada;
alter table public.explicacions add constraint explicacions_aprovada_revisada check (
  estat <> 'aprovada'
  or (revisat_el is not null and (origen = 'usuari' or jsonb_array_length(fonts_verificacio) > 0))
);
alter table public.aportacions drop constraint aportacions_revisat_per_fkey;
alter table public.aportacions add constraint aportacions_revisat_per_fkey
  foreign key (revisat_per) references public.perfils (id) on delete set null;
alter table public.registre_moderacio drop constraint registre_moderacio_usuari_id_fkey;
alter table public.registre_moderacio add constraint registre_moderacio_usuari_id_fkey
  foreign key (usuari_id) references public.perfils (id) on delete set null;

-- 3. N2: esborrament a petició (dret de supressió). Es localitza pel refrany i el text exacte, que és el que
-- pot aportar la persona interessada. Al registre només queda el refrany, mai el text.
create function public.esborra_explicacio_a_peticio(p_dita text, p_significat text)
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
  if p_dita is null or p_significat is null or char_length(btrim(p_significat)) < 15 then
    raise exception 'Calen el refrany i el text exacte del significat.' using errcode = '22023';
  end if;
  for v_id in
    delete from public.explicacions e
    where e.dita_id = p_dita and e.origen = 'usuari'
      and md5(public.normalitza(e.significat)) = md5(public.normalitza(btrim(p_significat)))
    returning e.id
  loop
    insert into public.registre_moderacio (taula, fila_id, accio, usuari_id, detall)
    values ('explicacions', v_id::text, 'esborra_a_peticio', v_gestor, jsonb_build_object('dita_id', p_dita));
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;
revoke all on function public.esborra_explicacio_a_peticio(text, text) from public, anon;
grant execute on function public.esborra_explicacio_a_peticio(text, text) to authenticated;
