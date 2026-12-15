# Atles de refranys dels Països Catalans

Aplicació web de l'Associació KOSMIK per consultar dites i refranys en català i veure **on es diuen** en un mapa. Les dites provenen de [Viquidites](https://ca.wikiquote.org/) (CC BY-SA 4.0).

Estat: **fita 1** (esquelet, esquema amb RLS, importació i tres pantalles amb dades reals). No està publicada.

## Tecnologia

- Next.js (App Router) + React + TypeScript estricte, amb pnpm.
- Supabase (Postgres amb RLS a totes les taules). En local i a la CI s'emula amb Postgres 17 + PostgREST.
- MapLibre GL amb l'estil d'OpenFreeMap, recolorit amb els tokens de marca.
- Proves: Vitest (unitaris, arquitectura i base de dades) i Playwright amb axe (e2e i accessibilitat).

## Estructura

| Carpeta               | Què hi ha                                                                   | Pot importar                             |
| --------------------- | --------------------------------------------------------------------------- | ---------------------------------------- |
| `src/domini`          | Lògica pura (text, coordenades, mapa, participació)                         | res del projecte                         |
| `src/servidor`        | Consultes a Supabase (només servidor, `server-only`) i verificador antibots | `domini`                                 |
| `src/components`      | Components de React                                                         | `domini` (els de client, mai `servidor`) |
| `src/app`             | Rutes de Next.js                                                            | tot el que hi ha a dalt                  |
| `src/importacio`      | Preparació i escriptura de les dades                                        | `domini`                                 |
| `src/estil/marca`     | Tokens, marca i fonts (còpia exacta de la identitat definitiva)             | —                                        |
| `supabase/migrations` | Esquema i seguretat (RLS)                                                   | —                                        |
| `supabase/local`      | Emulació dels rols de Supabase **només** per a local i CI                   | —                                        |
| `dades/`              | CSV de dades i [llicències](dades/LLICENCIA-DADES.md)                       | —                                        |

ESLint bloqueja les importacions entre capes i els patrons prohibits (`useEffect`, temporitzadors, estils en línia, valors de marca fixos). Cada regla explica com corregir l'error.

## Arrencada en local

Cal Node 24, pnpm 10 i Postgres 17 (amb les eines `initdb` i `pg_ctl`).

```bash
pnpm install
./scripts/local/arrenca.sh   # Postgres (54322), esquema, importació, Supabase Auth i API local (54321) i bústia de correu
pnpm build && pnpm start     # http://localhost:3000
pnpm local:atura             # atura l'entorn local pels PID desats a .local/ (mai per nom)
```

`arrenca.sh` genera `.env.local` amb claus locals aleatòries (no serveixen fora del teu ordinador). Les claus reals no es posen mai al codi: vegeu `.env.example`.

## Proves

```bash
pnpm lint && pnpm typecheck
pnpm test             # unitaris i arquitectura
pnpm test:bd          # RLS com a anon, authenticated, gestor i service_role; importació idempotent
pnpm test:e2e          # 7 dispositius: mòbil 390 (vertical i horitzontal), tauleta 768 i 1024 (vertical i horitzontal) i ordinador 1440
pnpm captures [carpeta]  # captures de tots aquests dispositius
```

## Llicències

- Codi: [AGPL-3.0](LICENSE).
- Dites: Viquidites, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ca). L'atribució és visible al peu de totes les pàgines i a cada fitxa.
- Poblacions: ICGC, ICV, INE i ISTAT (CC BY 4.0) i Wikidata (CC0). Detall a [dades/LLICENCIA-DADES.md](dades/LLICENCIA-DADES.md).
- Mapa: © col·laboradors d'OpenStreetMap, OpenFreeMap i OpenMapTiles.
- Fonts tipogràfiques: SIL Open Font License (`src/estil/marca/fonts`).

## Base de dades remota (Supabase)

- Projecte `atles-refranys` (ref `ekzvwdvgasyuhdtmtahn`, eu-central-1). Les migracions de `supabase/migrations/` s'hi apliquen tal com són, en ordre; `supabase/local/` és només per a local i CI.
- Càrrega inicial sense cadena de connexió: `pnpm bd:prepara && pnpm dades:importa` en local i després `pnpm dades:lots-remot`, que escriu a `.local/remot/lots/` (ignorat per git) lots SQL per executar en ordre al remot. El primer lot s'atura si el remot ja té dades.
- Reimportacions (quan el Curador canviï dades): `pnpm dades:importa` amb `DATABASE_URL` del remot en un fitxer ignorat per git (p. ex. `.env.remot`), mai al repositori ni als registres.
- La clau de servei no cal a Netlify: l'app només llegeix amb `SUPABASE_URL` i `SUPABASE_ANON_KEY` (clau publicable), al servidor.

## Participació (etapa 2, peça 1)

- **Enviament.** Les aportacions anònimes (ara només «Aporta el significat») passen per una acció del servidor (`src/app/dita/[id]/accions.ts`): zod estricte, declaració de 14 anys, text validat (`validaTextLliure`), Turnstile verificat al servidor i una sola crida a `participacio.proposa_significat` amb el rol limitat `atles_participacio` (`DATABASE_URL_PARTICIPACIO`, només a `src/servidor/participacio/bd.ts`). Aquest rol no té cap permís de taula: només `EXECUTE` sobre 5 funcions de l'esquema privat `participacio` (no exposat a l'API). `anon` i `authenticated` no tenen cap política d'escriptura.
- **Tot entra pendent.** Quotes atòmiques per xarxa i globals (`config`: `limit_xarxa_dia`, `limit_global_dia`), hash de xarxa HMAC amb sal diària (IPv4 sencera, IPv6 al /64) i sal i comptadors esborrats al cap de 2 dies per una tasca de `pg_cron` cada hora (`atles-purga-xarxa`), encara que no hi hagi enviaments. Les propostes pendents o rebutjades s'esborren als `termini_propostes_mesos` (1 mes, decidit per Daniel el 15-12-2026; abans 12 provisionals) amb `atles-purga-propostes`; les dades d'una persona moderadora, 6 mesos després de la baixa (`perfils.baixa_el`), amb `atles-purga-moderadors`. Cada proposta desa la cessió CC BY-SA 4.0 i la versió de l'avís acceptat. Cap IP ni identificador de persona a la taula.
- **Moderació.** `/panell` (noindex, fora del mapa del lloc): entrada amb enllaç màgic de Supabase Auth (registre tancat, `shouldCreateUser: false`), galetes `__Host-` httpOnly i l'accés el decideix `perfils.rol` (`es_gestor()`), no cap correu al codi. Accepta i Rebutja criden `public.modera_explicacio` (`security definer`, només `authenticated` i amb `es_gestor()`), que deixa rastre a `registre_moderacio`; en acceptar es revaliden la fitxa i les xifres de la portada.
- **Interruptor.** `PARTICIPACIO_ACTIVA=si` i `ATLES_ENTORN` coherent amb el projecte de Supabase; si no, el formulari no surt i el servidor rebutja (falla en tancat).
- **Retenció.** `pnpm comprova:retencio` falla (codi ≠ 0) si no hi ha `pg_cron` amb les tres tasques de purga actives, si el rol no té `log_parameter_max_length_on_error=0` o si `estat_retencio()` no torna zeros; `--sense-cron` només existeix en local. `pnpm comprova:publicacio` l'executa abans de donar per bona una publicació (`--sense-retencio`, només CI i local). Vegeu `docs/desplegament.md`.
- **Esborrament a petició.** `public.esborra_explicacio_a_peticio(dita, text)`; procediment a `docs/seguretat/esborrament-a-peticio.md`.
- **URL del panell per entorn.** `PANELL_URL_PUBLICA` (https, només l'origen), validada per `urlPublicaDelPanell`; a producció només un host de `HOSTS_PROPIS`, a proves mai un de producció.
- **Ampliacions.** «Jo també ho dic» i «Proposa una variant / un refrany nou» s'afegeixen com a noves funcions a `participacio` (amb la seva entrada a la llista blanca del test `participacio.test.ts`), un nou `AccioAntibots` i una acció a `accions.ts`.

## Requisits de la fita 2 (pendents, documentats)

- **Revalidació immediata de la fitxa.** Ara les pàgines `/dita/[id]` i `/lloc/[slug]` es regeneren com a molt cada hora (`revalidate = 3600`), cosa acceptada mentre no hi hagi panell. Quan existeixi el panell de gestió, **cada canvi de publicació** (publicar, despublicar, marcar com a despectiva, retirar una parella dita–lloc) ha de revalidar a l'instant la fitxa afectada i les pàgines que hi enllacen (inici, cerca, llocs), amb `revalidatePath` o `revalidateTag` dins l'acció del panell. Cal un test e2e que publiqui o despubliqui des del panell i comprovi que la fitxa canvia sense esperar.
- **Botó «Informa d'aquest refrany» a la fitxa.** Ha de posar la dita a la cua de revisió del panell. La marca de despectives no és exhaustiva; aquest botó permet que qualsevol persona n'assenyali una que no ho estigui. Cal respectar l'edat mínima de 14 anys, el consentiment i la protecció antibots (Turnstile), i no guardar cap dada personal que no calgui.
- **Participació (revisió P1, B1).** Ara `authenticated` no pot escriure a `perfils`, `jo_tambe_ho_dic`, `aportacions` ni `explicacions`. Quan s’activi la participació a la fita 2, els vots nous de «Jo també ho dic» han d’entrar com a **`pendent`** (o només per una funció del servidor), mai directament com a `aprovada`; la política `alta_propia` actual exigeix `aprovada` i s’haurà de canviar. Cal un test que falli si una inserció queda `aprovada`.
- **Registre de Supabase Auth (B1).** Continua obert: el connector de Supabase no té cap eina de configuració d’Auth i no s’ha tancat per cap altra via. Pendent de decisió. Cal una comprovació (CI o llista de llançament) que avisi si el registre està obert mentre la participació no estigui activa.
- **A4. Protecció de `main`** (exigir PR, CI verda, bloquejar `force push` i esborrat). No s’ha tocat: ho decideix Daniel.
- **A5. Entorns separats.** Les variables de Netlify `SUPABASE_URL` i `SUPABASE_ANON_KEY` tenen context `all`. Separar previsualització (Supabase de proves) i producció.
- **Millora 1.** Columnes internes de `dites` visibles a `anon` (`despectiu_motiu`, `exclosa_motiu`, `problemes_qualitat`) i `principal_id` de 17 dites públiques que apunta a dites no públiques: limitar columnes o servir-les per vista pública.
- **Millora 2.** Validar `id` i `slug` amb zod abans de consultar; substituir el `.or()` amb text interpolat de `consultes.ts` per `.in()` o una RPC.
- **Millora 3.** Funcions `SECURITY DEFINER`: valorar moure-les a un esquema no exposat; a `recompte_jo_tambe`, llindar mínim per no identificar persones en poblacions amb un sol vot.
- **Millora 4.** Rendiment de Supabase: 11 polítiques permissives múltiples, 18 claus foranes sense índex, 12 índexs sense ús.
- **Millora 6.** Afegir `eslint-plugin-security` i `eslint-plugin-no-unsanitized`.
- **Millora 7.** La cerca es fa a cada petició sense memòria cau ni límit de peticions: afegir-ne a la previsualització.
- **Privacitat.** El text de `/privacitat` és un esborrany: el text final l’aprova Daniel. Pendent de comprovar en un desplegament real de Netlify que no posa galetes.
- **Gestor i columnes privades d'`explicacions` (Estrateg, 7-12-2026, 23.31).** Des de la migració `explicacions_columnes_authenticated`, `authenticated` (també el gestor) només pot llegir les 12 columnes públiques d'`explicacions`, igual que `anon`: no pot llegir `autor_id`, `dispositiu_hash` ni `revisat_per`. Si el panell de la fita 2 necessita aquestes columnes (p. ex. saber qui ha proposat una explicació o qui l'ha revisada), hi accedirà per una **funció o vista de gestor** que comprovi `es_gestor()` (funció `security definer` amb `search_path` fixat en un esquema no exposat, o vista només per al gestor), no tornant a donar el `SELECT` de la taula a `authenticated`. Cal un test que aquesta via només funcioni per al gestor.
- **B1-bis (Estrateg, 8-12-2026, 00.21).** Des de la migració `20261207233609_b1bis_sense_escriptura`, ni `anon` ni `authenticated` (tampoc el gestor) tenen `insert`, `update`, `delete` ni `truncate` a cap taula de `public`, ni permisos de columna, ni ús de seqüències. El gestor escriu amb funcions `security definer` que comproven `es_gestor()` (peça 1: `modera_explicacio`); l'app no fa servir mai `service_role` (test d'arquitectura). El test B1-bis recorre totes les taules i seqüències de `public` des del catàleg.
- **Permisos per defecte de `supabase_admin`.** No s'han pogut revocar pel connector (error `42501`). Detall i què caldria: [docs/seguretat/permisos-per-defecte.md](docs/seguretat/permisos-per-defecte.md).
