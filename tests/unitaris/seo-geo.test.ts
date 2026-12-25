import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  dadesEstructurades,
  DESCRIPCIO_PORTADA,
  metadadesPagina,
  metadadesPortada,
  NOM_LLOC,
  RUTES_PUBLIQUES_ESTATIQUES,
  TITOL_PORTADA,
  URL_LLOC,
} from "@/domini/seo";

const ARREL = join(import.meta.dirname, "..", "..");
const llegeix = (cami: string) => readFileSync(join(ARREL, cami), "utf8");

const ICONES = [
  "favicon.svg",
  "favicon.ico",
  "favicon-16.png",
  "favicon-32.png",
  "favicon-48.png",
  "apple-touch-icon.png",
  "icona-192.png",
  "icona-512.png",
  "icona-maskable-512.png",
  "og-atles-1200x630.png",
];

const MIDES: Readonly<Record<string, readonly [number, number]>> = {
  "favicon-16.png": [16, 16],
  "favicon-32.png": [32, 32],
  "favicon-48.png": [48, 48],
  "apple-touch-icon.png": [180, 180],
  "icona-192.png": [192, 192],
  "icona-512.png": [512, 512],
  "icona-maskable-512.png": [512, 512],
  "og-atles-1200x630.png": [1200, 630],
};

function midaPng(cami: string): readonly [number, number] {
  const dades = readFileSync(join(ARREL, cami));
  return [dades.readUInt32BE(16), dades.readUInt32BE(20)];
}

describe("icones i imatge Open Graph v2.0", () => {
  it("tots els fitxers d'icones i l'OG són a public/ i a l'arrel del lloc", () => {
    for (const nom of ICONES)
      expect(
        existsSync(join(ARREL, "public", nom)),
        `Falta public/${nom}: copia'l de redisseny-v2/seo-grafics/.`,
      ).toBe(true);
  });

  it("les mides dels PNG són les aprovades", () => {
    for (const [nom, mida] of Object.entries(MIDES)) expect(midaPng(`public/${nom}`), nom).toEqual(mida);
  });

  it("no queda cap icona blava antiga (#14286B) als favicons ni a les icones", () => {
    for (const carpeta of ["public", "public/marca"])
      for (const nom of [
        ...ICONES.filter((n) => n.endsWith(".svg")),
        "favicon-web.svg",
        "apple-touch-icon.svg",
        "icona-192.svg",
        "icona-512.svg",
        "icona-maskable-512.svg",
      ]) {
        const cami = `${carpeta}/${nom}`;
        if (existsSync(join(ARREL, cami)))
          expect(
            llegeix(cami),
            `${cami} encara té el blau antic: substitueix-lo per la icona v2.0.`,
          ).not.toContain("#14286B");
      }
  });

  it("el layout enllaça les icones v2.0 i el manifest de l'arrel", () => {
    const icones = llegeix("src/app/layout.tsx");
    for (const ruta of ["/favicon.ico", "/favicon.svg", "/apple-touch-icon.png"])
      expect(icones).toContain(`"${ruta}"`);
    expect(icones).not.toContain("/marca/favicon");
    expect(icones).not.toContain("/marca/apple");
    expect(icones).not.toContain("/marca/site.webmanifest");
    expect(icones).toContain('manifest: "/site.webmanifest"');
  });
});

describe("manifest", () => {
  const manifest = JSON.parse(llegeix("public/site.webmanifest")) as Record<string, unknown>;

  it("té el nom en català, els colors v2.0 i l'inici", () => {
    expect(manifest).toMatchObject({
      name: NOM_LLOC,
      short_name: "Atles de refranys",
      lang: "ca",
      start_url: "/",
      display: "standalone",
      background_color: "#F8F4EC",
      theme_color: "#F8F4EC",
    });
  });

  it("declara les icones 192, 512 i maskable, i totes existeixen", () => {
    const icones = manifest["icons"] as { src: string; sizes: string; purpose: string }[];
    expect(icones.map((i) => [i.src, i.sizes, i.purpose])).toEqual([
      ["/icona-192.png", "192x192", "any"],
      ["/icona-512.png", "512x512", "any"],
      ["/icona-maskable-512.png", "512x512", "maskable"],
    ]);
    for (const icona of icones) expect(existsSync(join(ARREL, "public", icona.src))).toBe(true);
  });
});

describe("metadades SEO", () => {
  it("la portada té el títol, la descripció, el canonical i l'Open Graph aprovats", () => {
    const layout = llegeix("src/app/layout.tsx");
    expect(layout).toContain("metadataBase: new URL(URL_LLOC)");
    expect(layout).toContain("default: TITOL_PORTADA");
    expect(layout).toContain("template: `%s · ${NOM_LLOC}`");
    expect(layout).toContain("description: DESCRIPCIO_PORTADA");
    expect(layout).toContain('type: "website"');
    expect(layout).toContain('locale: "ca_ES"');
    expect(layout).toContain("siteName: NOM_LLOC");
    expect(layout).toContain("url: IMATGE_OG");
    expect(layout).toContain('card: "summary_large_image"');
    expect(TITOL_PORTADA).toBe("Atles de refranys dels Països Catalans · Dites i mapa en català");
    expect(DESCRIPCIO_PORTADA).toBe(
      "Explora més d'11.400 refranys i dites populars en català situats al mapa dels Països Catalans. Cerca per poble, tema o significat i participa-hi.",
    );
    expect(URL_LLOC).toBe("https://atlesderefranys.cat");

    const portada = metadadesPortada();
    expect(portada.title).toEqual({ absolute: TITOL_PORTADA });
    expect(portada.alternates.canonical).toBe("/");
  });

  it("cada pàgina té el seu canonical propi i l'Open Graph coherent", () => {
    const m = metadadesPagina("/mapa", "Mapa general", "Descripció");
    expect(m.alternates.canonical).toBe("/mapa");
    expect(m.openGraph.url).toBe("/mapa");
    expect(m.openGraph.title).toBe(`Mapa general · ${NOM_LLOC}`);
    expect(m.twitter.card).toBe("summary_large_image");
  });

  it("totes les pàgines públiques defineixen un canonical propi (cap hereta el de la portada)", () => {
    const pagines = [
      "src/app/page.tsx",
      "src/app/mapa/page.tsx",
      "src/app/cerca/page.tsx",
      "src/app/aporta/page.tsx",
      "src/app/donacions/page.tsx",
      "src/app/privacitat/page.tsx",
      "src/app/dita/[id]/page.tsx",
      "src/app/lloc/[slug]/page.tsx",
    ];
    for (const pagina of pagines)
      expect(
        llegeix(pagina),
        `${pagina} ha de definir alternates.canonical amb metadadesPortada() o metadadesPagina().`,
      ).toMatch(/metadades(Portada|Pagina)\(/);
    expect(
      llegeix("src/app/layout.tsx"),
      "El layout no ha de fixar cap canonical: les filles l'heretarien.",
    ).not.toContain("canonical");
  });

  it("els títols i les descripcions de les pàgines públiques són únics", async () => {
    const pagines = await Promise.all([
      import("@/app/mapa/page"),
      import("@/app/cerca/page"),
      import("@/app/aporta/page"),
      import("@/app/donacions/page"),
      import("@/app/privacitat/page"),
    ]);
    const titols = pagines.map((p) => p.metadata.title);
    const descripcions = pagines.map((p) => p.metadata.description);
    expect(new Set(titols).size).toBe(titols.length);
    expect(new Set(descripcions).size).toBe(descripcions.length);
    for (const d of descripcions) expect(typeof d).toBe("string");
    const canonicals = pagines.map((p) => p.metadata.alternates?.canonical);
    expect(canonicals).toEqual(["/mapa", "/cerca", "/aporta", "/donacions", "/privacitat"]);
  });

  it("el panell és noindex, nofollow", async () => {
    const { metadata } = await import("@/app/panell/layout");
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });
});

describe("dades estructurades (JSON-LD)", () => {
  const text = dadesEstructurades();
  const dades = JSON.parse(text) as { "@graph": Record<string, unknown>[] };

  it("és JSON vàlid amb WebSite, Organization i Dataset", () => {
    expect(dades["@graph"].map((n) => n["@type"])).toEqual(["WebSite", "Organization", "Dataset"]);
  });

  it("el SearchAction apunta al paràmetre real de /cerca", async () => {
    const web = dades["@graph"][0] as { potentialAction: { target: { urlTemplate: string } } };
    expect(web.potentialAction.target.urlTemplate).toBe(`${URL_LLOC}/cerca?q={search_term_string}`);
    expect(llegeix("src/app/cerca/page.tsx")).toContain('params["q"]');
    const { DadesEstructurades } = await import("@/components/marc/DadesEstructurades");
    expect(typeof DadesEstructurades).toBe("function");
    expect(llegeix("src/app/page.tsx")).toContain("<DadesEstructurades />");
  });

  it("el Dataset cita la llicència CC BY-SA 4.0, Viquidites i l'Alguer, i mai cap altra font prohibida", () => {
    const dataset = dades["@graph"][2] as Record<string, unknown>;
    expect(dataset["license"]).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
    expect(dataset["inLanguage"]).toBe("ca");
    expect(JSON.stringify(dataset)).toContain("Viquidites");
    expect(JSON.stringify(dataset)).toContain("Alguer");
    expect(text).not.toContain("<");
  });

  it("el component posa el nonce de la CSP al <script>", () => {
    expect(llegeix("src/components/marc/DadesEstructurades.tsx")).toContain("nonce={nonce}");
  });
});

describe("robots, sitemap i llms.txt", () => {
  it("robots.txt permet el lloc, bloqueja el panell i l'API i indica el sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/panell", "/api"] },
      sitemap: `${URL_LLOC}/sitemap.xml`,
    });
  });

  it("el sitemap només té rutes públiques estàtiques reals, totes existents", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls).toEqual(RUTES_PUBLIQUES_ESTATIQUES.map((r) => new URL(r, URL_LLOC).href));
    for (const ruta of RUTES_PUBLIQUES_ESTATIQUES) {
      const fitxer = ruta === "/" ? "src/app/page.tsx" : `src/app${ruta}/page.tsx`;
      expect(existsSync(join(ARREL, fitxer)), `${ruta} és al sitemap però no existeix ${fitxer}.`).toBe(true);
    }
    expect(urls.join(" ")).not.toMatch(/panell|\/api|cerca|privacitat/);
  });

  it("llms.txt és en català, explica l'Atles i cita Viquidites amb CC BY-SA 4.0", () => {
    const llms = llegeix("public/llms.txt");
    for (const text of [
      NOM_LLOC,
      "Associació KOSMIK",
      "Catalunya Nord",
      "Franja de Ponent",
      "Andorra",
      "l'Alguer",
      "11.400",
      "Viquidites",
      "CC BY-SA 4.0",
      "https://atlesderefranys.cat",
    ])
      expect(llms, `Falta «${text}» a public/llms.txt.`).toContain(text);
    for (const ruta of ["/mapa", "/cerca", "/aporta", "/donacions", "/privacitat"])
      expect(llms).toContain(`https://atlesderefranys.cat${ruta}`);
  });

  it("cap fitxer SEO esmenta fonts prohibides", () => {
    const prohibits = /pccd|paremiologia catalana comparada/i;
    for (const text of [llegeix("public/llms.txt"), dadesEstructurades(), llegeix("src/domini/seo.ts")])
      expect(text).not.toMatch(prohibits);
  });
});
