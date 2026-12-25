export interface MetadataPagina {
  readonly title: string | { readonly absolute: string };
  readonly description: string;
  readonly alternates: { readonly canonical: string };
  readonly openGraph: {
    readonly type: "website";
    readonly locale: "ca_ES";
    readonly siteName: string;
    readonly url: string;
    readonly title: string;
    readonly description: string;
    images: {
      readonly url: string;
      readonly width: number;
      readonly height: number;
      readonly alt: string;
    }[];
  };
  readonly twitter: {
    readonly card: "summary_large_image";
    readonly title: string;
    readonly description: string;
    images: string[];
  };
}

export const URL_LLOC = "https://atlesderefranys.cat";
export const NOM_LLOC = "Atles de refranys dels Països Catalans";
export const TITOL_PORTADA = "Atles de refranys dels Països Catalans · Dites i mapa en català";
export const DESCRIPCIO_PORTADA =
  "Explora més d'11.400 refranys i dites populars en català situats al mapa dels Països Catalans. Cerca per poble, tema o significat i participa-hi.";
export const ORGANITZACIO = "Associació KOSMIK";
export const LLICENCIA_DADES = "https://creativecommons.org/licenses/by-sa/4.0/";
export const IMATGE_OG = "/og-atles-1200x630.png";
const ALT_IMATGE_OG =
  "Atles de refranys dels Països Catalans — mapa i recull de més d’11.400 dites en català";

export const PARAMETRE_CERCA = "q";

export function metadadesPagina(cami: string, titol: string, descripcio: string): MetadataPagina {
  return {
    title: titol,
    description: descripcio,
    alternates: { canonical: cami },
    openGraph: {
      type: "website",
      locale: "ca_ES",
      siteName: NOM_LLOC,
      url: cami,
      title: `${titol} · ${NOM_LLOC}`,
      description: descripcio,
      images: [{ url: IMATGE_OG, width: 1200, height: 630, alt: ALT_IMATGE_OG }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${titol} · ${NOM_LLOC}`,
      description: descripcio,
      images: [IMATGE_OG],
    },
  };
}

export function metadadesPortada(): MetadataPagina {
  return {
    title: { absolute: TITOL_PORTADA },
    description: DESCRIPCIO_PORTADA,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "ca_ES",
      siteName: NOM_LLOC,
      url: "/",
      title: TITOL_PORTADA,
      description: DESCRIPCIO_PORTADA,
      images: [{ url: IMATGE_OG, width: 1200, height: 630, alt: ALT_IMATGE_OG }],
    },
    twitter: {
      card: "summary_large_image",
      title: TITOL_PORTADA,
      description: DESCRIPCIO_PORTADA,
      images: [IMATGE_OG],
    },
  };
}

export const RUTES_PUBLIQUES_ESTATIQUES = ["/", "/mapa", "/aporta", "/donacions"] as const;

const ORGANITZACIO_ID = `${URL_LLOC}/#organitzacio`;

export function dadesEstructurades(): string {
  const graf = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${URL_LLOC}/#lloc`,
        url: `${URL_LLOC}/`,
        name: NOM_LLOC,
        inLanguage: "ca",
        publisher: { "@id": ORGANITZACIO_ID },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${URL_LLOC}/cerca?${PARAMETRE_CERCA}={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": ORGANITZACIO_ID,
        name: ORGANITZACIO,
        url: URL_LLOC,
        logo: `${URL_LLOC}/icona-512.png`,
      },
      {
        "@type": "Dataset",
        "@id": `${URL_LLOC}/#recull`,
        name: "Recull de refranys i dites populars dels Països Catalans",
        description:
          "Recull de més d'11.400 refranys i dites populars en català, situats al mapa dels Països Catalans: Catalunya, el País Valencià, les Illes Balears, la Catalunya Nord, la Franja de Ponent, Andorra i l'Alguer. Font base: Viquidites (CC BY-SA 4.0).",
        url: `${URL_LLOC}/`,
        inLanguage: "ca",
        license: LLICENCIA_DADES,
        isAccessibleForFree: true,
        creator: { "@id": ORGANITZACIO_ID },
        publisher: { "@id": ORGANITZACIO_ID },
        spatialCoverage: {
          "@type": "Place",
          name: "Països Catalans (Catalunya, País Valencià, Illes Balears, Catalunya Nord, Franja de Ponent, Andorra i l'Alguer)",
        },
        isBasedOn: "https://ca.wikiquote.org/",
        keywords: ["refranys", "dites", "català", "Països Catalans", "paremiologia"],
      },
    ],
  };
  return JSON.stringify(graf).replaceAll("<", "\\u003c");
}
