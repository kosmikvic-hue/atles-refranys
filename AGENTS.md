# Normes per als agents

- Escriu en català (IEC): interfície, commits, missatges d'error i documentació.
- Abans de lliurar: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:bd && pnpm test:e2e`.
- Si un agent s'equivoca, converteix l'error en una regla de lint o un test amb un missatge que expliqui com corregir-lo.
- No facis servir mai la font de dites prohibida (vegeu `dades/LLICENCIA-DADES.md`).
- Cap clau al codi. Cap publicació ni desplegament sense el sí de Daniel Bosch.
