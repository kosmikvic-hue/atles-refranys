export interface FontDeDades {
  codi: string;
  nom: string;
  organisme: string;
  url: string;
  llicencia: string;
  llicencia_url: string;
  text_atribucio: string;
  data_consulta: string;
}

export const FONTS: readonly FontDeDades[] = [
  {
    codi: "viquidites",
    nom: "Viquidites (ca.wikiquote.org)",
    organisme: "Comunitat de Viquidites (Wikimedia)",
    url: "https://ca.wikiquote.org",
    llicencia: "CC BY-SA 4.0",
    llicencia_url: "https://creativecommons.org/licenses/by-sa/4.0/deed.ca",
    text_atribucio: "Viquidites (ca.wikiquote.org), CC BY-SA 4.0",
    data_consulta: "2026-12-07",
  },
  {
    codi: "icgc_nomenclator_2020",
    nom: "Nomenclàtor oficial de toponímia major de Catalunya (llista de 2020)",
    organisme: "Comissió de Toponímia de Catalunya / ICGC",
    url: "https://icgc-web-pro.s3.eu-central-1.amazonaws.com/produccio/s3fs-public/icgc_nomenclator_2020_84646.xlsx",
    llicencia: "CC BY 4.0",
    llicencia_url: "https://catnet-ip.icgc.cat/SBC/Account/ReadTermsOfUse",
    text_atribucio: "ICGC, Nomenclàtor oficial de toponímia major de Catalunya, CC BY 4.0",
    data_consulta: "2026-12-07",
  },
  {
    codi: "icv_ntv",
    nom: "Nomenclàtor Toponímic Valencià (NTV)",
    organisme: "Institut Cartogràfic Valencià",
    url: "https://terramapas.icv.gva.es/0103_NTV",
    llicencia: "CC BY 4.0",
    llicencia_url: "https://icv.gva.es/va/condiciones-de-uso-de-la-geoinformacion-icv",
    text_atribucio: "ICV, Nomenclàtor Toponímic Valencià, CC BY 4.0",
    data_consulta: "2026-12-07",
  },
  {
    codi: "ine",
    nom: "INE (API Tempus): municipis",
    organisme: "Instituto Nacional de Estadística",
    url: "https://servicios.ine.es/wstempus/js/ES/VALORES_VARIABLE/19",
    llicencia: "CC BY 4.0",
    llicencia_url: "https://www.ine.es/ine/codigobp/politica_difusion_es.pdf",
    text_atribucio: "INE, CC BY 4.0",
    data_consulta: "2026-12-07",
  },
  {
    codi: "istat",
    nom: "ISTAT: comuni i località",
    organisme: "Istituto Nazionale di Statistica",
    url: "https://www.istat.it/classificazione/codici-dei-comuni-delle-province-e-delle-regioni/",
    llicencia: "CC BY 4.0",
    llicencia_url: "https://www.istat.it/note-legali/",
    text_atribucio: "ISTAT, CC BY 4.0",
    data_consulta: "2026-12-07",
  },
  {
    codi: "wikidata",
    nom: "Wikidata",
    organisme: "Comunitat de Wikidata (Wikimedia)",
    url: "https://www.wikidata.org",
    llicencia: "CC0 1.0",
    llicencia_url: "https://www.wikidata.org/wiki/Wikidata:Licensing",
    text_atribucio: "Wikidata, CC0",
    data_consulta: "2026-12-07",
  },
  {
    codi: "ign_ngbe",
    nom: "Nomenclátor Geográfico Básico de España (NGBE), registres NGMEP",
    organisme: "Instituto Geográfico Nacional (IGN)",
    url: "https://www.ign.es/wfs-inspire/ngbe",
    llicencia: "CC BY 4.0",
    llicencia_url: "https://www.ign.es/wfs-inspire/ngbe?service=WFS&request=GetCapabilities",
    text_atribucio: "IGN, Nomenclátor Geográfico Básico de España, CC BY 4.0",
    data_consulta: "2026-12-07",
  },
];
export type CodiFont =
  | "viquidites"
  | "icgc_nomenclator_2020"
  | "icv_ntv"
  | "ine"
  | "istat"
  | "wikidata"
  | "ign_ngbe";

export function fontDeLaTaula(descripcio: string): CodiFont {
  if (descripcio.startsWith("ICGC")) return "icgc_nomenclator_2020";
  if (descripcio.startsWith("ICV")) return "icv_ntv";
  if (descripcio.startsWith("INE")) return "ine";
  if (descripcio.startsWith("ISTAT")) return "istat";
  if (descripcio.startsWith("Wikidata")) return "wikidata";
  if (descripcio.startsWith("IGN")) return "ign_ngbe";
  throw new Error(`Font de població desconeguda: «${descripcio}». Afegeix-la a src/importacio/fonts.ts.`);
}
