# Esborrament a petició (dret de supressió)

Qui vulgui que s'esborri un significat que va proposar escriu a l'adreça de contacte de KOSMIK (`[PENDENT]` a `/privacitat`). Atès que les propostes són anònimes (no hi ha compte), l'única manera de trobar-les és el **refrany** i el **text exacte** que la persona recorda haver enviat; no es guarda cap adreça de correu ni cap identificador que permeti localitzar-la d'una altra manera.

## Qui ho pot fer

- Una persona moderadora o administradora, amb la sessió del panell (el rol `authenticated` amb `es_gestor()`).
- L'administració de la base de dades, des de l'editor SQL de Supabase (sessió de `postgres`, sense rol de sessió).
- **Ningú més:** `anon`, el rol limitat `atles_participacio` i les persones registrades sense rol de moderació reben «permission denied» o «Només les persones moderadores…».

## Passos

1. Confirmar per correu que la sol·licitud ve de qui afirma (n'hi ha prou que sàpiga el text exacte; no es demana cap document).
2. Trobar l'identificador del refrany (`dites.id`) a la fitxa pública.
3. Executar:

   ```sql
   select public.esborra_explicacio_a_peticio('<id del refrany>', '<text exacte del significat>');
   ```

   La comparació no distingeix majúscules ni accents i ignora els espais de les vores; la puntuació ha de coincidir. Només s'esborren propostes d'origen `usuari` (les de fonts oficials no es toquen), siguin pendents, aprovades o rebutjades.

4. El resultat és el nombre de files esborrades: **1** (fet), **0** (no coincideix: demanar el text exacte; no s'esborra res) o un error si falta el refrany o el text és massa curt (menys de 15 caràcters).
5. Respondre a la persona en un mes com a màxim (art. 12.3 del RGPD).

## Què queda registrat

Una fila a `registre_moderacio` amb `accio = 'esborra_a_peticio'`, l'identificador de la proposta esborrada, el refrany (`detall.dita_id`) i la persona que ho ha fet (buit si és l'administració des de l'editor SQL). **Mai no hi queda el text del significat.**

## Altres dades de la mateixa persona

No n'hi ha cap vinculable: els comptadors de xarxa es purguen cada hora i només guarden hashes amb sal diària. Les propostes de refranys o variants i «Jo també ho dic» no s'identifiquen amb cap persona.

## Prova

`tests/bd/participacio.test.ts`, bloc «esborrament a petició i baixa de persones moderadores»: permisos (anon, rol limitat, persona sense rol, moderadora, administració), coincidència sense accents ni majúscules, text que no coincideix, text massa curt, registre sense text i baixa d'una moderadora (`on delete set null`).
