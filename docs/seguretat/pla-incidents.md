# Pla d'incidents de seguretat (una pàgina)

Responsable de les decisions: **Daniel Bosch**. Revisió tècnica: Director de Seguretat.

## 1. Detecció

- Avís privat de vulnerabilitats de GitHub (vegeu [SECURITY.md](../../SECURITY.md)), avisos de seguretat de Dependabot, resultats de la CI (gitleaks, OSV-Scanner, zizmor, Semgrep) o avisos de Supabase i Netlify.

## 2. Avís a Daniel

- Qui ho detecta avisa Daniel el mateix dia, amb: què passa, des de quan, quines dades o serveis afecta i si hi ha dades personals.
- Cap acció irreversible (revocar claus, tornar enrere un desplegament) sense el sí de Daniel.

## 3. Contenció

- **A la base de dades (efecte immediat), en aquest ordre:** executa [`scripts/bd/tanca-participacio.sql`](../../scripts/bd/tanca-participacio.sql) a l'editor SQL de Supabase com a `postgres`:
  1. `alter role atles_participacio nologin;` i `commit;` (primer nologin; si es tallessin les sessions abans, el pooler podria obrir-ne una de nova entremig);
  2. `select pg_terminate_backend(pid) …` de totes les sessions del rol, i `commit;` (`nologin` sol **no** tanca els enviaments mentre el pooler tingui una sessió oberta: comprovat el 15-12-2026);
  3. comprovació final: 0 sessions del rol a `pg_stat_activity` i `rolcanlogin = false`; si no és així, l'script falla amb un error i s'ha de tornar a executar sencer.
     **A l'editor SQL de Supabase, executeu els passos 1, 2 i 3 per separat**: si l'editor rebutja els commit, s'aturaria amb el nologin fet i les sessions encara obertes.
     El formulari seguirà visible però rebutjarà l'enviament amb un error genèric. Per tornar a obrir: `alter role atles_participacio login;`.
- **Si la contrasenya del rol pot estar compromesa** (i amb el sí de Daniel): després de tancar-lo, rota-la (`alter role atles_participacio password '<contrasenya nova>'`), actualitza `DATABASE_URL_PARTICIPACIO` a cada entorn de Netlify i torna a desplegar. No la canviïs si no hi ha sospita.

- **Claus de Supabase:** si es filtra la clau publicable no cal rotar-la (és pública i la RLS limita què pot fer), però cal revisar les polítiques. Si es filtra la clau secreta o de servei, rotar-la al tauler de Supabase i actualitzar-la només on es fa servir (mai al repositori).
- **Netlify:** si el problema és a la versió publicada, tornar a la versió anterior des del tauler de Netlify (_Deploys_ → desplegament anterior → _Publish deploy_), amb el sí de Daniel.
- **Codi:** revertir el commit problemàtic a `main` amb un commit nou (sense `force push`).

## 4. Preservació de proves

- Guardar registres (Supabase _Logs_, Netlify _Logs_), commits i captures abans de canviar res. Anotar l'hora (hora de Madrid) de cada pas.

## 5. Dades personals

- Si hi ha una violació de seguretat de dades personals, valorar amb Daniel la notificació a l'**AEPD en un termini de 72 hores** des que se'n té coneixement (RGPD, art. 33) i, si el risc és alt, a les persones afectades (art. 34).

## 6. Revisió posterior

- En una setmana: causa, què ha funcionat, què no, i quina **regla de lint, test o comprovació de la CI** evita que es repeteixi (mètode de programació amb agents d'alta confiança).
