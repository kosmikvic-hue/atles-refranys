# Excepcions de Semgrep

Cada excepció és una marca `nosemgrep` en una sola línia, amb el motiu al costat i aquí. No se n'afegeixen sense la revisió del Director de Seguretat.

| Fitxer                                                                | Motiu                                                                                                                                                                                                                                           | Revisió                                                              |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `scripts/local/genera-entorn.ts` (clau `secret` de `TURNSTILE_PROVA`) | És la clau secreta **de prova** que Cloudflare publica a la seva documentació («Testing»): sempre valida i no protegeix res. Només s'usa a l'entorn local, i el servidor la rebutja a producció (`src/domini/participacio.ts`, claus de prova). | Director de Seguretat, revisió P2 de la peça 1 (14-12-2026), punt 10 |
