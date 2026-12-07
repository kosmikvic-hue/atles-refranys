# Pla d'incidents de seguretat (una pàgina)

Responsable de les decisions: **Daniel Bosch**. Revisió tècnica: Director de Seguretat.

## 1. Detecció

- Avís privat de vulnerabilitats de GitHub (vegeu [SECURITY.md](../../SECURITY.md)), avisos de seguretat de Dependabot, resultats de la CI (gitleaks, OSV-Scanner, zizmor, Semgrep) o avisos de Supabase i Netlify.

## 2. Avís a Daniel

- Qui ho detecta avisa Daniel el mateix dia, amb: què passa, des de quan, quines dades o serveis afecta i si hi ha dades personals.
- Cap acció irreversible (revocar claus, tornar enrere un desplegament) sense el sí de Daniel.

## 3. Contenció

- **Claus de Supabase:** si es filtra la clau publicable no cal rotar-la (és pública i la RLS limita què pot fer), però cal revisar les polítiques. Si es filtra la clau secreta o de servei, rotar-la al tauler de Supabase i actualitzar-la només on es fa servir (mai al repositori).
- **Netlify:** si el problema és a la versió publicada, tornar a la versió anterior des del tauler de Netlify (_Deploys_ → desplegament anterior → _Publish deploy_), amb el sí de Daniel.
- **Codi:** revertir el commit problemàtic a `main` amb un commit nou (sense `force push`).

## 4. Preservació de proves

- Guardar registres (Supabase _Logs_, Netlify _Logs_), commits i captures abans de canviar res. Anotar l'hora (hora de Madrid) de cada pas.

## 5. Dades personals

- Si hi ha una violació de seguretat de dades personals, valorar amb Daniel la notificació a l'**AEPD en un termini de 72 hores** des que se'n té coneixement (RGPD, art. 33) i, si el risc és alt, a les persones afectades (art. 34).

## 6. Revisió posterior

- En una setmana: causa, què ha funcionat, què no, i quina **regla de lint, test o comprovació de la CI** evita que es repeteixi (mètode de programació amb agents d'alta confiança).
