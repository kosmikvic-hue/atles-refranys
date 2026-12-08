with objectes as (
  select c.oid, c.relname, c.relkind, c.relowner, c.relrowsecurity
    from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S')
),
rols as (select oid, rolname from pg_roles where rolname in ('anon', 'authenticated')),
escriptura as (
  select r.rolname || ':' || o.relname || ':' || p.privilegi as detall
    from objectes o
    cross join rols r
    cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p(privilegi)
   where o.relkind <> 'S'
     and (has_table_privilege(r.oid, o.oid, p.privilegi)
          or (p.privilegi in ('INSERT', 'UPDATE', 'REFERENCES')
              and has_any_column_privilege(r.oid, o.oid, p.privilegi)))
  union all
  select r.rolname || ':' || o.relname || ':' || p.privilegi
    from objectes o
    cross join rols r
    cross join (values ('USAGE'), ('UPDATE')) p(privilegi)
   where o.relkind = 'S' and has_sequence_privilege(r.oid, o.oid, p.privilegi)
),
sense_rls as (
  select o.relname as detall from objectes o where o.relkind in ('r', 'p') and not o.relrowsecurity
),
altre_propietari as (
  select o.relname || ' (' || o.relkind::text || ', propietari ' || o.relowner::regrole::text || ')' as detall
    from objectes o where o.relowner::regrole::text <> 'postgres'
  union all
  select p.proname || ' (funció, propietari ' || p.proowner::regrole::text || ')'
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proowner::regrole::text <> 'postgres'
),
per_defecte as (
  select d.defaclrole::regrole::text || ' crea ' ||
         case d.defaclobjtype when 'r' then 'taules' when 'S' then 'seqüències' when 'f' then 'funcions' else d.defaclobjtype::text end ||
         ' per a ' || a.grantee::regrole::text || ': ' || a.privilege_type as detall
    from pg_default_acl d, aclexplode(d.defaclacl) a
   where d.defaclnamespace = 'public'::regnamespace
     and a.grantee::regrole::text in ('anon', 'authenticated', '-')
)
select '1. permisos d''escriptura efectius d''anon/authenticated (inclou PUBLIC)' as comprovacio,
       (select count(*) from escriptura) as troballes,
       coalesce((select string_agg(detall, '; ' order by detall) from escriptura), 'cap') as detall
union all
select '2. taules de public sense RLS', (select count(*) from sense_rls),
       coalesce((select string_agg(detall, '; ' order by detall) from sense_rls), 'cap')
union all
select '3. objectes de public que no són de postgres', (select count(*) from altre_propietari),
       coalesce((select string_agg(detall, '; ' order by detall) from altre_propietari), 'cap')
union all
select '4. permisos per defecte a public per a anon/authenticated/PUBLIC', (select count(*) from per_defecte),
       coalesce((select string_agg(detall, '; ' order by detall) from per_defecte), 'cap')
union all
select 'recompte: taules i vistes / seqüències de public',
       (select count(*) from objectes where relkind <> 'S'),
       (select count(*)::text from objectes where relkind = 'S') || ' seqüències';
