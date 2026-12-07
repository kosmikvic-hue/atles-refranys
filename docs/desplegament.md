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

## Connector de Netlify (user-Netlify)
- Les eines disponibles permeten llegir projectes i desplegaments, i l’eina de desplegament només rep l’identificador del projecte: no permet triar entre esborrany i producció ni pujar fitxers des de la box de manera controlada.
- Per això, la via recomanada per a desplegaments manuals és la CLI, sempre amb autorització.

## Punts de parada
1. Cap desplegament (esborrany o producció) sense el sí de Daniel.
2. No enllaçar el repositori de GitHub a Netlify.
3. El Director de Seguretat revisa abans de publicar.
