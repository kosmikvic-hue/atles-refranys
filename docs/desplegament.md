# Desplegament a Netlify (investigació, sense desplegar)

**Estat:** només documentació. No s’ha fet cap desplegament, no s’ha enllaçat el repositori a Netlify i no s’ha autenticat la CLI. Qualsevol desplegament, encara que sigui un esborrany, necessita el sí explícit de Daniel.

## Situació actual
- Hi ha un projecte de Netlify buit, `atles-refranys` (id `97473be6-f0ed-41bf-9e13-d4fcc10fb616`), a l’equip «Team Kosmik», **sense repositori enllaçat** i sense cap desplegament.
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

## Punts de parada
1. Cap desplegament (esborrany o producció) sense el sí de Daniel.
2. No enllaçar el repositori de GitHub a Netlify.
3. El Director de Seguretat revisa abans de publicar.
