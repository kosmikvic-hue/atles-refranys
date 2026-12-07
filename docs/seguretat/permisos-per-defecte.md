# Permisos per defecte de `supabase_admin` (segona revisió P1, punt 3)

**Estat:** no corregit. Documentat el 8-12-2026.

## Problema

Al projecte remot de Supabase `ekzvwdvgasyuhdtmtahn`, els permisos per defecte del rol `supabase_admin` a l'esquema `public` donen tots els permisos a `anon` i `authenticated` sobre les taules, seqüències i funcions **noves** que creï `supabase_admin` (per exemple, des del tauler de Supabase):

```
supabase_admin | public | r | {postgres=arwdDxtm/supabase_admin,anon=arwdDxtm/supabase_admin,authenticated=arwdDxtm/supabase_admin,service_role=arwdDxtm/supabase_admin}
supabase_admin | public | S | {postgres=rwU/supabase_admin,anon=rwU/supabase_admin,authenticated=rwU/supabase_admin,service_role=rwU/supabase_admin}
supabase_admin | public | f | {postgres=X/supabase_admin,anon=X/supabase_admin,authenticated=X/supabase_admin,service_role=X/supabase_admin}
```

Les migracions del repositori s'apliquen com a `postgres`, i els permisos per defecte de `postgres` a `public` només donen accés a `postgres` i `service_role`. Per tant, les taules creades per les migracions no queden afectades. El risc és crear objectes nous des del tauler.

## Intent i error exacte

S'ha provat, dins d'una transacció amb `rollback`, amb el connector de Supabase (que executa com a `postgres`):

```sql
alter default privileges for role supabase_admin in schema public revoke all on tables from anon, authenticated;
```

Resultat:

```
ERROR:  42501: permission denied to change default privileges
```

`postgres` no és membre de `supabase_admin`, i només el mateix rol (o un superusuari) pot canviar els seus permisos per defecte. No s'ha intentat cap altra via.

## Què caldria

- Que algú amb permisos de `supabase_admin` (Supabase no dona aquest rol als clients) executi:
  ```sql
  alter default privileges for role supabase_admin in schema public revoke all on tables from anon, authenticated;
  alter default privileges for role supabase_admin in schema public revoke all on sequences from anon, authenticated;
  alter default privileges for role supabase_admin in schema public revoke all on functions from anon, authenticated;
  ```
  o bé, si no és possible, **no crear objectes a `public` des del tauler**: fer-ho sempre amb migracions del repositori.
- Mentrestant, el test B1-bis (`tests/bd/seguretat-p1.test.ts`) comprova els permisos de totes les taules i seqüències de `public` a la base de dades local i a la CI. Al remot, cal revisar el catàleg després de qualsevol canvi fet fora de les migracions.
