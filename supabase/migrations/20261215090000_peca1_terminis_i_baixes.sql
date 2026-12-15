-- Decisions de Daniel del 15-12-2026: les propostes pendents o rebutjades es conserven 1 mes; les dades d'una persona
-- moderadora, mentre té accés i 6 mesos després de perdre'l. Migració nova: les anteriors ja són aplicades i no s'editen.

-- 1. Propostes: 1 mes des de l'enviament (la purga diària ja llegeix aquest valor).
update public.config_participacio
set valor = 1,
    descripcio = 'Decidit per Daniel (15-12-2026): mesos que es conserven les propostes pendents o rebutjades'
where clau = 'termini_propostes_mesos';

-- 2. Baixa d'una persona moderadora: es desa quan perd el rol de moderador o d'administrador i es treu si el recupera.
alter table public.perfils add column baixa_el timestamptz;

create function public.perfils_registra_baixa() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.rol in ('moderador', 'admin') then
    new.baixa_el := null;
  elsif old.rol in ('moderador', 'admin') then
    new.baixa_el := now();
  end if;
  return new;
end
$$;

create trigger perfils_registra_baixa before update of rol on public.perfils
  for each row execute function public.perfils_registra_baixa();
revoke all on function public.perfils_registra_baixa() from public, anon, authenticated, service_role;

-- 3. Cap referència a un perfil no pot impedir esborrar-lo: el contingut queda sense autor i els vots es treuen amb la persona.
alter table public.explicacions drop constraint explicacions_autor_id_fkey;
alter table public.explicacions add constraint explicacions_autor_id_fkey
  foreign key (autor_id) references public.perfils (id) on delete set null;
alter table public.aportacions drop constraint aportacions_autor_id_fkey;
alter table public.aportacions add constraint aportacions_autor_id_fkey
  foreign key (autor_id) references public.perfils (id) on delete set null;
alter table public.config_participacio drop constraint config_participacio_actualitzat_per_fkey;
alter table public.config_participacio add constraint config_participacio_actualitzat_per_fkey
  foreign key (actualitzat_per) references public.perfils (id) on delete set null;
alter table public.jo_tambe_ho_dic drop constraint jo_tambe_ho_dic_usuari_id_fkey;
alter table public.jo_tambe_ho_dic add constraint jo_tambe_ho_dic_usuari_id_fkey
  foreign key (usuari_id) references public.perfils (id) on delete cascade;

-- 4. Purga diària: a partir de 6 mesos de la baixa s'esborra l'usuari d'Auth (correu inclòs) i el perfil. Les decisions
-- (data, estat) es conserven sense identificador gràcies a «on delete set null».
create function participacio.purga_moderadors() returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  delete from auth.users u
  using public.perfils p
  where p.id = u.id and p.rol not in ('moderador', 'admin') and p.baixa_el < now() - interval '6 months';
  get diagnostics v_n = row_count;
  return v_n;
end
$$;

drop function participacio.estat_retencio();
create function participacio.estat_retencio()
returns table (comptadors_antics int, sals_antigues int, propostes_caducades int, moderadors_caducats int)
language sql stable security definer
set search_path = ''
as $$
  select
    (select count(*)::int from participacio.comptadors where dia < participacio.avui() - 1),
    (select count(*)::int from participacio.sals_diaries where dia < participacio.avui() - 1),
    (select count(*)::int from public.explicacions e
      where e.origen = 'usuari' and e.estat in ('pendent', 'rebutjada')
        and e.creat_el < now() - make_interval(months => participacio.limit_de('termini_propostes_mesos'))),
    (select count(*)::int from public.perfils p
      where p.rol not in ('moderador', 'admin') and p.baixa_el < now() - interval '6 months')
$$;

revoke all on function participacio.purga_moderadors() from public, anon, authenticated, service_role;
revoke all on function participacio.estat_retencio() from public, anon, authenticated, service_role;
grant execute on function participacio.estat_retencio() to atles_participacio;

do $$
begin
  if exists (select from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('atles-purga-moderadors', '27 3 * * *', 'select participacio.purga_moderadors()');
  end if;
end $$;
