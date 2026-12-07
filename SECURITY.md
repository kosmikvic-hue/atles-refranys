# Política de seguretat

## Com notificar una vulnerabilitat

Fes servir l'**avís privat de vulnerabilitats de GitHub** d'aquest repositori:
[Report a vulnerability](https://github.com/kosmikvic-hue/atles-refranys/security/advisories/new)
(pestanya _Security_ → _Advisories_ → _Report a vulnerability_).

Aquest és l'únic canal. No obris una incidència (_issue_) pública ni publiquis els detalls enlloc fins que estigui corregida.

Inclou, si pots:

- què has trobat i quin impacte creus que té;
- els passos per reproduir-ho;
- la versió o el commit afectat.

## Què pots esperar

- Confirmació de recepció en un termini orientatiu de **7 dies**.
- Una valoració i, si escau, un pla de correcció, també per aquest canal privat.
- Atribució al comunicat de seguretat si ho vols.

## Abast

- El codi d'aquest repositori i la configuració de la base de dades (`supabase/migrations/`).
- No facis proves que degradin el servei, que accedeixin a dades d'altres persones o que ataquin serveis de tercers (Netlify, Supabase, OpenFreeMap).

## Què fer després

Consulta el [pla d'incidents](docs/seguretat/pla-incidents.md).
