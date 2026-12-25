import { describe, expect, it } from "vitest";
import { CAPCALERES_SEGURETAT } from "@/seguretat/capcaleres";
import {
  errorsCapcaleres,
  errorsMarquesPendents,
  errorsEnllacPaypal,
  errorsHostDominiPropi,
  errorsPublicacio,
  errorsUrlPublicacio,
  esHostDominiPropi,
  errorsHstsNetlifyApp,
  esHostNetlifyApp,
  secretsAlContingut,
  esScriptHudNetlify,
  fitxersFontPublicats,
  errorsRegistreSupabase,
  type FetchSupabase,
} from "../../scripts/desplegament/publicacio";
import type { Obtenidor } from "../../scripts/desplegament/publicacio";

const csp = (nonce: string) =>
  `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'; frame-ancestors 'none'; upgrade-insecure-requests`;

function capcaleres(extra: Record<string, string> = {}): Headers {
  return new Headers({ ...CAPCALERES_SEGURETAT, ...extra });
}

interface OpcionsLloc {
  fontVisible?: string;
  cosFont?: string;
  nonceFix?: boolean;
  hstsDoble?: boolean;
  hsts?: string;
  scriptsExtra?: string;
  nonceHtmlAltre?: string;
  senseScripts?: boolean;
  /** Text de /privacitat (per provar les dades legals pendents). */
  privacitat?: string;
  /** Enllaç de /donacions; `null` = només el marcador. Per defecte, un enllaç vàlid de PayPal. */
  paypal?: string | null;
}

const PAYPAL_DE_PROVA = "https://www.paypal.com/donate/?hosted_button_id=PROVA";
const enllacPaypalHtml = (paypal: string | null | undefined): string =>
  paypal === null
    ? '<p data-paypal-pendent="">Marcador</p>'
    : `<a href="${paypal ?? PAYPAL_DE_PROVA}" data-enllac-paypal="">Dona amb PayPal</a>`;

function lloc(opcions: OpcionsLloc = {}): Obtenidor {
  let peticio = 0;
  return (ruta) => {
    if (ruta === opcions.fontVisible)
      return Promise.resolve(new Response(opcions.cosFont ?? '{"name":"atles-refranys"}', { status: 200 }));
    if (ruta === "/" || ruta === "/privacitat" || ruta === "/donacions") {
      peticio += 1;
      const nonce = opcions.nonceFix === true ? "fix" : `n${String(peticio)}`;
      const h = capcaleres({ "content-security-policy": csp(nonce) });
      if (opcions.hsts !== undefined) h.set("strict-transport-security", opcions.hsts);
      if (opcions.hstsDoble === true)
        h.append("strict-transport-security", "max-age=31536000; includeSubDomains; preload");
      const scripts =
        opcions.senseScripts === true
          ? ""
          : `<script src="/_next/static/chunks/a.js" nonce="${opcions.nonceHtmlAltre ?? nonce}"></script>${opcions.scriptsExtra ?? ""}`;
      return Promise.resolve(
        new Response(
          `<html><link href="/_next/static/css/a.css">${scripts}${ruta === "/donacions" ? enllacPaypalHtml(opcions.paypal) : ""}${ruta === "/privacitat" ? (opcions.privacitat ?? "") : ""}</html>`,
          { headers: h },
        ),
      );
    }
    if (ruta.startsWith("/_next/static/") || ruta.startsWith("/marca/") || ruta === "/favicon-32.png")
      return Promise.resolve(new Response("x", { headers: capcaleres() }));
    return Promise.resolve(new Response("no", { status: 404 }));
  };
}

describe("dades legals pendents (lliurament de l'Advocat, 14-12-2026)", () => {
  const ambPendent = "<li>NIF: [PENDENT: NIF de l&#x27;Associació KOSMIK]</li>";

  it("la publicació falla si /privacitat encara té una marca [PENDENT: …]", async () => {
    const errors = (await errorsPublicacio(lloc({ privacitat: ambPendent }))).join("\n");
    expect(errors).toMatch(/\/privacitat: queda la dada pendent «\[PENDENT: NIF/);
    expect(errors).toMatch(/src\/domini\/privacitat\.ts/);
    expect(errors, "L'HTML i la càrrega de React no han de repetir la mateixa marca.").not.toMatch(/&#x27;/);
  });

  it("sense marques no hi ha cap error, i l'opció local les deixa passar", async () => {
    expect(await errorsPublicacio(lloc({ privacitat: "<li>NIF: G00000000</li>" }))).toEqual([]);
    expect(await errorsPublicacio(lloc({ privacitat: ambPendent }), { ambPendentsLegals: true })).toEqual([]);
  });

  it("també es detecten als fitxers d'una carpeta publicada", () => {
    expect(errorsMarquesPendents('{"t":"[PENDENT: correu]"}', "out/privacitat.rsc")).toHaveLength(1);
    expect(errorsMarquesPendents("sense marques", "out/index.html")).toEqual([]);
  });
});

describe("comprovació de la publicació", () => {
  it("un lloc correcte no té cap error", async () => {
    expect(await errorsPublicacio(lloc())).toEqual([]);
  });

  it("detecta un fitxer font servit", async () => {
    const errors = await errorsPublicacio(lloc({ fontVisible: "/package.json" }));
    expect(errors.join("\n")).toMatch(/\/package\.json respon 200.*git archive/);
  });

  it("detecta un .env servit", async () => {
    expect((await errorsPublicacio(lloc({ fontVisible: "/.env.local" }))).join("\n")).toMatch(/\.env\.local/);
  });

  it("detecta una capçalera duplicada per una altra capa", async () => {
    expect((await errorsPublicacio(lloc({ hstsDoble: true }))).join("\n")).toMatch(
      /Strict-Transport-Security val/,
    );
  });

  it("detecta un nonce que no canvia", async () => {
    expect((await errorsPublicacio(lloc({ nonceFix: true }))).join("\n")).toMatch(/mateix nonce/);
  });

  it("detecta que el nonce dels <script> no és el de la capçalera CSP i explica com corregir-ho", async () => {
    const errors = (await errorsPublicacio(lloc({ nonceHtmlAltre: "un-altre" }))).join("\n");
    expect(errors).toMatch(/^\/: 1 de 1 <script> no porten el nonce/m);
    expect(errors).toMatch(/^\/privacitat: 1 de 1 <script>/m);
    expect(errors).toMatch(/una sola vegada per petició/);
  });

  it("detecta una pàgina sense cap <script> on comprovar el nonce", async () => {
    expect((await errorsPublicacio(lloc({ senseScripts: true }))).join("\n")).toMatch(
      /no hi ha cap <script>/,
    );
  });

  it("--emulador-netlify-serve desactiva només la coincidència del nonce", async () => {
    const opcions = { emuladorNetlifyServe: true };
    expect(await errorsPublicacio(lloc({ nonceHtmlAltre: "un-altre" }), opcions)).toEqual([]);
    expect((await errorsPublicacio(lloc({ nonceFix: true }), opcions)).join("\n")).toMatch(/mateix nonce/);
    expect((await errorsPublicacio(lloc({ hstsDoble: true }), opcions)).join("\n")).toMatch(
      /Strict-Transport-Security val/,
    );
    expect((await errorsPublicacio(lloc({ fontVisible: "/.env.local" }), opcions)).join("\n")).toMatch(
      /\.env\.local/,
    );
  });

  it("amb l'emulador accepta el /package.json de .next, però mai el del projecte", async () => {
    const opcions = { emuladorNetlifyServe: true };
    const marcador = { fontVisible: "/package.json", cosFont: '{"type": "commonjs"}' };
    expect(await errorsPublicacio(lloc(marcador), opcions)).toEqual([]);
    expect((await errorsPublicacio(lloc(marcador))).join("\n")).toMatch(/\/package\.json respon 200/);
    expect((await errorsPublicacio(lloc({ fontVisible: "/package.json" }), opcions)).join("\n")).toMatch(
      /\/package\.json respon 200/,
    );
  });

  it("detecta capçaleres absents i una CSP sense nonce ni frame-ancestors", () => {
    const errors = errorsCapcaleres(
      new Headers({ "content-security-policy": "default-src 'self'" }),
      "prova",
      true,
    );
    expect(errors.join("\n")).toMatch(/falta X-Content-Type-Options/);
    expect(errors.join("\n")).toMatch(/exactament un nonce/);
    expect(errors.join("\n")).toMatch(/frame-ancestors/);
  });

  it("detecta fitxers font i d'entorn en una carpeta publicada", () => {
    expect(
      fitxersFontPublicats([
        "chunks/a.js",
        "css/b.css",
        "src/proxy.ts",
        ".env.local",
        "x/.env",
        "package.json",
        "README.md",
        "m.sql",
        "tipus.d.ts",
      ]),
    ).toEqual(["src/proxy.ts", ".env.local", "x/.env", "package.json", "README.md", "m.sql"]);
  });

  describe("HSTS segons l'host", () => {
    const netlify = { hostNetlifyApp: true };
    const delNetlify = "max-age=31536000; includeSubDomains; preload";

    it("reconeix només els hosts *.netlify.app", () => {
      expect(esHostNetlifyApp("atles-refranys.netlify.app")).toBe(true);
      expect(esHostNetlifyApp("atles.cat")).toBe(false);
      expect(esHostNetlifyApp("127.0.0.1")).toBe(false);
      expect(esHostNetlifyApp("netlify.app.atles.cat")).toBe(false);
    });

    it("a *.netlify.app accepta l'HSTS de Netlify", async () => {
      expect(await errorsPublicacio(lloc({ hsts: delNetlify }), netlify)).toEqual([]);
      expect(await errorsPublicacio(lloc({ hsts: "max-age=63072000; includeSubDomains" }), netlify)).toEqual(
        [],
      );
    });

    it("a *.netlify.app rebutja un HSTS dèbil, sense includeSubDomains o duplicat, i explica com corregir-ho", () => {
      const errors = (valor: string | null) =>
        errorsHstsNetlifyApp(
          new Headers(valor === null ? {} : { "strict-transport-security": valor }),
          "prova",
        ).join("\n");
      expect(errors("max-age=300; includeSubDomains")).toMatch(/max-age ha de ser almenys 31536000/);
      expect(errors("max-age=31536000")).toMatch(/li falta includeSubDomains/);
      expect(errors("max-age=31536000; includeSubDomains, max-age=63072000; includeSubDomains")).toMatch(
        /surt duplicat.*Si no és així, revisa/,
      );
      expect(errors(null)).toMatch(/falta strict-transport-security/);
    });

    it("amb domini propi o en local exigeix el valor exacte de src/seguretat/capcaleres.ts", async () => {
      const errors = (await errorsPublicacio(lloc({ hsts: delNetlify }))).join("\n");
      expect(errors).toMatch(/Strict-Transport-Security val «max-age=31536000; includeSubDomains; preload»/);
      expect(errors).toMatch(/hauria de valer «max-age=63072000; includeSubDomains»/);
    });

    it("a *.netlify.app la resta de capçaleres continuen exigint-se exactes", async () => {
      const errors = (await errorsPublicacio(lloc({ hsts: delNetlify, hstsDoble: true }), netlify)).join(
        "\n",
      );
      expect(errors).toMatch(/surt duplicat/);
    });
  });

  describe("insígnia de Netlify (excepció PROVISIONAL)", () => {
    const HUD =
      '<script async src="/.netlify/scripts/hud?variant=public" data-nf-variant="public" data-account-tier="free"></script>';
    const netlify = { hostNetlifyApp: true };
    const delNetlify = "max-age=31536000; includeSubDomains; preload";

    it("reconeix només el camí exacte /.netlify/scripts/hud", () => {
      expect(esScriptHudNetlify(HUD)).toBe(true);
      expect(esScriptHudNetlify('<script src="/.netlify/scripts/hud">')).toBe(true);
      expect(esScriptHudNetlify('<script src="/.netlify/scripts/hud2?variant=public">')).toBe(false);
      expect(esScriptHudNetlify('<script src="/.netlify/scripts/hud/x.js">')).toBe(false);
      expect(esScriptHudNetlify('<script src="https://evil.example/.netlify/scripts/hud">')).toBe(false);
      expect(esScriptHudNetlify('<script src="/a/.netlify/scripts/hud">')).toBe(false);
    });

    it("a *.netlify.app accepta un sol script de l'insígnia sense nonce", async () => {
      expect(await errorsPublicacio(lloc({ hsts: delNetlify, scriptsExtra: HUD }), netlify)).toEqual([]);
    });

    it("rebutja un segon script de l'insígnia", async () => {
      expect(
        (await errorsPublicacio(lloc({ hsts: delNetlify, scriptsExtra: HUD + HUD }), netlify)).join("\n"),
      ).toMatch(/com a màxim un.*PROVISIONAL/);
    });

    it("rebutja l'insígnia fora de *.netlify.app", async () => {
      expect((await errorsPublicacio(lloc({ scriptsExtra: HUD }))).join("\n")).toMatch(
        /fora d'un host \*\.netlify\.app/,
      );
    });

    it("a *.netlify.app rebutja qualsevol altre script sense nonce", async () => {
      const altre = '<script src="/.netlify/scripts/hud2?variant=public"></script>';
      expect(
        (await errorsPublicacio(lloc({ hsts: delNetlify, scriptsExtra: HUD + altre }), netlify)).join("\n"),
      ).toMatch(/1 de 3 <script> no porten el nonce/);
    });
  });
});

describe("registre de Supabase Auth tancat", () => {
  const URL_PROJECTE = "https://ekzvwdvgasyuhdtmtahn.supabase.co";
  const respon =
    (estat: number, cos: unknown): FetchSupabase =>
    (url, init) => {
      expect(url).toBe(`${URL_PROJECTE}/auth/v1/settings`);
      expect(init).toEqual({ method: "GET", headers: { apikey: "clau-publicable-de-prova" } });
      return Promise.resolve(new Response(JSON.stringify(cos), { status: estat }));
    };

  it("disable_signup = true passa", async () => {
    expect(
      await errorsRegistreSupabase(
        URL_PROJECTE,
        "clau-publicable-de-prova",
        respon(200, { disable_signup: true }),
      ),
    ).toEqual([]);
  });

  it("disable_signup = false falla i explica com tancar el registre", async () => {
    const errors = (
      await errorsRegistreSupabase(
        URL_PROJECTE,
        "clau-publicable-de-prova",
        respon(200, { disable_signup: false }),
      )
    ).join("\n");
    expect(errors).toMatch(/disable_signup = false/);
    expect(errors).toMatch(/«Allow new users to sign up»/);
  });

  it("un camp absent falla", async () => {
    expect(
      (await errorsRegistreSupabase(URL_PROJECTE, "clau-publicable-de-prova", respon(200, {}))).join("\n"),
    ).toMatch(/disable_signup = absent/);
  });

  it("un error HTTP falla", async () => {
    expect(
      (
        await errorsRegistreSupabase(URL_PROJECTE, "clau-publicable-de-prova", respon(401, { message: "x" }))
      ).join("\n"),
    ).toMatch(/respon 401.*Allow new users to sign up/);
  });

  it("un error de xarxa falla", async () => {
    const falla: FetchSupabase = () => Promise.reject(new Error("xarxa"));
    expect(
      (await errorsRegistreSupabase(URL_PROJECTE, "clau-publicable-de-prova", falla)).join("\n"),
    ).toMatch(/error de xarxa/);
  });

  it("sense variables d'entorn falla", async () => {
    const mai: FetchSupabase = () => Promise.reject(new Error("no s'ha de cridar"));
    expect((await errorsRegistreSupabase(undefined, "clau", mai)).join("\n")).toMatch(/Falten SUPABASE_URL/);
    expect((await errorsRegistreSupabase(URL_PROJECTE, "", mai)).join("\n")).toMatch(/Falten SUPABASE_URL/);
  });

  it("no comprova un altre projecte de Supabase", async () => {
    const mai: FetchSupabase = () => Promise.reject(new Error("no s'ha de cridar"));
    expect(
      (await errorsRegistreSupabase("http://127.0.0.1:54321", "clau-publicable-de-prova", mai)).join("\n"),
    ).toMatch(/no al projecte ekzvwdvgasyuhdtmtahn/);
  });

  it("falla si l'enllaç de PayPal és buit (només el marcador) i explica com corregir-ho", async () => {
    const errors = (await errorsPublicacio(lloc({ paypal: null }))).join("\n");
    expect(errors).toMatch(/^\/donacions: no hi ha un enllaç de PayPal vàlid \(només hi ha el marcador\)/m);
    expect(errors).toMatch(/NEXT_PUBLIC_ENLLAC_PAYPAL/);
  });

  it("falla si l'enllaç de PayPal no és https de PayPal o és un marcador de text", async () => {
    for (const paypal of [
      "",
      "#",
      "https://exemple.org/donar",
      "http://www.paypal.com/x",
      "https://paypal.com.exemple.org/x",
    ]) {
      expect((await errorsPublicacio(lloc({ paypal }))).join("\n"), paypal).toMatch(/enllaç de PayPal vàlid/);
    }
  });

  it("accepta paypal.com i paypal.me", () => {
    for (const href of ["https://www.paypal.com/donate/?a=1&amp;b=2", "https://paypal.me/atles"])
      expect(
        errorsEnllacPaypal(`<a class="x" href="${href}" data-enllac-paypal="">x</a>`, "/donacions"),
      ).toEqual([]);
  });
});

describe("domini propi atlesderefranys.cat", () => {
  const hstsNetlify = "max-age=31536000; includeSubDomains; preload";

  it("reconeix només l'arrel i el www", () => {
    expect(esHostDominiPropi("atlesderefranys.cat")).toBe(true);
    expect(esHostDominiPropi("www.atlesderefranys.cat")).toBe(true);
    expect(esHostDominiPropi("atlesderefranys.cat.exemple.org")).toBe(false);
    expect(esHostDominiPropi("atles-refranys.netlify.app")).toBe(false);
  });

  it("exigeix el valor exacte de l'HSTS (el de Netlify no val)", async () => {
    const errors = (await errorsPublicacio(lloc({ hsts: hstsNetlify }), { hostNetlifyApp: false })).join(
      "\n",
    );
    expect(errors).toMatch(/Strict-Transport-Security val «max-age=31536000; includeSubDomains; preload»/);
    expect(await errorsPublicacio(lloc({ hsts: hstsNetlify }), { hostNetlifyApp: true })).toEqual([]);
  });

  it("exigeix https i només accepta redireccions entre els hosts propis", () => {
    const redirigeix = (location: string) => new Response(null, { status: 301, headers: { location } });
    expect(
      errorsHostDominiPropi(new URL("http://atlesderefranys.cat/"), new Response("x")).errors.join(),
    ).toMatch(/per https/);
    expect(errorsHostDominiPropi(new URL("https://atlesderefranys.cat/"), new Response("x"))).toEqual({
      errors: [],
      seguiment: null,
    });
    expect(
      errorsHostDominiPropi(
        new URL("https://www.atlesderefranys.cat/"),
        redirigeix("https://atlesderefranys.cat/"),
      ),
    ).toMatchObject({ errors: [] });
    expect(
      errorsHostDominiPropi(
        new URL("https://www.atlesderefranys.cat/"),
        redirigeix("https://atlesderefranys.cat/"),
      ).seguiment?.href,
    ).toBe("https://atlesderefranys.cat/");
    expect(
      errorsHostDominiPropi(
        new URL("https://www.atlesderefranys.cat/"),
        redirigeix("https://exemple.org/"),
      ).errors.join(),
    ).toMatch(/no és https ni un dels hosts propis/);
    expect(
      errorsHostDominiPropi(
        new URL("https://www.atlesderefranys.cat/"),
        redirigeix("http://atlesderefranys.cat/"),
      ).errors,
    ).toHaveLength(1);
  });

  const HSTS_EXACTE = "max-age=63072000; includeSubDomains";

  function xarxa(destiBo: boolean, bucle = false) {
    const bo = lloc({ hsts: HSTS_EXACTE });
    const dolent = lloc({ hsts: "max-age=31536000; includeSubDomains; preload" });
    return (url: URL): Promise<Response> => {
      if (url.hostname === "www.atlesderefranys.cat" || bucle)
        return Promise.resolve(
          new Response(null, {
            status: 301,
            headers: {
              location: bucle ? "https://www.atlesderefranys.cat/" : "https://atlesderefranys.cat/",
            },
          }),
        );
      return (destiBo ? bo : dolent)(url.pathname + url.search);
    };
  }

  it("segueix la redirecció de www a l'arrel i comprova la destinació: falla si no té l'HSTS exacte", async () => {
    const errors = (
      await errorsUrlPublicacio(new URL("https://www.atlesderefranys.cat/"), xarxa(false))
    ).join("\n");
    expect(errors).toMatch(/Strict-Transport-Security val «max-age=31536000; includeSubDomains; preload»/);
  });

  it("passa quan la destinació de la redirecció compleix els criteris", async () => {
    expect(await errorsUrlPublicacio(new URL("https://www.atlesderefranys.cat/"), xarxa(true))).toEqual([]);
  });

  it("detecta un bucle de redireccions entre els hosts propis", async () => {
    expect(
      (await errorsUrlPublicacio(new URL("https://www.atlesderefranys.cat/"), xarxa(true, true))).join("\n"),
    ).toMatch(/bucle de redireccions/);
  });
});

describe("secrets dins la carpeta publicada", () => {
  it("troba el valor d'una variable secreta i les connexions postgres amb contrasenya", () => {
    const secrets = { TURNSTILE_SECRET_KEY: "0x4AAAAsecretllarg", DATABASE_URL: undefined };
    expect(secretsAlContingut('var a="0x4AAAAsecretllarg"', secrets)).toEqual(["TURNSTILE_SECRET_KEY"]);
    expect(secretsAlContingut(["postgres://atles", "clau@db.exemple:5432/x"].join(":"), {})).toEqual([
      "connexió postgres:// amb contrasenya",
    ]);
  });
  it("no s'equivoca amb text normal ni amb valors buits o curts", () => {
    expect(
      secretsAlContingut("postgres://localhost/atles i un text qualsevol", { A: "", B: "curt" }),
    ).toEqual([]);
  });
});
