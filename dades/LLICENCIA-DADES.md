# Llicència i origen de les dades

Aquesta carpeta conté dades de tercers. **No** estan cobertes per la llicència AGPL-3.0 del codi.

| Fitxers | Origen | Llicència |
| --- | --- | --- |
| `dites.csv`, `dites_atribucio.csv`, `dites_categories.csv`, `dites_llocs_revisat.csv`, `llocs_viquidites.csv`, `prioritaris_primera_llista_revisat.csv`, `categories_correspondencia.csv` | [Viquidites](https://ca.wikiquote.org/) (textos de les dites i atribució per pàgina i revisió), amb la revisió i classificació del Curador de dades de l'Atles | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ca). Cal citar Viquidites i compartir les obres derivades amb la mateixa llicència. |
| `poblacions_taula_provisional.csv` | ICGC (Nomenclàtor oficial de toponímia major de Catalunya), ICV (Nomenclàtor Toponímic Valencià), INE, ISTAT i Wikidata | Cada fila porta les columnes `font`, `url_font` i `llicencia` (CC BY 4.0 o CC0 1.0). Totes les files són **provisionals**. |
| `llocs_coordenades_wikidata.csv` | [Wikidata](https://www.wikidata.org/), extret amb `scripts/dades/extreu-coordenades-wikidata.ts` del fitxer `llocs-wikidata.json` de la identitat | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ca) |

## Dades v3 (7-12-2026)

L'aplicació importa els fitxers `_v3` del Curador (`dites_v3.csv`, `dites_relacions_v3.csv`, `dites_llocs_v3.csv`, `dites_atribucio_v3.csv`, `dites_categories_v3.csv`, `llocs_viquidites_v3.csv`, `prioritaris_primera_llista_revisat_v3.csv`, `poblacions_taula_v3.csv`). Els fitxers originals es conserven sense tocar.

| Fitxers v3 | Origen | Llicència |
| --- | --- | --- |
| Dites, atribució, categories, relacions, llocs de les dites i prioritaris (`*_v3.csv`, excepte poblacions) | Viquidites, amb la revisió del Curador | CC BY-SA 4.0 |
| `poblacions_taula_v3.csv` (8.678 files, totes provisionals; àlies en castellà, francès i italià) | ICGC, ICV, INE, IGN (Nomenclátor Geográfico Básico de España, NGBE/NGMEP, nuclis de les Balears), INSEE, ISTAT i Wikidata | Cada fila porta `font` i `llicencia`; els àlies porten `font_alies` i `llicencia_alies`. CC BY 4.0 (ICGC, ICV, INE, IGN), Licence Ouverte 2.0 (INSEE) i CC0 1.0 (Wikidata). |

## Normes

- Només es fan servir les fonts d'aquesta taula. Hi ha un test (`tests/arquitectura/normes.test.ts`) que falla si apareix la font de dites prohibida a les dades o al codi d'importació.
- `SHA256SUMS` permet comprovar que els fitxers són els que va lliurar el Curador: `cd dades/font && sha256sum -c ../SHA256SUMS`.
- Les descàrregues en brut de les fonts de poblacions no es guarden al repositori.
- Els refranys marcats com a despectius es conserven a la base de dades amb la marca, però no es publiquen (decisió de Daniel Bosch, 7-12-2026).
