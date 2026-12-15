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
  (`/api/poblacions` → `public.cerca_poblacions`, sense accents i amb àlies en castellà o francès); el
  formulari només envia l'identificador de la població.
- Funció del rol limitat: `participacio.diu_tambe`. Moderació: `public.jo_tambe_pendents` i
  `public.modera_jo_tambe`. Les acceptades surten al mapa de la fitxa com a llocs de la comunitat
  (`public.llocs_comunitat`) i al recompte de persones.

| Dada                                          | Finalitat                                                     | Retenció                                                      |
| --------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| Refrany i població triada de la llista        | revisar i, si s'accepta, comptar-la i marcar el poble al mapa | acceptada: mentre sigui publicada; pendent o rebutjada: 1 mes |
| Declaració de 14 anys, cessió i `versio_avis` | constància de l'edat mínima i de la cessió                    | amb la resposta                                               |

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
