-- Interruptor d'emergència de la participació (A7): tanca el rol atles_participacio.
-- Executa'l a l'editor SQL de Supabase com a postgres.
-- A l'editor SQL de Supabase, executeu els passos 1, 2 i 3 per separat: si l'editor rebutja els commit, s'aturaria amb el nologin fet i les sessions encara obertes. L'ordre importa: primer nologin, després tallar
-- les sessions; si es tallés abans, el pooler podria obrir una sessió nova entremig.
-- nologin sol NO tanca els enviaments mentre el pooler tingui una sessió oberta del rol (comprovat el 15-12-2026).
--
-- 1. Posar el rol en nologin i confirmar-ho (commit) abans de tallar: si tot el fitxer s'executa dins
--    d'una sola transacció, el nologin no es veu des de fora fins al final i el pooler pot tornar a obrir
--    una sessió entremig (comprovat el 15-12-2026 amb el connector de Supabase).
alter role atles_participacio nologin;
commit;

-- 2. Tallar totes les sessions del rol (el pooler inclòs).
select pg_terminate_backend(pid)
from pg_stat_activity
where usename = 'atles_participacio'
  and pid <> pg_backend_pid();
commit;

-- 3. Comprovar: 0 sessions del rol i rolcanlogin = false. Si no és així, l'script falla amb un error.
--    El commit anterior cal: dins la mateixa transacció que ha tallat les sessions, pg_stat_activity
--    encara mostra la sessió tallada (comprovat el 15-12-2026).
do $$
declare
  v_sessions integer;
  v_login boolean;
begin
  select count(*) into v_sessions
  from pg_stat_activity
  where usename = 'atles_participacio';
  select rolcanlogin into v_login
  from pg_roles
  where rolname = 'atles_participacio';
  if v_sessions <> 0 or v_login is distinct from false then
    raise exception 'L''interruptor no ha tancat la participació: sessions del rol = %, rolcanlogin = %.',
      v_sessions, v_login;
  end if;
  raise notice 'Participació tancada: 0 sessions del rol i rolcanlogin = false.';
end
$$;

-- 4. Només si la contrasenya del rol pot estar compromesa (i amb el sí de Daniel), rota-la:
--      alter role atles_participacio password '<contrasenya nova>';
--    i actualitza DATABASE_URL_PARTICIPACIO a cada entorn de Netlify i torna a desplegar.
--    No la canviïs si no hi ha sospita: el rol ja no pot entrar mentre és nologin.
--
-- Per tornar a obrir la participació:
--      alter role atles_participacio login;
