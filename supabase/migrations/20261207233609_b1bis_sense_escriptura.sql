-- B1-bis (segona revisió P1 del Director de Seguretat, 8-12-2026; Estrateg, 00.21):
-- ni anon ni authenticated poden escriure a cap taula de public (inclosos els permisos de columna
-- i TRUNCATE) ni fer servir cap seqüència. El gestor de la fita 2 escriurà pel servidor.

revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke usage, update on all sequences in schema public from anon, authenticated;

-- (5) propies_o_gestor d'explicacions: l'autor i el gestor només veuen explicacions de dites públiques.
drop policy propies_o_gestor on public.explicacions;
create policy propies_o_gestor on public.explicacions for select to authenticated
  using (
    (autor_id = (select auth.uid()) or (select public.es_gestor()))
    and exists (select 1 from public.dites d where d.id = explicacions.dita_id and d.publica)
  );
