# Participació: peces 2, 3 i 4

Les tres peces fan servir la mateixa base que la peça 1 (`src/servidor/participacio/enviament.ts` i
`src/components/participacio/FormulariParticipacio.tsx`): interruptor que falla en tancat, edat mínima de 14
anys, cessió CC BY-SA 4.0, versió de l'avís (`VERSIO_AVIS`), Turnstile carregat només després d'un clic,
hash de xarxa amb la sal diària (IP de `x-nf-client-connection-ip`) i el rol limitat `atles_participacio`,
que només pot executar les funcions de la llista blanca (`tests/bd/participacio.test.ts`). Tot entra
«pendent» i es modera al panell intern (`/panell`).

Retenció comuna (decisió de Daniel, 15-12-2026): les propostes pendents o rebutjades de totes les taules
(`explicacions`, `jo_tambe_ho_dic`, `aportacions`) s'esborren en passar `termini_propostes_mesos` (1 mes)
amb la tasca diària `atles-purga-propostes`; `estat_retencio()` les compta totes.

## Peça 2: «Jo també ho dic» amb el poble

- Migració: `supabase/migrations/20261215120000_peca2_jo_tambe.sql`.
- Formulari a la fitxa (`/dita/[id]`), botó «Jo també ho dic». El poble es tria de l'autocompletat
  (`/api/poblacions/[text]` → `public.cerca_poblacions`; el text va al camí perquè la CDN de Netlify no distingeix `?q=`, sense accents i amb àlies en castellà o francès); el
  formulari només envia l'identificador de la població.
- Funció del rol limitat: `participacio.diu_tambe`. Moderació: `public.jo_tambe_pendents` i
  `public.modera_jo_tambe`. Les acceptades surten al mapa de la fitxa com a llocs de la comunitat
  (`public.llocs_comunitat`) i al recompte de persones.

| Dada                                   | Finalitat                                                                   | Retenció                                                      |
| -------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Refrany i població triada de la llista | revisar i, si s'accepta, comptar-la i marcar el poble al mapa               | acceptada: mentre sigui publicada; pendent o rebutjada: 1 mes |
| Cessió i `versio_avis`                 | constància de la cessió (no es demana l'edat: decisió de Daniel, 7-12-2026) | amb la resposta                                               |

No es desa cap identificador de persona ni de dispositiu (`usuari_id` i `dispositiu_hash` buits), cap text
lliure ni cap dada de contacte. Avís de privacitat: versió 2026-12-15 (apartats 2, 3, 4, 8 i 11).

## Peça 3: «Proposa una variant»

- Migració: `supabase/migrations/20261215130000_peca3_variants.sql`.
- Formulari a la fitxa, a «Altres maneres de dir-ho». Camps: el text de la variant (5–300 caràcters, una línia)
  i, opcionalment, el poble triat de l'autocompletat. Si el text ja és a l'Atles (`public.text_estricte`, la
  mateixa normalització que `dites.text_norm`), no es desa.
- Funció del rol limitat: `participacio.proposa_variant`. Moderació: `public.aportacions_pendents` i
  `public.modera_aportacio` (comunes amb la peça 4). En acceptar-la, es publica com a dita de la comunitat
  (`origen = 'usuari'`, id `us-…`) lligada a la forma principal, amb el poble a la capa «on es diu». La fitxa
  en cita la font com a «aportació anònima de la comunitat».
- Esborrament a petició: `public.esborra_aportacio_a_peticio(text)` (moderació o SQL editor), pel text exacte;
  al registre no en queda el text.

| Dada                                                                | Finalitat                                  | Retenció                                                      |
| ------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------- |
| Text de la variant i refrany de base                                | revisar-la i, si s'accepta, publicar-la    | acceptada: mentre sigui publicada; pendent o rebutjada: 1 mes |
| Poble triat de la llista (opcional)                                 | marcar-lo al mapa si s'accepta             | igual que la variant                                          |
| Declaració de 14 anys, cessió (`accepta_llicencia`) i `versio_avis` | constància de l'edat mínima i de la cessió | amb la variant                                                |

## Peça 4: «Aporta un refrany nou»

- Migració: `supabase/migrations/20261215140000_peca4_refranys_nous.sql`.
- Pàgina `/aporta` (enllaçada des de la cerca: «No hi has trobat el refrany que busques? Aporta’l»). Camps: el
  text del refrany (5–300 caràcters, una línia) i, opcionalment, el poble de l'autocompletat. Si ja és a
  l'Atles, no es desa.
- Funció del rol limitat: `participacio.proposa_refrany`. Moderació, publicació (dita principal de la comunitat,
  id `us-…`, amb el poble a la capa «on es diu»), esborrament a petició i retenció: els de la peça 3.
- El peu de totes les pàgines cita com a font «Viquidites i aportacions anònimes de la comunitat revisades per
  l’Atles».
- El botó «Jo també ho dic» és just sota el mapa de la fitxa, perquè el mapa ha de cabre a la primera pantalla
  (`tests/e2e/mapa-gran.spec.ts`). La ubicació la pot revisar el Dissenyador d'interfície.

| Dada                                                                | Finalitat                                  | Retenció                                                   |
| ------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------- |
| Text del refrany                                                    | revisar-lo i, si s'accepta, publicar-lo    | acceptat: mentre sigui publicat; pendent o rebutjat: 1 mes |
| Poble triat de la llista (opcional)                                 | marcar-lo al mapa si s'accepta             | igual que el refrany                                       |
| Declaració de 14 anys, cessió (`accepta_llicencia`) i `versio_avis` | constància de l'edat mínima i de la cessió | amb el refrany                                             |

## Interfície de la fitxa (15-12-2026)

Segons la proposta del Dissenyador d'Interfície (`ux/participacio-2026-12-15/proposta.md`):

- Ruta de navegació a dalt de tot; després, el títol, el recompte i el grup «Participa en aquest refrany»
  («Jo també ho dic», primari, i «Proposa una variant», secundari), abans del mapa.
- Els tres formularis de la fitxa (jo també, variant i significat) són `<dialog>` modals natius: el focus va
  al formulari en obrir-lo, el focus queda dins el diàleg i torna al botó en tancar-lo (Esc o «Tanca»).
  `obreDialeg` (`dialegs.ts`) és l'única crida a `showModal`; no hi ha `useEffect` ni temporitzadors.
- Capçalera, portada, peu i cerca porten l'enllaç a `/aporta`; `/aporta` mostra el formulari sempre.
- `/aporta?text=…` només omple el camp (`textCercatPerAportar`: mateix filtre que el refrany; si no el
  passa, el camp queda buit); no es desa res i React escapa el text.
- Mòbil en horitzontal (844×390): els botons de participació van a la dreta de la ruta perquè el mapa
  sencer continuï a la primera pantalla; el text d'ajuda queda només per a lectors de pantalla.
