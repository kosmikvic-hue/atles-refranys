import { estatDeLaRevisio, esCapa, territoriDeLaForma, tipusDeLloc } from "@/domini/llocs";
import type { Capa, EstatRevisio, SlugTerritori, TipusPoblacio } from "@/domini/llocs";
import { desinverteixArticle, normalitzaCerca, normalitzaEstricte, slugifica } from "@/domini/text";
import { utmNordALatLon } from "@/domini/utm";
import { camp, llegeixCsv, llista } from "./csv";
import type { Fila } from "./csv";
import { fontDeLaTaula } from "./fonts";
import type { CodiFont } from "./fonts";

export type ClassificacioLloc = "lloc" | "no_es_lloc" | "per_verificar";

const CLASSIFICACIONS: readonly ClassificacioLloc[] = ["lloc", "no_es_lloc", "per_verificar"];

export interface PoblacioPreparada {
  font: CodiFont;
  id_font: string;
  tipus: TipusPoblacio;
  nom_ca: string;
  nom_font: string | null;
  slug: string;
  territori: SlugTerritori | null;
  comarca: string | null;
  codi_oficial: string | null;
  lat: number | null;
  lon: number | null;
  coord_font: CodiFont | null;
  municipi_pare: string | null;
  alies: AliesPreparat[];
  estat_dada: "provisional" | "verificada";
  classificacio: ClassificacioLloc;
  font_descripcio: string;
  url_font: string | null;
  llicencia: string;
  notes: string | null;
}

export interface AliesPreparat {
  alies: string;
  llengua: "ca" | "es" | "fr" | "it";
  font_descripcio: string | null;
  llicencia: string | null;
}

export interface RelacioPreparada {
  dita_a_id: string;
  dita_b_id: string;
  tipus: "variant" | "mantenir_separades" | "dubtos" | "redundant";
  original_id: string | null;
  decisio_origen: string | null;
  decisio_v3: string | null;
  confianca: string | null;
  motiu: string | null;
  font: string | null;
  estat: string;
}

export interface DitaPreparada {
  id: string;
  text: string;
  text_norm: string;
  tipus: "principal" | "variant";
  principal_id: string | null;
  variant_de_id: string | null;
  nota_font: string | null;
  problemes_qualitat: string[];
  prioritat: boolean;
  puntuacio_prioritat: number | null;
  despectiu: boolean;
  despectiu_nivell: "alt" | "moderat" | "baix" | null;
  despectiu_tipus: string | null;
  despectiu_motiu: string | null;
}

export interface DitaLlocPreparat {
  dita_id: string;
  poblacio: string;
  lloc_text_font: string;
  capa: Capa;
  confianca: "alta" | "mitjana" | "baixa";
  motiu: string;
  estat: EstatRevisio;
}

export interface DadesPreparades {
  grups: { slug: string; nom: string }[];
  categories: { slug: string; nom: string }[];
  assignacioGrups: { categoria: string; grup: string }[];
  correspondencia: { categoria_original: string; categoria: string; regla: string }[];
  poblacions: PoblacioPreparada[];
  dites: DitaPreparada[];
  atribucions: {
    dita_id: string;
    pagina: string;
    url: string;
    oldid: number | null;
    data_revisio: string | null;
  }[];
  ditesCategories: { dita_id: string; categoria: string }[];
  ditesLlocs: DitaLlocPreparat[];
  relacions: RelacioPreparada[];
  informe: {
    poblacions_files_font: number;
    poblacions_ids_repetits: number;
    dites_despectives: number;
    llocs_viquidites: number;
    llocs_enllacats_a_poblacio_oficial: number;
    llocs_creats_des_de_viquidites: number;
    llocs_no_geografics: number;
    coordenades_completades_amb_wikidata: number;
    parelles_dita_lloc_no_geografiques: number;
    parelles_dita_lloc_fusionades: number;
    parelles_dita_lloc_retirades_v3: number;
  };
}

const TIPUS_DE_NIVELL: Record<string, TipusPoblacio> = {
  municipi: "municipi",
  parròquia: "municipi",
  nucli: "nucli",
  urbanització: "nucli",
  llogaret: "nucli",
  població: "nucli",
  localitat: "nucli",
  barri: "barri",
  "entitat municipal descentralitzada": "entitat",
  despoblat: "altres",
};

const ORDRE_CONFIANCA = { alta: 0, mitjana: 1, baixa: 2 } as const;

function confianca(valor: string): "alta" | "mitjana" | "baixa" {
  if (valor === "alta" || valor === "mitjana" || valor === "baixa") return valor;
  throw new Error(`Confiança desconeguda: «${valor}».`);
}

function nombreOpcional(valor: string): number | null {
  if (valor.trim() === "") return null;
  const n = Number(valor);
  if (!Number.isFinite(n)) throw new Error(`Nombre no vàlid: «${valor}».`);
  return n;
}

function textOpcional(valor: string): string | null {
  return valor.trim() === "" ? null : valor.trim();
}

const DECISIONS_NO_PUBLICADES = new Set(["confirmar capa", "dubtós"]);

function estatDeLaParellaV3(estatV3: string, revisio: string, decisioV3: string): EstatRevisio {
  if (estatV3 !== "actiu" && estatV3 !== "dubtós") {
    throw new Error(`Estat v3 de parella dita–lloc desconegut: «${estatV3}».`);
  }
  if (estatV3 === "dubtós") return "en_revisio";
  if (DECISIONS_NO_PUBLICADES.has(revisio.trim()) || DECISIONS_NO_PUBLICADES.has(decisioV3.trim())) {
    return "en_revisio";
  }
  return estatDeLaRevisio(revisio);
}

const TIPUS_RELACIO: Record<string, RelacioPreparada["tipus"]> = {
  variant: "variant",
  "mantenir separades": "mantenir_separades",
  "possible duplicat o variant (dubtós)": "dubtos",
  "redundant (fusionats)": "redundant",
};

function tipusRelacio(valor: string): RelacioPreparada["tipus"] {
  const tipus = TIPUS_RELACIO[valor];
  if (!tipus) throw new Error(`Tipus de relació entre dites desconegut: «${valor}».`);
  return tipus;
}

function estatDada(valor: string): "provisional" | "verificada" {
  if (valor === "provisional" || valor === "verificada") return valor;
  throw new Error(`Estat de població desconegut: «${valor}». Afegeix-lo a l'enum estat_dada.`);
}

function nivellDespectiu(valor: string): "alt" | "moderat" | "baix" {
  if (valor === "alt" || valor === "moderat" || valor === "baix") return valor;
  throw new Error(`Nivell de despectiu desconegut: «${valor}».`);
}

function coordenadesDeLaTaula(
  f: Fila,
  font: CodiFont,
): Pick<PoblacioPreparada, "lat" | "lon" | "coord_font"> {
  const lat = nombreOpcional(camp(f, "lat"));
  const lon = nombreOpcional(camp(f, "lon"));
  if (lat !== null && lon !== null) return { lat, lon, coord_font: font };
  const x = nombreOpcional(camp(f, "utm_x_m"));
  const y = nombreOpcional(camp(f, "utm_y_m"));
  if (x !== null && y !== null) return { ...utmNordALatLon(x, y, 31), coord_font: "icgc_nomenclator_2020" };
  return { lat: null, lon: null, coord_font: null };
}

/** Decisions del Curador: llocs que no ho són o que encara s'han de verificar. */
function classifica(poblacions: readonly PoblacioPreparada[], files: Fila[]): void {
  const perId = new Map(poblacions.map((p) => [p.id_font, p]));
  for (const f of files) {
    const id = camp(f, "id_poblacio");
    const classificacio = CLASSIFICACIONS.find((c) => c === camp(f, "classificacio"));
    const poblacio = perId.get(id);
    if (!classificacio)
      throw new Error(`Classificació desconeguda per a ${id}: fes servir ${CLASSIFICACIONS.join(", ")}.`);
    if (!poblacio)
      throw new Error(`poblacions_classificacio.csv cita ${id}, que no és a poblacions_taula_v3.csv.`);
    poblacio.classificacio = classificacio;
  }
}

function poblacionsDeLaTaula(files: Fila[]): { poblacions: PoblacioPreparada[]; repetits: number } {
  const vistos = new Set<string>();
  const poblacions: PoblacioPreparada[] = [];
  for (const f of files) {
    const id = camp(f, "id_poblacio");
    if (vistos.has(id)) continue;
    vistos.add(id);
    const nivell = camp(f, "nivell");
    const tipus = TIPUS_DE_NIVELL[nivell];
    if (!tipus) throw new Error(`Nivell de població desconegut: «${nivell}». Afegeix-lo a TIPUS_DE_NIVELL.`);
    const font = fontDeLaTaula(camp(f, "font"));
    const alies = (["es", "fr", "it"] as const).flatMap((llengua) =>
      llista(camp(f, `alies_${llengua}`)).map((a) => ({
        alies: a,
        llengua,
        font_descripcio: textOpcional(camp(f, "font_alies")),
        llicencia: textOpcional(camp(f, "llicencia_alies")),
      })),
    );
    const municipi = textOpcional(camp(f, "municipi"));
    poblacions.push({
      font,
      id_font: id,
      tipus,
      nom_ca: desinverteixArticle(camp(f, "nom_ca")),
      nom_font: textOpcional(camp(f, "nom_font")),
      slug: "",
      territori: territoriDeLaForma(camp(f, "territori")),
      comarca: null,
      codi_oficial: textOpcional(camp(f, "codi_oficial")),
      ...coordenadesDeLaTaula(f, font),
      municipi_pare: tipus === "municipi" ? null : municipi,
      alies,
      estat_dada: estatDada(camp(f, "estat")),
      classificacio: "lloc",
      font_descripcio: camp(f, "font"),
      url_font: textOpcional(camp(f, "url_font")),
      llicencia: camp(f, "llicencia"),
      notes: textOpcional(camp(f, "notes")),
    });
  }
  return { poblacions, repetits: files.length - poblacions.length };
}

function completaAlguer(poblacions: PoblacioPreparada[]): void {
  const alguer = poblacions.find((p) => p.id_font === "pob-baa85116cb" && p.codi_oficial === "090003");
  if (!alguer) return;
  alguer.nom_ca = "l'Alguer";
  alguer.territori = "alguer";
  alguer.lat = 40.558;
  alguer.lon = 8.3193;
  alguer.coord_font = "wikidata";
  alguer.notes = "Nom català i coordenades (Wikidata Q166282) completats.";
  const aliesNous: AliesPreparat[] = [
    {
      alies: "l'Alguer",
      llengua: "ca",
      font_descripcio: "Wikidata Q166282 (noms català i italià de l'Alguer)",
      llicencia: "CC0 1.0",
    },
    {
      alies: "Alguer",
      llengua: "ca",
      font_descripcio: "Wikidata Q166282 (noms català i italià de l'Alguer)",
      llicencia: "CC0 1.0",
    },
  ];
  for (const a of aliesNous) {
    if (!alguer.alies.some((e) => e.alies === a.alies && e.llengua === a.llengua)) {
      alguer.alies.push(a);
    }
  }
  const nucli = poblacions.find((p) => p.id_font === "pob-e25f429651");
  if (nucli && nucli.municipi_pare === null) {
    nucli.municipi_pare = "l'Alguer";
  }
}

const PARLARS_A_LLOC_REAL: Readonly<Record<string, string>> = {
  "ll-balearic": "ll-illesbalears",
  "ll-mallorqui": "ll-mallorca",
  "ll-menorqui": "ll-menorca",
  "ll-rossellones": "ll-rossello",
};

function normalitzaParlars(llocAPoblacio: Map<string, PoblacioPreparada>): void {
  const balears = llocAPoblacio.get("ll-illesbalears");
  if (balears) {
    for (const alies of ["Illes Balears", "Balears"]) {
      if (!balears.alies.some((e) => e.alies === alies && e.llengua === "ca")) {
        balears.alies.push({
          alies,
          llengua: "ca",
          font_descripcio: "Noms catalans de les Illes Balears",
          llicencia: "CC BY-SA 4.0",
        });
      }
    }
  }
  for (const [parlarId, destiId] of Object.entries(PARLARS_A_LLOC_REAL)) {
    const parlar = llocAPoblacio.get(parlarId);
    const desti = llocAPoblacio.get(destiId);
    if (!parlar || !desti) continue;
    parlar.classificacio = "no_es_lloc";
    llocAPoblacio.set(parlarId, desti);
  }
}

function indexaPerNom(poblacions: readonly PoblacioPreparada[]): Map<string, PoblacioPreparada[]> {
  const index = new Map<string, PoblacioPreparada[]>();
  for (const p of poblacions) {
    const clau = normalitzaCerca(p.nom_ca);
    index.set(clau, [...(index.get(clau) ?? []), p]);
  }
  return index;
}

function triaCandidat(
  candidats: readonly PoblacioPreparada[],
  territori: SlugTerritori | null,
): PoblacioPreparada | null {
  const delTerritori = territori ? candidats.filter((c) => c.territori === territori) : candidats;
  const municipis = delTerritori.filter((c) => c.tipus === "municipi");
  const triats = municipis.length > 0 ? municipis : delTerritori;
  return triats.length === 1 ? (triats[0] ?? null) : null;
}

const TIPUS_ENLLACABLES = new Set<TipusPoblacio>(["municipi", "nucli"]);

function assignaSlugs(poblacions: PoblacioPreparada[], ambDites: ReadonlySet<string>): void {
  const ordre = [...poblacions].sort((a, b) => {
    const da = ambDites.has(a.id_font) ? 0 : 1;
    const db = ambDites.has(b.id_font) ? 0 : 1;
    if (da !== db) return da - db;
    const ma = a.tipus === "municipi" ? 0 : 1;
    const mb = b.tipus === "municipi" ? 0 : 1;
    if (ma !== mb) return ma - mb;
    return a.id_font < b.id_font ? -1 : a.id_font > b.id_font ? 1 : 0;
  });
  const usats = new Set<string>();
  for (const p of ordre) {
    const base = slugifica(p.nom_ca) || "lloc";
    const opcions = [base, p.territori ? `${base}-${p.territori}` : null].filter(
      (x): x is string => x !== null,
    );
    let slug = opcions.find((o) => !usats.has(o));
    for (let n = 2; slug === undefined; n++) {
      const candidat = `${opcions.at(-1) ?? base}-${n}`;
      if (!usats.has(candidat)) slug = candidat;
    }
    usats.add(slug);
    p.slug = slug;
  }
}

export function preparaDades(carpeta: string): DadesPreparades {
  const correspondencia = llegeixCsv(carpeta, "categories_correspondencia.csv");
  const grups = new Map<string, string>();
  const categories = new Map<string, { slug: string; nom: string }>();
  const assignacio = new Map<string, string>();
  for (const f of correspondencia) {
    const nom = camp(f, "categoria_normalitzada");
    categories.set(slugifica(nom), { slug: slugifica(nom), nom });
    const grup = textOpcional(camp(f, "grup"));
    if (grup) {
      grups.set(slugifica(grup), grup);
      assignacio.set(slugifica(nom), slugifica(grup));
    }
  }

  const taula = llegeixCsv(carpeta, "poblacions_taula_v3.csv");
  const { poblacions, repetits } = poblacionsDeLaTaula(taula);
  classifica(poblacions, llegeixCsv(carpeta, "poblacions_classificacio.csv"));
  completaAlguer(poblacions);
  const perNom = indexaPerNom(poblacions);

  const coordenades = new Map<string, { lat: number; lon: number }>();
  for (const f of llegeixCsv(carpeta, "llocs_coordenades_wikidata.csv")) {
    const lat = nombreOpcional(camp(f, "lat"));
    const lon = nombreOpcional(camp(f, "lon"));
    if (lat !== null && lon !== null) coordenades.set(camp(f, "clau"), { lat, lon });
  }

  const llocAPoblacio = new Map<string, PoblacioPreparada>();
  let enllacats = 0;
  let creats = 0;
  let noGeografics = 0;
  let ambWikidata = 0;
  for (const l of llegeixCsv(carpeta, "llocs_viquidites_v3.csv")) {
    const tipusFont = camp(l, "tipus");
    if (tipusFont === "registre no geogràfic") {
      noGeografics++;
      continue;
    }
    const nom = camp(l, "nom").trim();
    const tipus = tipusDeLloc(tipusFont);
    const territori = territoriDeLaForma(camp(l, "territori"));
    const comarca = textOpcional(camp(l, "comarca"));
    const pagina = textOpcional(camp(l, "pagina"));
    const coord = coordenades.get(pagina ?? nom) ?? coordenades.get(nom) ?? null;
    let poblacio: PoblacioPreparada | null = null;
    if (TIPUS_ENLLACABLES.has(tipus) || tipusFont === "lloc (pàgina de Viquidites)") {
      const noms = [nom, camp(l, "nom_oficial_icgc")].filter((n) => n.trim() !== "");
      for (const n of noms) {
        poblacio ??= triaCandidat(perNom.get(normalitzaCerca(n)) ?? [], territori);
      }
    }
    if (poblacio) {
      enllacats++;
      poblacio.comarca ??= comarca;
      if (poblacio.lat === null && coord) {
        poblacio.lat = coord.lat;
        poblacio.lon = coord.lon;
        poblacio.coord_font = "wikidata";
        ambWikidata++;
      }
    } else {
      creats++;
      if (coord) ambWikidata++;
      poblacio = {
        font: "viquidites",
        id_font: camp(l, "lloc_id"),
        tipus,
        nom_ca: nom,
        nom_font: null,
        slug: "",
        territori,
        comarca,
        codi_oficial: null,
        lat: coord?.lat ?? null,
        lon: coord?.lon ?? null,
        coord_font: coord ? "wikidata" : null,
        municipi_pare: null,
        alies: [],
        estat_dada: "provisional",
        classificacio: "lloc",
        font_descripcio: `Viquidites (${camp(l, "font_resolucio") || "lloc citat a les dites"})`,
        url_font: pagina
          ? `https://ca.wikiquote.org/wiki/${encodeURIComponent(pagina.replaceAll(" ", "_"))}`
          : null,
        llicencia: "CC BY-SA 4.0",
        notes:
          "Lloc creat a partir de Viquidites: no s'ha pogut enllaçar amb cap població de la taula oficial.",
      };
      poblacions.push(poblacio);
    }
    llocAPoblacio.set(camp(l, "lloc_id"), poblacio);
  }

  normalitzaParlars(llocAPoblacio);

  const prioritaris = new Map<string, Fila>();
  for (const f of llegeixCsv(carpeta, "prioritaris_primera_llista_revisat_v3.csv"))
    prioritaris.set(camp(f, "id"), f);

  const dites: DitaPreparada[] = llegeixCsv(carpeta, "dites_v3.csv").map((f) => {
    const id = camp(f, "id");
    const prioritari = prioritaris.get(id);
    const despectiu = camp(f, "despectiu") === "sí";
    const noPublicar = camp(f, "publicacio").trim() !== "";
    if (despectiu !== noPublicar) {
      throw new Error(
        `La dita ${id} té «despectiu» = «${camp(f, "despectiu")}» però «publicacio» = «${camp(f, "publicacio")}». Les dues marques han de coincidir: revisa-ho amb el Curador.`,
      );
    }
    const tipus = camp(f, "tipus");
    if (tipus !== "principal" && tipus !== "variant")
      throw new Error(`Tipus de dita desconegut: «${tipus}».`);
    return {
      id,
      text: camp(f, "text"),
      text_norm: normalitzaEstricte(camp(f, "text")),
      tipus,
      principal_id: textOpcional(camp(f, "principal_id")),
      nota_font: textOpcional(camp(f, "nota_viquidites")),
      problemes_qualitat: llista(camp(f, "problemes_qualitat")),
      prioritat: prioritari !== undefined,
      puntuacio_prioritat: prioritari ? nombreOpcional(camp(prioritari, "puntuacio")) : null,
      despectiu,
      variant_de_id: textOpcional(camp(f, "variant_de")),
      despectiu_nivell: despectiu ? nivellDespectiu(camp(f, "despectiu_nivell")) : null,
      despectiu_tipus: despectiu ? textOpcional(camp(f, "despectiu_tipus")) : null,
      despectiu_motiu: despectiu ? textOpcional(camp(f, "despectiu_motiu")) : null,
    };
  });

  const atribucions = llegeixCsv(carpeta, "dites_atribucio_v3.csv").map((f) => ({
    dita_id: camp(f, "dita_id"),
    pagina: camp(f, "pagina"),
    url: camp(f, "url"),
    oldid: nombreOpcional(camp(f, "oldid")),
    data_revisio: textOpcional(camp(f, "data_revisio")),
  }));

  const ditesCategories = [
    ...new Map(
      llegeixCsv(carpeta, "dites_categories_v3.csv").map((f) => {
        const fila = { dita_id: camp(f, "dita_id"), categoria: slugifica(camp(f, "categoria")) };
        return [`${fila.dita_id}|${fila.categoria}`, fila] as const;
      }),
    ).values(),
  ];

  const parelles = new Map<string, DitaLlocPreparat>();
  let noGeografiques = 0;
  let fusionades = 0;
  let retiradesV3 = 0;
  for (const f of llegeixCsv(carpeta, "dites_llocs_v3.csv")) {
    const capa = camp(f, "capa_v3");
    if (camp(f, "estat_v3") === "retirat") {
      retiradesV3++;
      continue;
    }
    if (!esCapa(capa)) {
      noGeografiques++;
      continue;
    }
    const poblacio = llocAPoblacio.get(camp(f, "lloc_id"));
    if (!poblacio) throw new Error(`Lloc sense població: «${camp(f, "lloc_id")}».`);
    const fila: DitaLlocPreparat = {
      dita_id: camp(f, "dita_id"),
      poblacio: `${poblacio.font}|${poblacio.id_font}`,
      lloc_text_font: camp(f, "forma_font"),
      capa,
      confianca: confianca(camp(f, "confianca_revisada") || camp(f, "confianca")),
      motiu: camp(f, "motiu"),
      estat: estatDeLaParellaV3(camp(f, "estat_v3"), camp(f, "revisio_decisio"), camp(f, "decisio_v3")),
    };
    const clau = `${fila.dita_id}|${fila.poblacio}|${fila.capa}`;
    const existent = parelles.get(clau);
    if (existent) {
      fusionades++;
      const millor =
        (existent.estat === "aprovada" ? 0 : 1) - (fila.estat === "aprovada" ? 0 : 1) ||
        ORDRE_CONFIANCA[existent.confianca] - ORDRE_CONFIANCA[fila.confianca];
      if (millor <= 0) continue;
    }
    parelles.set(clau, fila);
  }

  const relacions: RelacioPreparada[] = llegeixCsv(carpeta, "dites_relacions_v3.csv").map((f) => ({
    dita_a_id: camp(f, "id_a"),
    dita_b_id: camp(f, "id_b"),
    tipus: tipusRelacio(camp(f, "relacio")),
    original_id: textOpcional(camp(f, "id_original")),
    decisio_origen: textOpcional(camp(f, "decisio_origen")),
    decisio_v3: textOpcional(camp(f, "decisio_v3")),
    confianca: textOpcional(camp(f, "confianca")),
    motiu: textOpcional(camp(f, "motiu")),
    font: textOpcional(camp(f, "font")),
    estat: camp(f, "estat"),
  }));

  const ambDites = new Set([...parelles.values()].map((p) => p.poblacio.split("|")[1] ?? ""));
  assignaSlugs(poblacions, ambDites);

  return {
    grups: [...grups].map(([slug, nom]) => ({ slug, nom })),
    categories: [...categories.values()],
    assignacioGrups: [...assignacio].map(([categoria, grup]) => ({ categoria, grup })),
    correspondencia: correspondencia.map((f) => ({
      categoria_original: camp(f, "categoria_original"),
      categoria: slugifica(camp(f, "categoria_normalitzada")),
      regla: camp(f, "regla"),
    })),
    poblacions,
    dites,
    atribucions,
    ditesCategories,
    ditesLlocs: [...parelles.values()],
    relacions,
    informe: {
      poblacions_files_font: taula.length,
      poblacions_ids_repetits: repetits,
      dites_despectives: dites.filter((d) => d.despectiu).length,
      llocs_viquidites: llocAPoblacio.size + noGeografics,
      llocs_enllacats_a_poblacio_oficial: enllacats,
      llocs_creats_des_de_viquidites: creats,
      llocs_no_geografics: noGeografics,
      coordenades_completades_amb_wikidata: ambWikidata,
      parelles_dita_lloc_no_geografiques: noGeografiques,
      parelles_dita_lloc_fusionades: fusionades,
      parelles_dita_lloc_retirades_v3: retiradesV3,
    },
  };
}
