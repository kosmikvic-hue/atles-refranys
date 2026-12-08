# Domini atlesderefranys.cat: instruccions per a Daniel

Opció a: el domini es manté registrat a Nominalia **amb els DNS a Nominalia**. Netlify només hi serveix el lloc.
Res d'això no s'ha fet encara. Cap pas d'aquest document el fa l'agent: són accions teves.

## Què s'ha verificat i què no

- **Verificat** (documentació oficial de Netlify, consultada el 8-12-2026):
  [Configure external DNS for a custom domain](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/) i
  [HTTPS (SSL)](https://docs.netlify.com/manage/domains/secure-domains-with-https/https-ssl/).
  - Arrel del domini (apex): registre **ALIAS, ANAME o CNAME aplanat** cap a `apex-loadbalancer.netlify.com`; si el proveïdor no ho admet, registre **A** cap a `75.2.60.5`.
  - `www`: registre **CNAME** cap al subdomini de Netlify del lloc, aquí `atles-refranys.netlify.app`.
  - Si assignes l'arrel o el `www`, Netlify afegeix automàticament l'altre; cal configurar tots dos.
  - Netlify recomana, amb DNS externs, fer servir un subdomini (`www`) com a domini principal, perquè l'arrel no pot aprofitar el DNS directe a la CDN.
  - El certificat HTTPS el crea i el renova Netlify amb Let's Encrypt quan afegeixes el domini.
  - Els valors concrets del teu lloc surten a Netlify, a «Domain management > Production domains», en clicar «Pending DNS verification» al costat del domini: **comprova'ls allà** abans d'usar els d'aquí.
- **No verificat:** el nom exacte dels menús i botons de Nominalia, i els de la interfície actual de Netlify (poden variar). Nominalia pot no oferir registres ALIAS/ANAME: en aquest cas, fes servir el registre A. Això no s'ha pogut comprovar sense accés al teu compte.

## Pas 1. Afegir el domini a Netlify

1. Entra al lloc `atles-refranys` al tauler de Netlify i busca la configuració de dominis («Domain management»; no verificat: el nom exacte del menú pot variar).
2. Afegeix el domini personalitzat `atlesderefranys.cat` (és un domini que ja tens: no cal comprar-ne cap de nou ni gastar res).
3. Netlify afegirà també `www.atlesderefranys.cat`. Decideix quin és el **domini principal** (l'altre hi redirigirà). Recomanació de Netlify per a DNS externs: `www` com a principal. L'script de comprovació accepta tots dos casos.
4. Obre el detall «Pending DNS verification» i apunta els valors que et mostra.

## Pas 2. Crear els registres DNS a Nominalia

Entra al panell de Nominalia i busca l'edició de zona DNS del domini `atlesderefranys.cat` (no verificat: el nom exacte del menú pot variar). Crea:

| Nom (host)  | Tipus                                                 | Valor                           |
| ----------- | ----------------------------------------------------- | ------------------------------- |
| `@` (arrel) | ALIAS / ANAME / CNAME aplanat, si Nominalia ho permet | `apex-loadbalancer.netlify.com` |
| `@` (arrel) | **A**, només si no hi ha ALIAS                        | `75.2.60.5`                     |
| `www`       | CNAME                                                 | `atles-refranys.netlify.app`    |

- No posis un ALIAS i un A alhora a l'arrel.
- Si hi ha registres A, AAAA o CNAME antics de l'arrel o del `www` (per exemple, de l'aparcament de Nominalia), els has de substituir: no verificat quins n'hi ha. **No esborris cap registre MX ni TXT** (correu, verificacions) sense saber què són.
- La propagació pot trigar fins a un dia.

## Pas 3. HTTPS

1. Quan Netlify detecti els DNS, el domini deixarà de constar com a pendent.
2. Netlify demana el certificat de Let's Encrypt sol; al tauler (apartat HTTPS, no verificat el nom exacte) hauries de veure'l com a emès. Si no s'emet, torna a provar la verificació des d'allà.
3. Comprova que `https://atlesderefranys.cat/` i `https://www.atlesderefranys.cat/` carreguen amb el cadenat.

## Pas 4. Variable de PayPal a Netlify

A les variables d'entorn del lloc a Netlify, defineix `NEXT_PUBLIC_ENLLAC_PAYPAL` amb l'enllaç de PayPal (és públic, vegeu `.env.example`) **abans de construir**. Sense ell, `/donacions` mostra un marcador i la comprovació de publicació falla (és intencionat).

## Pas 5. Comprovar la publicació al domini propi

Un cop desplegat (amb el sí de Daniel i la revisió del Director de Seguretat):

```bash
pnpm comprova:publicacio https://atlesderefranys.cat
pnpm comprova:publicacio https://www.atlesderefranys.cat
```

Què exigeix l'script per a aquests dos hosts (i només per a ells; a `*.netlify.app` es manté el valor de Netlify):

- URL amb `https`.
- Valor **exacte** de HSTS, el de `src/seguretat/capcaleres.ts` (`max-age=63072000; includeSubDomains`). Si Netlify o una altra capa el canvia, falla.
- Si un dels dos hosts redirigeix a l'altre, la redirecció ha de ser a `https` i entre els dos hosts propis (`atlesderefranys.cat` i `www.atlesderefranys.cat`); la comprovació completa es fa a l'host de destinació.
- Cap script de la insígnia «Powered by Netlify» sense nonce: l'excepció provisional només val a `*.netlify.app`.
- Enllaç de PayPal vàlid a `/donacions`.

Amb el domini propi, l'HSTS de Netlify per defecte de `*.netlify.app` ja no s'hi aplica: cal comprovar-ho en funcionament (no verificat fins que hi hagi desplegament).
