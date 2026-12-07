-- Seguretat: RLS a totes les taules, privilegis mínims i polítiques per a anon, authenticated i gestor.
-- Gestor = perfil amb rol 'moderador' o 'admin'. service_role (servidor) salta l'RLS.

create or replace function public.es_gestor() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfils p
    where p.id = (select auth.uid()) and p.rol in ('moderador', 'admin'))
$$;

create or replace function public.te_14_anys_declarats() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfils p
    where p.id = (select auth.uid()) and p.declara_14_anys)
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

grant execute on function public.normalitza(text) to anon, authenticated, service_role;
grant execute on function public.es_gestor() to authenticated, service_role;
grant execute on function public.te_14_anys_declarats() to authenticated, service_role;
grant execute on function public.cerca_dites(text, text, int) to anon, authenticated, service_role;
grant execute on function public.dita_del_dia(date) to anon, authenticated, service_role;
grant execute on function public.recompte_jo_tambe(text) to anon, authenticated, service_role;
grant execute on function public.dins_limit_diari(text, text) to service_role;

alter table public.fonts enable row level security;
alter table public.territoris enable row level security;
alter table public.poblacions enable row level security;
alter table public.poblacions_alies enable row level security;
alter table public.grups_tematics enable row level security;
alter table public.categories enable row level security;
alter table public.categories_grups enable row level security;
alter table public.categories_correspondencia enable row level security;
alter table public.dites enable row level security;
alter table public.dites_atribucions enable row level security;
alter table public.dites_categories enable row level security;
alter table public.dites_llocs enable row level security;
alter table public.perfils enable row level security;
alter table public.aportacions enable row level security;
alter table public.jo_tambe_ho_dic enable row level security;
alter table public.explicacions enable row level security;
alter table public.registre_moderacio enable row level security;
alter table public.subscripcions_butlleti enable row level security;
alter table public.config_participacio enable row level security;

-- Referències públiques: lectura per a tothom, escriptura només per a gestors.
grant select on public.fonts, public.territoris, public.poblacions, public.poblacions_alies,
  public.grups_tematics, public.categories, public.categories_grups, public.categories_correspondencia
  to anon, authenticated;
grant insert, update, delete on public.poblacions, public.poblacions_alies, public.grups_tematics, public.categories,
  public.categories_grups, public.categories_correspondencia
  to authenticated;

create policy lectura_publica on public.fonts for select to anon, authenticated using (true);
create policy lectura_publica on public.territoris for select to anon, authenticated using (true);
create policy lectura_publica on public.poblacions for select to anon, authenticated using (true);
create policy lectura_publica on public.poblacions_alies for select to anon, authenticated using (true);
create policy lectura_publica on public.grups_tematics for select to anon, authenticated using (true);
create policy lectura_publica on public.categories for select to anon, authenticated using (true);
create policy lectura_publica on public.categories_grups for select to anon, authenticated using (true);
create policy lectura_publica on public.categories_correspondencia for select to anon, authenticated using (true);
create policy gestio on public.poblacions for all to authenticated using ((select public.es_gestor())) with check ((select public.es_gestor()));
create policy gestio on public.poblacions_alies for all to authenticated using ((select public.es_gestor())) with check ((select public.es_gestor()));
create policy gestio on public.categories for all to authenticated using ((select public.es_gestor())) with check ((select public.es_gestor()));
create policy gestio on public.grups_tematics for all to authenticated using ((select public.es_gestor())) with check ((select public.es_gestor()));
create policy gestio on public.categories_grups for all to authenticated using ((select public.es_gestor())) with check ((select public.es_gestor()));
create policy gestio on public.categories_correspondencia for all to authenticated using ((select public.es_gestor())) with check ((select public.es_gestor()));

-- Dites i relacions: el públic només veu les dites amb publica = true (publicades i no excloses,
-- p. ex. les marcades com a despectives) i els llocs aprovats.
grant select on public.dites, public.dites_atribucions, public.dites_categories, public.dites_llocs to anon, authenticated;
grant insert, update, delete on public.dites, public.dites_atribucions, public.dites_categories, public.dites_llocs to authenticated;
grant usage on sequence public.grups_tematics_id_seq, public.categories_id_seq, public.dites_atribucions_id_seq, public.dites_llocs_id_seq to authenticated;

create policy lectura_publicades on public.dites for select to anon, authenticated
  using (publica);
create policy gestio on public.dites for all to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));

create policy lectura_publicades on public.dites_atribucions for select to anon, authenticated
  using (exists (select 1 from public.dites d where d.id = dita_id and d.publica));
create policy gestio on public.dites_atribucions for all to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));

create policy lectura_publicades on public.dites_categories for select to anon, authenticated
  using (exists (select 1 from public.dites d where d.id = dita_id and d.publica));
create policy gestio on public.dites_categories for all to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));

create policy lectura_aprovats on public.dites_llocs for select to anon, authenticated
  using (estat = 'aprovada' and exists (select 1 from public.dites d where d.id = dita_id and d.publica));
create policy gestio on public.dites_llocs for all to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));

grant select on public.v_mapa_capes, public.v_poblacions_resum, public.v_categories_resum to anon, authenticated;

-- Perfils: cadascú el seu; el rol només el canvia un admin.
grant select, insert on public.perfils to authenticated;
grant update (nom_visible, poble_referencia_id, declara_14_anys) on public.perfils to authenticated;
create policy propi_o_gestor on public.perfils for select to authenticated
  using (id = (select auth.uid()) or (select public.es_gestor()));
create policy alta_propia on public.perfils for insert to authenticated
  with check (id = (select auth.uid()) and rol = 'usuari');
create policy edicio_propia on public.perfils for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Aportacions: l'autor veu les seves (també pendents); els gestors ho veuen i decideixen tot.
-- Les aportacions anònimes entren pel servidor (service_role) després de l'antibots i dels límits.
grant select, insert on public.aportacions to authenticated;
grant update (estat, motiu_decisio, revisat_per, revisat_el) on public.aportacions to authenticated;
grant usage on sequence public.aportacions_id_seq to authenticated;
create policy propies_o_gestor on public.aportacions for select to authenticated
  using (autor_id = (select auth.uid()) or (select public.es_gestor()));
create policy alta_propia on public.aportacions for insert to authenticated
  with check (
    autor_id = (select auth.uid()) and dispositiu_hash is null and estat = 'pendent'
    and revisat_per is null and (select public.te_14_anys_declarats()));
create policy decisio_gestor on public.aportacions for update to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));

-- «Jo també ho dic»: les dades individuals no són públiques (el recompte surt de recompte_jo_tambe).
grant select, insert, delete on public.jo_tambe_ho_dic to authenticated;
grant update (estat, sospitos) on public.jo_tambe_ho_dic to authenticated;
grant usage on sequence public.jo_tambe_ho_dic_id_seq to authenticated;
create policy propis_o_gestor on public.jo_tambe_ho_dic for select to authenticated
  using (usuari_id = (select auth.uid()) or (select public.es_gestor()));
create policy alta_propia on public.jo_tambe_ho_dic for insert to authenticated
  with check (
    usuari_id = (select auth.uid()) and dispositiu_hash is null and estat = 'aprovada'
    and not sospitos and (select public.te_14_anys_declarats()));
create policy baixa_propia on public.jo_tambe_ho_dic for delete to authenticated
  using (usuari_id = (select auth.uid()) or (select public.es_gestor()));
create policy revisio_gestor on public.jo_tambe_ho_dic for update to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));

-- Explicacions: públiques només les aprovades.
grant select on public.explicacions to anon, authenticated;
grant insert on public.explicacions to authenticated;
grant update (significat, exemple_us, fonts_verificacio, estat, revisat_per, revisat_el, versio) on public.explicacions to authenticated;
grant usage on sequence public.explicacions_id_seq to authenticated;
create policy lectura_aprovades on public.explicacions for select to anon, authenticated
  using (estat = 'aprovada');
create policy propies_o_gestor on public.explicacions for select to authenticated
  using (autor_id = (select auth.uid()) or (select public.es_gestor()));
create policy alta_propia on public.explicacions for insert to authenticated
  with check (
    autor_id = (select auth.uid()) and dispositiu_hash is null and origen = 'usuari'
    and estat = 'pendent' and revisat_per is null and (select public.te_14_anys_declarats()));
create policy revisio_gestor on public.explicacions for update to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));

-- Registre de moderació, butlletí i configuració: només gestors.
grant select, insert on public.registre_moderacio to authenticated;
grant usage on sequence public.registre_moderacio_id_seq to authenticated;
create policy gestor on public.registre_moderacio for select to authenticated using ((select public.es_gestor()));
create policy alta_gestor on public.registre_moderacio for insert to authenticated
  with check ((select public.es_gestor()) and usuari_id = (select auth.uid()));

grant select on public.subscripcions_butlleti to authenticated;
create policy gestor on public.subscripcions_butlleti for select to authenticated using ((select public.es_gestor()));

grant select on public.config_participacio to authenticated;
grant update (valor, actualitzat_el, actualitzat_per) on public.config_participacio to authenticated;
create policy gestor on public.config_participacio for select to authenticated using ((select public.es_gestor()));
create policy edicio_gestor on public.config_participacio for update to authenticated
  using ((select public.es_gestor())) with check ((select public.es_gestor()));
