# Desplegament a Netlify

**Estat (8-12-2026):** Daniel va aprovar publicar a `atles-refranys.netlify.app`, sense domini. El primer intent (desplegament `6b1791f2cbeb56417122a71e`) va publicar els fitxers font perquè el projecte no tenia ordre de compilació; es va substituir per una pàgina estàtica «en preparació». Des d’aleshores:

- `netlify.toml` fixa `pnpm build`, `publish = ".next"`, Node (`.nvmrc`) i pnpm (`packageManager`). L’adaptador oficial de Next.js (OpenNext, `@netlify/plugin-nextjs`) **s’ha de fixar** (`devDependencies` amb versió exacta i `[[plugins]]` a `netlify.toml`): sense això, el desplegament per zip del 8-12-2026 va publicar `.next` en brut, sense funcions (`plugin_state: none`), tot i que en local l’adaptador s’aplicava sol. La [documentació de Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) («Reverting to an older adapter version») descriu aquesta via. `tests/arquitectura/desplegament.test.ts` ho comprova.
- `pnpm comprova:publicacio <URL | carpeta>` falla si es serveixen fitxers font o `.env*`, o si les capçaleres de seguretat falten, canvien o surten duplicades. La CI l’executa contra `next start`; s’ha de passar també contra la URL publicada després de cada desplegament.
- Desplegar **sempre** des d’una exportació neta (`git archive <commit>` a `/tmp`, comprovant que no hi ha cap `.env*` llevat de `.env.example` i passant-hi gitleaks), **mai** des de la carpeta de treball: `deploy-site` comprimeix la carpeta on s’executa i només exclou `.env`, no `.env.local` ni `.local/`.

## Llista obligatòria abans de qualsevol desplegament (Daniel, 8-12-2026: «les coses s'han de fer bé»)

Tots els passos es fan en local, a partir d'un `git archive` del commit que es vol publicar (a `/tmp`, sense cap `.env*` llevat de `.env.example`, amb gitleaks net). No es desplega res fins que tots passin. La CLI de Netlify (`netlify-cli`) i `@netlify/blobs` són a `devDependencies` amb versió exacta: no cal ni s'ha d'iniciar sessió. `pnpm.overrides` (package.json) puja `tar` (8.1.5), `glob` (14.0.8) i `minimatch` (11.0.11) només dins l'arbre de `netlify-cli` (pares `@mapbox/node-pre-gyp`, `@netlify/edge-bundler`, `@vercel/nft`, `@netlify/build`, `@netlify/build-info`, `@netlify/zip-it-and-ship-it` i `readdir-glob`, que només hi arriben per `netlify-cli`): les versions que portava tenien 26 vulnerabilitats conegudes segons OSV-Scanner (8-12-2026). Netlify compila al seu servidor amb les seves eines, no amb aquesta CLI.

1. CI verda al primer intent sobre aquest commit (inclou els passos 2, 3 i 4 en Linux net i OSV-Scanner sobre el lockfile).
2. `pnpm install --frozen-lockfile` i `pnpm exec netlify build --offline` (amb les variables de Supabase carregades). Ha de dir «Using Next.js Runtime», executar `pnpm build` i empaquetar la funció `___netlify-server-handler` i la funció edge `___netlify-edge-handler-node-middleware`.
3. `pnpm comprova:publicacio .netlify/static`: és la carpeta que es publica de debò (l'adaptador la posa com a carpeta de publicació en acabar la compilació i després restaura `.next`).
4. `pnpm comprova:funcio-netlify`: crida el paquet de la funció de servidor des del seu propi directori, com fa Lambda, amb un servidor local de Netlify Blobs i les capçaleres de petició que hi posaria el proxy de l'edge amb un nonce conegut. Falla si el manifest de la funció no té el proxy desactivat (`(?!.*)`), si la resposta porta una CSP pròpia (el proxy s'ha tornat a executar) o si algun `<script>` de `/` o `/privacitat` no porta el nonce de l'edge.
5. `netlify serve --offline` en local, **només per a comprovacions HTTP** (engega'l amb `setsid`, desa'n el PID i atura'l només amb `kill -- -<PID>`; mai per nom): `pnpm comprova:publicacio --emulador-netlify-serve http://127.0.0.1:<port>`. L'opció `--emulador-netlify-serve` existeix només per a l'emulador i fa exactament dues coses: no comprova la coincidència del nonce entre la capçalera i els `<script>` (vegeu «El nonce sota `netlify serve`»; ja ho cobreix el pas 4) i accepta `/package.json` només si és el marcador de Next.js `{"type": "commonjs"}` (l'emulador serveix `.next`). Totes les altres comprovacions es mantenen. **No s'hi fa la prova amb navegador:** l'emulador respon `content-encoding: gzip` amb el cos sense comprimir (Chromium dona `ERR_CONTENT_DECODING_FAILED`; l'script demana `accept-encoding: identity`) i, pel desajust del nonce, la CSP bloqueja els scripts de Next (comprovat el 8-12-2026).
6. Prova amb navegador amb `pnpm start` des del mateix archive (després del `netlify build`, `.next` queda restaurat): `pnpm comprova:publicacio http://127.0.0.1:<port>` amb la coincidència del nonce, i `pnpm comprova:navegador http://127.0.0.1:<port>` (portada, mapa, una fitxa i `/privacitat` a 390, 844×390 i 1440×900; mapa carregat amb `data-punts-visibles` ≥ 1; cap error de consola, error de JavaScript ni violació de CSP; navegació portada → `/privacitat`; i **sense desbordament ni marges desiguals** a totes les rutes públiques (`RUTES_PUBLIQUES` de `scripts/desplegament/marges.ts`) a 320, 360, 390 i 430 px i en horitzontal a 844×390: `scrollWidth ≤ clientWidth` i diferència de marges esquerre/dret ≤ 2 px; la mateixa mesura és a `pnpm test:e2e` (`responsive-marges.spec.ts`)).
7. Només aleshores, `deploy-site` des de la carpeta del `git archive`; llegeix el resum (`plugin_state`, funcions, funcions edge) i passa tot seguit `pnpm comprova:publicacio https://atles-refranys.netlify.app`, **sense** `--emulador-netlify-serve` (la coincidència del nonce és obligatòria contra la URL real). Després, `pnpm comprova:navegador https://atles-refranys.netlify.app --captures <carpeta> --despectius <fitxer.json>` (la mostra de despectius es llegeix de la base de dades real, només lectura: fitxa 404 i cap enllaç a la cerca) i els fitxers font amb 404. Si alguna cosa falla, **no** tornis a la pàgina estàtica: torna a desplegar de seguida, de la mateixa manera (`git archive` a `/tmp`), l'última comissió bona publicada, verifica-la i atura't.
8. No s'aturen processos per nom (`pkill`, `killall`): només el PID propi.
9. Registre de Supabase Auth tancat: `SUPABASE_URL=https://ekzvwdvgasyuhdtmtahn.supabase.co SUPABASE_ANON_KEY=<clau publicable> pnpm comprova:publicacio <destinació>`. `pnpm comprova:publicacio` fa un GET a `${SUPABASE_URL}/auth/v1/settings` amb la clau publicable (capçalera `apikey`; mai la clau de servei) i falla si `disable_signup` no és exactament `true`, si falta el camp, si la resposta no és 2xx, si hi ha un error de xarxa, si falten les variables o si `SUPABASE_URL` no és el projecte `ekzvwdvgasyuhdtmtahn`. La clau publicable s'obté del connector de Supabase (només lectura) o del tauler; no es desa al repositori. És **OBLIGATÒRIA en local abans de CADA desplegament** i no s'omet mai; `--sense-registre-supabase` és només per a la CI (vegeu «Registre de Supabase Auth tancat»).

10. Pujades a GitHub **només amb `pnpm pujar <branca>`** (vegeu «Porta de gitleaks per a les pujades»).

## Porta de gitleaks per a les pujades (8-12-2026)

- **Error que ho motiva:** el 8-12-2026, una pujada (`7e0b445`) es va fer amb una ordre encadenada amb `;` en què gitleaks no era al PATH (`gitleaks: command not found`) i l'ordre va continuar fins al `git push`. Després es va comprovar que no hi havia cap fuga, però la porta no hi era. Segons el mètode de Lauren Tan, l'error es converteix en una comprovació automàtica.
- **`pnpm pujar <branca>`** (`scripts/seguretat/pujar.ts`): cerca l'executable de gitleaks al PATH i, si no hi és, a `/workspace/eines/gitleaks`. Si no el troba, **falla** (codi ≠ 0) amb un missatge que diu com instal·lar-lo. Si el troba, passa `gitleaks git` (tot l'historial, la mateixa ordre que la CI). Només si acaba amb codi 0 fa `git push origin HEAD:refs/heads/<branca>` (amb l'ajudant de credencials `gh`). Qualsevol altre resultat (codi ≠ 0, senyal, error d'execució) atura la pujada. No hi ha cap manera d'ometre la porta.
- **Ganxo `pre-push`** (`.githooks/pre-push`, executable, que crida `scripts/seguretat/pre-push.ts`): fa la mateixa comprovació i bloqueja qualsevol `git push` directe. Git només l'executa si el repositori local té `core.hooksPath` configurat: **en cada clon nou, `pnpm ganxos`** (`git config core.hooksPath .githooks`). És configuració local de git, no de GitHub.
- **Proves:** `tests/unitaris/gitleaks-pujar.test.ts` (gitleaks absent, secret trobat a l'historial, gitleaks que no es pot executar o aturat per un senyal, i cas net).
- **Límit conegut:** qui usi `git push` en un clon sense `pnpm ganxos`, o amb `--no-verify`, se salta el ganxo; per això la norma és pujar amb `pnpm pujar`.
- **Per què només l'historial:** `gitleaks dir` sobre la carpeta de treball troba secrets als fitxers locals ignorats per git (`.env.local`, `.local/`, `.next/`; 16 deteccions el 8-12-2026), que no es pugen mai. Un secret que es puja ha de ser en una comissió, i `gitleaks git` el troba.
- **Ganxo i `pnpm`:** el ganxo crida `pnpm exec tsx`; si `pnpm` no és al PATH, el ganxo falla i la pujada s'atura (provat).

## Protecció mínima de `main` a GitHub (8-12-2026)

- **Segons l'Estrateg:** per decisió de Daniel, `main` té una protecció mínima: el conjunt de regles (ruleset) **29032645**, «Protecció mínima de main». Bloqueja l'eliminació de la branca i les pujades forçades (`force-push`), i ningú no se'n pot saltar la regla; les pujades normals funcionen com abans.
- **Verificat en només lectura** amb `gh api repos/kosmikvic-hue/atles-refranys/rulesets/29032645` (8-12-2026, 17:26 UTC+1), sense canviar res: `enforcement: active`; destinat a la branca per defecte (`~DEFAULT_BRANCH`); regles `deletion` i `non_fast_forward`; `bypass_actors: []` i `current_user_can_bypass: never`. És l'únic conjunt de regles del repositori.
- **Si mai cal reescriure l'historial:** atura't i pregunta-ho a l'Estrateg.
- **Més endavant:** la fita 2 hi afegirà una sol·licitud d'integració (PR) obligatòria amb la CI verda.

## Registre de Supabase Auth tancat (8-12-2026)

- **Estat:** Daniel ha tancat el registre de comptes nous al projecte `ekzvwdvgasyuhdtmtahn` (opció «Allow new users to sign up» desactivada).
- **Com es verifica:** `pnpm comprova:publicacio` llegeix `GET ${SUPABASE_URL}/auth/v1/settings` amb la clau publicable i exigeix `disable_signup: true` (vegeu el pas 9 de la llista). Comprovat el 8-12-2026 cap a les 16:42 (UTC+1): HTTP 200 i `disable_signup = True`.
- **Intent real de registre (8-12-2026, 16:43:33 UTC+1):** `POST /auth/v1/signup` amb la clau publicable i el correu fals `prova-bloqueig-20261208164333@example.com` (contrasenya aleatòria, no desada). Resposta: **HTTP 422**, `error_code: "signup_disabled"`, `msg: "Signups not allowed for this instance"`. No s'ha creat cap usuari.
- **Decisió (Estrateg, 8-12-2026, opció a): `--sense-registre-supabase` es queda com és.**
  - **A la CI:** la comprovació del registre s'omet, perquè la CI fa servir el Supabase local (passarel·la de PostgREST, sense Auth). Els tres passos de `comprova:publicacio` de la CI porten l'opció explícita `--sense-registre-supabase` i el registre acaba amb «registre de Supabase Auth no comprovat» («no comprovat» visible als registres). Comprovat als registres de la CI 48100839661 (comissió `8e63d8a`): surt tres vegades, una per pas.
  - **En local, abans de CADA desplegament:** la comprovació real contra el projecte `ekzvwdvgasyuhdtmtahn` és **OBLIGATÒRIA** i no s'omet mai (`SUPABASE_URL=https://ekzvwdvgasyuhdtmtahn.supabase.co SUPABASE_ANON_KEY=<clau publicable> pnpm comprova:publicacio <destinació>`, sense `--sense-registre-supabase`). Igualment contra la URL real després de desplegar.
- **Usuaris a `auth.users` del projecte remot:** **0** (comprovat per l'Estrateg, 8-12-2026).

## Insígnia de Netlify: excepció PROVISIONAL (8-12-2026)

Netlify injecta a l'edge `<script async src="/.netlify/scripts/hud?variant=public" …>` (insígnia «Powered by Netlify» dels projectes públics nous del pla gratuït; [documentació](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/)). No porta el nonce i la nostra CSP el bloqueja; segons la documentació, «nothing else on your project is affected». No s'abaixa la CSP. Mentre hi sigui:

- `comprova:publicacio` accepta, **només a hosts `*.netlify.app`**, **un sol** `<script>` sense nonce amb `src` exacte `/.netlify/scripts/hud` (amb qualsevol query, sense comodins al camí). Qualsevol altre script sense nonce, un segon script de l'insígnia o l'insígnia en un altre host fan fallar la comprovació.
- `comprova:navegador` accepta, **només a `*.netlify.app`**, **una** violació de CSP per pàgina d'aquest recurs (del mateix origen) i el seu missatge de consola. Qualsevol altra violació, error de consola o de JavaScript, una segona violació o l'insígnia en un altre host fan fallar la prova.
- **Es treu** (codi, tests i aquesta secció) quan Daniel apagui l'insígnia a Project configuration > General > Powered by Netlify badge, si el pla ho permet, o quan hi hagi domini propi.

## HSTS segons l'host (8-12-2026)

- **Domini propi (`atlesderefranys.cat` i `www`; vegeu `docs/domini-atlesderefranys.md`) o local:** `pnpm comprova:publicacio` exigeix https (al domini propi) i exactament el valor de `src/seguretat/capcaleres.ts` (`max-age=63072000; includeSubDomains`).
- **Hosts `*.netlify.app` (només aquests):** Netlify hi posa el seu propi HSTS, `max-age=31536000; includeSubDomains; preload`, i substitueix el nostre ([anunci de Netlify, 2020](https://answers.netlify.com/t/security-headers-adding-includesubdomains-and-preload-to-strict-transport-security-header-to-sites-with-default-domain-name/19706); observat al desplegament `6b17a2205fa6c898deec0597` del 8-12-2026). La comprovació hi exigeix l'HSTS present, un sol valor (sense duplicats), `max-age` ≥ 31536000 i `includeSubDomains`; `preload` s'accepta. Les altres capçaleres continuen exactes.
- L'script decideix pel nom de l'host de la URL; no hi ha cap opció per desactivar-ho. Amb un domini propi, l'HSTS torna a ser el nostre i la comprovació l'exigeix exacte.

## El nonce sota `netlify serve` (efecte de l'emulador, causa confirmada el 8-12-2026)

- **Què passa:** amb `netlify serve --offline`, la capçalera CSP i els `<script>` porten nonces diferents.
- **Causa (provada amb un registre temporal a `src/proxy.ts` en una còpia a `/tmp`):** `src/proxy.ts` s'executa dues vegades. Primer a la funció edge `___netlify-edge-handler-node-middleware` (Deno), que genera el nonce de la capçalera. Després dins la funció de servidor, cridat per `NextNodeServer.handleCatchallMiddlewareRequest` → `runMiddleware`, que en genera un altre per a l'HTML.
- **Per què la funció de servidor l'executa:** l'adaptador (`@netlify/plugin-nextjs` 5.16.11, `dist/build/content/server.js`) desactiva el proxy dins la funció posant el matcher `(?!.*)` a la còpia de `functions-config-manifest.json` del paquet de la funció ([PR #2249](https://github.com/netlify/next-runtime/pull/2249)). Però el servidor de la funció arrenca Next amb `dir: process.cwd()` (`dist/run/handlers/server.js`). L'emulador local fa servir com a directori de treball l'arrel del lloc, i allà llegeix el `.next` original, que no té el matcher desactivat.
- **Comportament de producció:** `pnpm comprova:funcio-netlify` invoca el paquet des del seu directori, com Lambda: el proxy no s'executa i l'HTML porta el nonce de l'edge. Si es copia el manifest de l'arrel dins el paquet (prova de mutació del 8-12-2026), falla amb cinc errors: manifest actiu, CSP pròpia a `/` i `/privacitat`, i 10 de 10 `<script>` amb un altre nonce.
- `src/proxy.ts` no s'ha canviat per l'emulador. Contra la URL real, `pnpm comprova:publicacio` exigeix la coincidència.

## Participació: què cal abans d'activar-la en un entorn remot (14-12-2026, no fet)

Cap pas d'aquesta llista no s'ha fet a cap entorn remot: cal el sí de Daniel i la revisió del Director de Seguretat. L'ordre pas a pas, amb qui el fa i com es verifica, és a `docs/passos-remots-peca1.md`.

1. Aplicar les migracions `20261214200000_participacio_base`, `20261214220000_participacio_retencio_i_curacio` i `20261214230000_peca1_tercera_tanda` (primer al projecte de proves `eolahlzsdvwaoodiknch`). La darrera passa la quota del panell a una per xarxa, posa `on delete set null` a `revisat_per` i `registre_moderacio.usuari_id` i crea `esborra_explicacio_a_peticio`.
2. **Retenció, comprovada amb un script que falla de debò:** `pnpm comprova:retencio` (variables `ATLES_ENTORN`, `DATABASE_URL_RETENCIO` i `DATABASE_CA_RETENCIO` o `DATABASE_CA_PARTICIPACIO`; un rol que pugui llegir `cron.job`, `pg_db_role_setting` i `participacio.estat_retencio()`). Surt amb codi ≠ 0 si: no hi ha `pg_cron`; falta `atles-purga-xarxa` (`7 * * * *`, `select participacio.purga_xarxa()`) o `atles-purga-propostes` (`17 3 * * *`, `select participacio.purga_propostes()`), o no són actives; el rol `atles_participacio` no té `log_parameter_max_length_on_error=0`; o `estat_retencio()` no torna zeros. L'opció `--sense-cron` només existeix amb `ATLES_ENTORN=local` (el Postgres local no té `pg_cron`) i es rebutja a la resta. **No es pot publicar `/privacitat` sense passar-lo:** el text afirma una purga cada hora, i `pnpm comprova:publicacio` l'executa (porta `errorsPortaRetencio`) llevat que es passi `--sense-retencio`, que és només per a la CI i per a proves locals. El termini de les propostes pendents o rebutjades és `config_participacio.termini_propostes_mesos` = 12, **PROVISIONAL** fins que el decideixi Daniel; si canvia, cal canviar també `CONSERVACIO` a `src/domini/privacitat.ts`.
3. **Registres de Postgres:** el script del punt 2 ja exigeix `log_parameter_max_length_on_error=0` al rol. Cal a més revisar `show log_parameter_max_length` i `show log_min_duration_statement` al projecte (si `log_min_duration_statement` és ≥ 0, els paràmetres de les consultes lentes poden sortir als registres: demana-ho a l'Estrateg abans de tocar res).
4. Donar contrasenya i `LOGIN` al rol `atles_participacio` (la migració el crea `NOLOGIN`) i posar `DATABASE_URL_PARTICIPACIO` (pooler en mode transacció) i `DATABASE_CA_PARTICIPACIO` (el certificat de l'autoritat de Supabase, en PEM, del tauler: «Database settings», «SSL Configuration») a les variables de Netlify, només per a l'entorn que toqui. Fora de local, la connexió exigeix TLS amb verificació del certificat i rebutja `sslmode=disable` (`src/domini/connexio.ts`). Decisió pendent de Daniel: activar «Enforce SSL» al projecte.
5. **Interruptor d'emergència a la base de dades** (no depèn de cap desplegament): `alter role atles_participacio nologin;` **i sempre** `select pg_terminate_backend(pid) from pg_stat_activity where usename = 'atles_participacio';`. Per tornar a obrir: `alter role atles_participacio login;`. Provar-lo al projecte de proves abans d'obrir a producció.
6. **Dades legals pendents:** `pnpm comprova:publicacio` falla mentre a la publicació hi hagi una marca `[PENDENT: …]` (`src/domini/privacitat.ts`: regió de Netlify i el resultat de la prova de Turnstile amb claus reals). L'opció `--amb-pendents-legals` és només per a la CI i per a proves locals, mai abans d'un desplegament.
7. **URL pública del panell per entorn:** variable `PANELL_URL_PUBLICA` (només l'origen, https, sense camí, port ni credencials; `urlPublicaDelPanell` a `src/domini/panell.ts`). A proves ha de ser un domini que no sigui de producció; a producció, per defecte `https://atlesderefranys.cat`, i només es pot canviar a un altre host de `HOSTS_PROPIS`. Un valor invàlid es tracta com si no n'hi hagués: el panell no envia enllaços. En local no hi compta (es fa servir l'host de bucle local).
8. Claus reals de Turnstile (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`) amb els hosts de `HOSTS_PROPIS`; les de prova de Cloudflare es rebutgen a producció (`clau-de-prova-a-produccio`). Amb les claus reals cal repetir la prova d'emmagatzematge (`localStorage`, `sessionStorage`, `IndexedDB` i galetes de tots els orígens) i resoldre la marca `TURNSTILE_AL_NAVEGADOR`.
9. `ATLES_ENTORN=produccio` i `PARTICIPACIO_ACTIVA=si` (interruptor d'emergència: treure'l o canviar-lo tanca la participació).
10. Supabase Auth: afegir `${PANELL_URL_PUBLICA}/panell/entra/confirma` a les URL de redirecció permeses (canvi de configuració d'Auth remota), crear l'usuari de Daniel i posar `perfils.rol = 'admin'`.
11. Comprovar a Netlify que `x-nf-client-connection-ip` arriba a la funció (sense aquesta capçalera, a producció no s'accepta cap enviament).
12. **Esborrament a petició:** el procediment és a `docs/seguretat/esborrament-a-peticio.md`; s'ha de provar al projecte de proves abans d'obrir a producció.
13. **Hibernació del projecte de proves:** un projecte gratuït en pausa no executa `pg_cron`. Abans de publicar, `pnpm comprova:retencio` és la comprovació; durant l'explotació, cal una alerta de pausa (decisió pendent de Daniel).

## Situació actual

- Hi ha un projecte de Netlify, `atles-refranys` (id `97473be6-f0ed-41bf-9e13-d4fcc10fb616`), a l’equip «Team Kosmik», **sense repositori enllaçat**; els desplegaments són manuals amb el connector (vegeu l’estat de dalt).
- Variables del projecte: `SUPABASE_URL` i `SUPABASE_ANON_KEY` (clau publicable). No hi ha cap clau de servei.

## Es pot desplegar sense enllaçar GitHub?

**Sí, amb la CLI de Netlify en mode manual.** La documentació oficial diu que es pot desplegar un lloc manualment, sense desplegament continu, pujant els fitxers directament des de la carpeta local, i que si les compilacions estan aturades els desplegaments manuals són l’única manera d’actualitzar el lloc ([Get started with Netlify CLI](https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/), apartat «Manual deploys»).

### Esborrany (previsualització) o producció

- Per defecte, `netlify deploy` crea un **desplegament d’esborrany** en una URL única de previsualització; no toca el lloc publicat.
- `netlify deploy --prod` desplega a **producció** (la URL principal del lloc).
- Font: [referència de `netlify deploy`](https://github.com/netlify/cli/blob/main/docs/commands/deploy.md) i la guia de la CLI citada més amunt.

### Next.js

- Des de la CLI 21.0.0 (6-5-2025), `netlify deploy` executa la compilació abans de desplegar per defecte; `--no-build` ho evita ([changelog CLI v21.0.0](https://www.netlify.com/changelog/2025-05-06-cli-v21-0-0/)).
- Amb Next.js (adaptador OpenNext), l’equip d’OpenNext-Netlify indica que **no** s’ha de fer `netlify build` i després `netlify deploy` per separat, perquè els recursos estàtics poden desaparèixer; cal fer la compilació i el desplegament en una sola ordre ([issue #2501](https://github.com/opennextjs/opennextjs-netlify/issues/2501)).
- Per tant, quan hi hagi autorització: `netlify deploy --site 97473be6-f0ed-41bf-9e13-d4fcc10fb616` per a un esborrany. `--prod` només amb el sí de Daniel.

### Com s’autentica la CLI (no s’ha fet)

- `netlify login`: obre el navegador i desa la sessió a la màquina.
- O bé un testimoni d’accés personal a la variable d’entorn `NETLIFY_AUTH_TOKEN`, o el senyalador `--auth` (referència de `netlify deploy`).
- Per triar el projecte sense enllaçar la carpeta de manera permanent es pot fer servir `--site <id>`. `netlify link` desa l’enllaç local a `.netlify/state.json` (ignorat per git); això **no** connecta el repositori de GitHub a Netlify.
- No s’ha creat cap testimoni ni s’ha iniciat sessió.

## Connector de Netlify (user-Netlify): investigació del 8-12-2026, sense executar res

**Operació `deploy-site`** (dins l’eina `netlify-deploy-services-updater`). Esquema llegit amb `GetDynamicTools`, sense cridar-la: l’únic paràmetre és `siteId`. No hi ha cap opció per triar esborrany o producció, ni cap carpeta o branca d’origen.

**Què diu el codi font del servidor MCP oficial de Netlify** ([github.com/netlify/netlify-mcp](https://github.com/netlify/netlify-mcp), fitxer `src/tools/deploy-tools/deploy-site.ts`, revisat el 8-12-2026):

- Descripció: «Deploy a project to an existing Netlify site **and publish it, making it what visitors see**».
- En el servidor remot (el del connector), l’operació **no puja res ella mateixa**: retorna una ordre `npx -y @netlify/mcp@latest --site-id <id> --proxy-path "<url amb un testimoni de pujada vàlid 30 minuts>"` que s’ha d’executar **dins la carpeta del codi**. Aquesta ordre (`netlify-mcp.ts`: `deployDirectory = process.cwd()`) comprimeix la carpeta i la puja a `POST /api/v1/sites/{site_id}/builds`, sense `draft=true` ni `branch`.
- Segons l’especificació de l’API ([netlify/open-api, `swagger.yml`](https://github.com/netlify/open-api/blob/master/swagger.yml), operació `createSiteBuild`): «If no branch is specified, it is treated as a production deploy»; `draft` «creates a draft deploy … never published».

**Conclusió:** `deploy-site` del connector **publica a producció**; no fa un esborrany de previsualització. El codi surt de la carpeta local on s’executa l’ordre retornada (no del repositori de GitHub, que no està enllaçat). No s’ha executat ni l’operació ni l’ordre.

**Via per a un esborrany:** la CLI de Netlify, `netlify deploy` sense `--prod` (vegeu més amunt). Per autenticar-la sense que Daniel doni cap contrasenya a un agent: Daniel crea un **testimoni d’accés personal** al seu compte de Netlify (segons el README del servidor MCP: User settings → OAuth → New access token) i el desa com a secret a la variable d’entorn `NETLIFY_AUTH_TOKEN` de la box, o bé inicia sessió ell mateix amb `netlify login` al navegador. No s’ha creat cap testimoni ni s’ha autenticat la CLI.

## Commit net abans de cada desplegament

- Cada draft i cada publicació es despleguen des d'un **commit net**, sense canvis pendents: `git status --porcelain` ha de sortir buit. No hi ha cap script de desplegament del draft al repositori; la comprovació es fa amb `pnpm comprova:arbre-net`, que falla amb un missatge si hi ha canvis sense commit (o amb `git status --porcelain`). Desplegueu sempre des d'un `git archive <commit>` a `/tmp`, que només conté el que és al commit.
- La publicació a producció, a més, surt d'un **commit pujat** a origin. Després d'un desplegament, anoteu el **deploy id** i el **SHA** del commit desplegat.
- `pnpm pujar <branca>` falla si hi ha canvis sense commit, abans de passar gitleaks i de pujar res.

## Punts de parada

1. Cap desplegament (esborrany o producció) sense el sí de Daniel.
2. No enllaçar el repositori de GitHub a Netlify.
3. El Director de Seguretat revisa abans de publicar.

## Enllaç de PayPal (etapa 1, 8-12-2026)

- L'enllaç és un únic `<a target="_blank" rel="noopener noreferrer">` a `/donacions`, sense scripts ni SDK de PayPal (la CSP no canvia). Es llegeix de la variable d'entorn `NEXT_PUBLIC_ENLLAC_PAYPAL` en servir la pàgina; ha d'estar definida a Netlify abans de construir. Sense valor (o amb un valor que no sigui https de paypal.com o paypal.me), la pàgina mostra un marcador.
- `pnpm comprova:publicacio` mira l'HTML de `/donacions` i **falla** si no hi ha l'enllaç o no és vàlid. No es comprova l'enllaç contra PayPal (retorna 403 als robots).
