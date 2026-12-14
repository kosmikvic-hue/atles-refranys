# Llista de llançament (seguretat) · Atles de refranys v1

Font: tercera passada de la revisió P1 del Director de Seguretat (8-12-2026), dictamen «llest amb condicions». Cap desplegament sense el sí explícit de Daniel.

## A. Comprovació del catàleg del remot (Supabase `ekzvwdvgasyuhdtmtahn`)

**Quan:** just abans de publicar, i **després de cada canvi fet des del tauler de Supabase** (per exemple, crear una taula o una funció a `public`). Regla de procés: cap objecte a `public` fora de les migracions del repositori.

**Consulta (només lectura):** [`consulta-cataleg-remot.sql`](consulta-cataleg-remot.sql). Comprova:

1. els permisos d'escriptura **efectius** d'`anon` i `authenticated`, inclosos els que vénen de `PUBLIC` (`has_table_privilege`, `has_any_column_privilege`, `has_sequence_privilege`) sobre taules, vistes, vistes materialitzades, taules particionades i seqüències de `public`, inclosos REFERENCES i TRIGGER;
2. que totes les taules de `public` tenen RLS activat;
3. que tots els objectes de `public` (taules, vistes, seqüències i funcions) són propietat de `postgres`;
4. els permisos per defecte (`pg_default_acl`) de `public` per a `anon`, `authenticated` i `PUBLIC`.

**Què ha de donar:**

| Comprovació                          | Resultat esperat                                                                                                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Permisos d'escriptura efectius    | `0` troballes, «cap»                                                                                                                                                                |
| 2. Taules sense RLS                  | `0` troballes, «cap»                                                                                                                                                                |
| 3. Objectes que no són de `postgres` | `0` troballes, «cap»                                                                                                                                                                |
| 4. Permisos per defecte              | Estat conegut: només files de `supabase_admin` (vegeu [`permisos-per-defecte.md`](permisos-per-defecte.md)). Si hi apareix `postgres` o `PUBLIC`, cal revisar-ho abans de publicar. |

**Resultat de l'execució del 8-12-2026, cap a les 01.20 (hora de Madrid), al remot amb `execute_sql` (només lectura):**

| Comprovació                          | Troballes          | Detall                                                                                         |
| ------------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------- |
| 1. Permisos d'escriptura efectius    | 0                  | cap                                                                                            |
| 2. Taules sense RLS                  | 0                  | cap                                                                                            |
| 3. Objectes que no són de `postgres` | 0                  | cap                                                                                            |
| 4. Permisos per defecte              | 24                 | totes de `supabase_admin` (taules, seqüències i funcions noves per a `anon` i `authenticated`) |
| Recompte                             | 23 taules i vistes | 14 seqüències                                                                                  |

## B. Altres condicions de llançament (de la tercera revisió)

| Condició                                                                                                                    | Estat                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Registre d'Auth obert: recomanat tancar-lo al tauler fins a la fita 2, o anotar-lo com a risc acceptat                      | Pendent de decisió de Daniel o de l'Estrateg. No s'ha tocat.                                                                |
| Protecció de `main` (A4)                                                                                                    | Pendent de la decisió de Daniel. No s'ha tocat.                                                                             |
| HTTP Observatory (mínim B) i ZAP baseline (cap alerta alta) a la previsualització                                           | Pendent: no hi ha cap desplegament.                                                                                         |
| `pnpm comprova:retencio` a l'entorn que es publica (pg_cron amb les dues tasques, logs del rol, `estat_retencio()` a zeros) | Pendent: només s'ha provat en local (`--sense-cron`). `comprova:publicacio` l'exigeix sense `--sense-retencio`.             |
| Procediment d'esborrament a petició (`esborrament-a-peticio.md`) provat al projecte de proves                               | Pendent: provat en local (`tests/bd/participacio.test.ts`).                                                                 |
| Alerta de pausa del projecte (un projecte gratuït en pausa no executa `pg_cron`)                                            | Pendent de decisió de Daniel.                                                                                               |
| Comprovació del catàleg del remot just abans de publicar                                                                    | Feta el 8-12-2026 (taula de dalt); s'ha de repetir just abans de publicar.                                                  |
| Text de `/privacitat`                                                                                                       | Text de l'Advocat integrat (14-12-2026); l'aprova Daniel. `comprova:publicacio` falla mentre hi hagi cap marca `[PENDENT]`. |
