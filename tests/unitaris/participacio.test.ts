import { describe, expect, it, vi } from "vitest";
import {
  MIDA_SIGNIFICAT,
  MISSATGES_ENVIAMENT,
  estatParticipacio,
  projecteDeLaUrl,
  validaTextLliure,
  xarxaDeLaIp,
} from "@/domini/participacio";
import type { EstatParticipacio } from "@/domini/participacio";
import { nomPresentat, resumDelLloc } from "@/domini/llocs";
import { tornadaDelPanell, urlPublicaDelPanell } from "@/domini/panell";
import { VERSIO_AVIS, marquesPendents } from "@/domini/privacitat";
import { filtraCamps, registra } from "@/servidor/registre";
import { proposaSignificat } from "@/servidor/participacio/significat";
import type { DependenciesParticipacio } from "@/servidor/participacio/enviament";
import { hashDeXarxa, ipDeLaPeticio } from "@/servidor/participacio/xarxa";
import { configuracioConnexio } from "@/domini/connexio";
import type { BdParticipacio, PropostaSignificat } from "@/servidor/participacio/bd";
import { demanaEnllacDelPanell } from "@/servidor/panell/entrada";
import type { DependenciesEntrada } from "@/servidor/panell/entrada";
import { VerificadorAntibotsDeProva } from "../suport/antibots-de-prova";
import { bdDeProva } from "../suport/bd-de-prova";

const PROD = "https://ekzvwdvgasyuhdtmtahn.supabase.co";
const PROVES = "https://eolahlzsdvwaoodiknch.supabase.co";

describe("interruptor de la participació (falla en tancat)", () => {
  const base = { activa: "si", entorn: "proves", supabaseUrl: PROVES, connexio: "altre" as const };
  it("s'obre només amb tot coherent", () => {
    expect(estatParticipacio(base)).toEqual({ oberta: true, entorn: "proves" });
    expect(
      estatParticipacio({ ...base, entorn: "produccio", supabaseUrl: PROD, connexio: "produccio" }),
    ).toEqual({
      oberta: true,
      entorn: "produccio",
    });
  });
  it.each([
    ["sense interruptor", { ...base, activa: undefined }],
    ["interruptor amb un altre valor", { ...base, activa: "true" }],
    ["entorn desconegut", { ...base, entorn: "prod" }],
    ["sense connexió", { ...base, connexio: "sense" as const }],
    ["proves que apunta a producció", { ...base, supabaseUrl: PROD }],
    ["proves amb la connexió de producció", { ...base, connexio: "produccio" as const }],
    ["producció que apunta a proves", { ...base, entorn: "produccio", connexio: "produccio" as const }],
  ])("es tanca: %s", (_nom, configuracio) => {
    expect(estatParticipacio(configuracio).oberta).toBe(false);
  });
  it("reconeix el projecte de producció a la URL", () => {
    expect(projecteDeLaUrl(PROD)).toBe("produccio");
    expect(projecteDeLaUrl(PROVES)).toBe("altre");
    expect(projecteDeLaUrl(undefined)).toBe("sense");
  });
});

describe("validació del text lliure", () => {
  const bo = "Vol dir que cal tenir paciència amb les coses.";
  it("accepta un significat normal i el normalitza (NFC, salts de línia)", () => {
    expect(validaTextLliure(`  ${bo}\r\nI prou.  `)).toEqual({ valid: true, text: `${bo}\nI prou.` });
    expect(validaTextLliure("Que l’e\u0301s així de clar.")).toEqual({
      valid: true,
      text: "Que l’és així de clar.",
    });
  });
  it.each([
    ["curt", "Massa curt"],
    ["llarg", "a".repeat(1201)],
    ["sense-lletres", "1234567890 ... !!! ???"],
    ["caracters", `${bo}\u202e`],
    ["caracters", `${bo}\u0000`],
    ["caracters", `${bo}\u200b`],
    ["caracters", `${bo}\u00ad`],
    ["caracters", `${bo}\u061c`],
    ["caracters", `${bo}\u2028 i més`],
    ["caracters", `${bo}\u2029 i més`],
    ["caracters", `${bo}\u2060`],
    ["caracters", `${bo}\u2064`],
    ["dades-personals", `${bo} Escriu-me a nom@exemple.cat`],
    ["dades-personals", `${bo} Segueix-me a @algu_`],
    ["dades-personals", `${bo} Mira https://exemple.cat`],
    ["dades-personals", `${bo} Mira www.exemple.org`],
    ["dades-personals", `${bo} Mira exemple.com`],
    ["dades-personals", `${bo} Truca al 612 345 678`],
    ["dades-personals", `${bo} El meu DNI és 12345678Z`],
    ["dades-personals", `${bo} NIE X1234567L`],
  ])("rebutja (%s)", (motiu, text) => {
    expect(validaTextLliure(text)).toEqual({ valid: false, motiu });
  });
  it("compta caràcters i no bytes per al màxim, però limita també els bytes", () => {
    expect(validaTextLliure("à".repeat(600)).valid).toBe(true);
    expect(validaTextLliure("à".repeat(1200)).valid).toBe(true);
    expect(validaTextLliure("à".repeat(1201))).toEqual({ valid: false, motiu: "llarg" });
    expect(validaTextLliure("😀".repeat(600))).toEqual({ valid: false, motiu: "sense-lletres" });
    expect(validaTextLliure("😀".repeat(1201) + "a")).toEqual({ valid: false, motiu: "llarg" });
  });
  it("talla abans de les expressions regulars si l'entrada és desmesurada", () => {
    expect(validaTextLliure("a".repeat(100_000))).toEqual({ valid: false, motiu: "llarg" });
  });
  it("accepta 1.200 caràcters i en rebutja 1.201, amb el missatge del límit nou", () => {
    expect(MIDA_SIGNIFICAT).toEqual({ minim: 15, maxim: 1200, bytesMaxims: 4800 });
    const just = "a".repeat(1199) + "b";
    expect(validaTextLliure(just)).toEqual({ valid: true, text: just });
    expect(validaTextLliure(just + "c")).toEqual({ valid: false, motiu: "llarg" });
    expect(MISSATGES_ENVIAMENT.text.llarg).toBe("El significat pot tenir com a màxim 1200 caràcters.");
  });
  it("conserva els salts de línia, els paràgrafs i les llistes amb guionets del significat", () => {
    const ambParagrafs =
      "Vol dir que cal tenir paciència.\r\n\r\nEs fa servir en dos casos:\r- quan algú té pressa;\n- quan algú s’equivoca.";
    expect(validaTextLliure(ambParagrafs)).toEqual({
      valid: true,
      text: "Vol dir que cal tenir paciència.\n\nEs fa servir en dos casos:\n- quan algú té pressa;\n- quan algú s’equivoca.",
    });
    const llarg = "Primer paràgraf del significat.\n\n- " + "paraula ".repeat(120).trim();
    expect(Array.from(llarg).length).toBeGreaterThan(600);
    expect(validaTextLliure(llarg)).toEqual({ valid: true, text: llarg });
  });
  it("té un missatge en català per a cada motiu", () => {
    for (const missatge of Object.values(MISSATGES_ENVIAMENT.text))
      expect(missatge.length).toBeGreaterThan(10);
  });
});

describe("xarxa i hash de xarxa", () => {
  it("IPv4 sencera i IPv6 reduïda al /64", () => {
    expect(xarxaDeLaIp("81.0.12.200")).toBe("v4:81.0.12.200");
    expect(xarxaDeLaIp("::ffff:81.0.12.200")).toBe("v4:81.0.12.200");
    expect(xarxaDeLaIp("2a02:9130:1:2:aaaa:bbbb:cccc:dddd")).toBe("v6:2a02:9130:0001:0002::/64");
    expect(xarxaDeLaIp("2a02:9130:1:2::5")).toBe(xarxaDeLaIp("2a02:9130:1:2:ffff::"));
  });
  it.each(["", "300.1.1.1", "1.2.3", "hola", "1::2::3", "1:2:3:4:5:6:7:8:9", "12345::1"])(
    "rebutja l'adreça no vàlida %j",
    (ip) => {
      expect(xarxaDeLaIp(ip)).toBeNull();
    },
  );
  it("la IP surt només de la capçalera de Netlify; a producció, sense capçalera, no hi ha IP", () => {
    const amb = new Headers({ "x-nf-client-connection-ip": "81.0.12.200", "x-forwarded-for": "1.1.1.1" });
    expect(ipDeLaPeticio(amb, "produccio")).toBe("81.0.12.200");
    expect(ipDeLaPeticio(new Headers({ "x-forwarded-for": "1.1.1.1" }), "produccio")).toBeNull();
    expect(ipDeLaPeticio(new Headers(), "local")).toBe("127.0.0.1");
  });
  it("el hash depèn de la sal i no conté la IP", () => {
    const a = hashDeXarxa("81.0.12.200", Buffer.alloc(32, 1));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(hashDeXarxa("81.0.12.200", Buffer.alloc(32, 2)));
    expect(hashDeXarxa("2a02:9130:1:2::5", Buffer.alloc(32, 1))).toBe(
      hashDeXarxa("2a02:9130:1:2::6", Buffer.alloc(32, 1)),
    );
    expect(hashDeXarxa(null, Buffer.alloc(32, 1))).toBeNull();
  });
});

describe("registre amb llista blanca", () => {
  it("només deixa passar els camps permesos i talla els valors llargs", () => {
    expect(
      filtraCamps({
        esdeveniment: "e",
        ip: "1.2.3.4",
        token: "t",
        xarxa: "h",
        motiu: "x".repeat(300),
        codi: 3,
      }),
    ).toEqual({ esdeveniment: "e", motiu: "x".repeat(200), codi: 3 });
  });
  it("escriu una línia JSON sense dades personals", () => {
    const espia = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    registra("avis", { esdeveniment: "prova", ip: "1.2.3.4" });
    expect(espia).toHaveBeenCalledWith(JSON.stringify({ nivell: "avis", esdeveniment: "prova" }));
    espia.mockRestore();
  });
});

describe("resum d'un lloc a la portada", () => {
  it("amaga «hi fan referència» quan no n'hi ha cap", () => {
    expect(resumDelLloc("12", null)).toBe("12 es diuen aquí");
    expect(resumDelLloc("1.204", "3")).toBe("1.204 es diuen aquí · 3 hi fan referència");
  });
});

describe("enviament d'un significat (servidor)", () => {
  const OBERTA: EstatParticipacio = { oberta: true, entorn: "local" };
  const valides = {
    dita: "vq-dfa9caad92",
    significat: "Vol dir que cal tenir paciència.",
    edat: "si",
    llicencia: "si",
    token: "bo",
  };

  function preparat(
    estat: EstatParticipacio = OBERTA,
    resultat: Awaited<ReturnType<BdParticipacio["proposaSignificat"]>> = "rebut",
  ) {
    const crides: PropostaSignificat[] = [];
    const bd = bdDeProva({
      proposaSignificat: (proposta) => {
        crides.push(proposta);
        return Promise.resolve(resultat);
      },
    });
    const verificador = new VerificadorAntibotsDeProva(new Set(["bo"]));
    const deps: DependenciesParticipacio = { estat: () => estat, verificador: () => verificador, bd };
    return { deps, crides, verificador };
  }
  const silenci = () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  };

  it("desa el text validat amb un hash de xarxa, mai la IP", async () => {
    silenci();
    const { deps, crides, verificador } = preparat();
    const capcaleres = new Headers({ "x-nf-client-connection-ip": "81.0.12.200" });
    expect(await proposaSignificat(valides, capcaleres, deps)).toEqual({ estat: "rebut" });
    expect(crides).toHaveLength(1);
    expect(crides[0]?.xarxa).toMatch(/^[0-9a-f]{64}$/);
    expect(crides[0]?.versioAvis).toBe(VERSIO_AVIS);
    expect(JSON.stringify(crides)).not.toContain("81.0.12.200");
    expect(verificador.accionsRebudes).toEqual(["significat"]);
  });

  it("tancada: no verifica ni escriu res", async () => {
    silenci();
    const { deps, crides, verificador } = preparat({ oberta: false, motiu: "x" });
    expect(await proposaSignificat(valides, new Headers(), deps)).toEqual({
      estat: "error",
      missatge: MISSATGES_ENVIAMENT.tancat,
    });
    expect(crides).toHaveLength(0);
    expect(verificador.tokensRebuts).toHaveLength(0);
  });

  it("sense declarar l'edat, no passa ni per Turnstile", async () => {
    const { deps, crides, verificador } = preparat();
    expect(await proposaSignificat({ ...valides, edat: null }, new Headers(), deps)).toEqual({
      estat: "error",
      camp: "edat",
      missatge: MISSATGES_ENVIAMENT.edat,
    });
    expect(crides).toHaveLength(0);
    expect(verificador.tokensRebuts).toHaveLength(0);
  });

  it("sense cedir la llicència CC BY-SA 4.0, el servidor no desa res ni passa per Turnstile", async () => {
    const { deps, crides, verificador } = preparat();
    expect(await proposaSignificat({ ...valides, llicencia: null }, new Headers(), deps)).toEqual({
      estat: "error",
      camp: "llicencia",
      missatge: MISSATGES_ENVIAMENT.llicencia,
    });
    for (const llicencia of ["no", "on", undefined])
      expect((await proposaSignificat({ ...valides, llicencia }, new Headers(), deps)).estat).toBe("error");
    expect(crides).toHaveLength(0);
    expect(verificador.tokensRebuts).toHaveLength(0);
  });

  it("rebutja camps de més, un id estrany o un text no vàlid abans de Turnstile", async () => {
    const { deps, verificador } = preparat();
    expect((await proposaSignificat({ ...valides, autor: "x" }, new Headers(), deps)).estat).toBe("error");
    expect((await proposaSignificat({ ...valides, dita: "../x" }, new Headers(), deps)).estat).toBe("error");
    expect(await proposaSignificat({ ...valides, significat: "curt" }, new Headers(), deps)).toMatchObject({
      camp: "text",
    });
    expect(verificador.tokensRebuts).toHaveLength(0);
  });

  it.each([
    ["camps", { autor: "x" }],
    ["edat", { edat: null }],
    ["llicencia", { llicencia: null }],
    ["validacio", { significat: "curt" }],
  ])(
    "cada rebuig abans de Turnstile deixa al registre el motiu «%s», sense dades personals",
    async (motiu, canvi) => {
      const avisos = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { deps } = preparat();
      await proposaSignificat({ ...valides, ...canvi }, new Headers(), deps);
      expect(avisos).toHaveBeenCalledWith(
        JSON.stringify({ nivell: "avis", esdeveniment: "rebuig", tipus: "explicacio", motiu }),
      );
      avisos.mockRestore();
    },
  );

  it("Turnstile fallit: missatge de robot i res a la base de dades", async () => {
    silenci();
    const { deps, crides } = preparat();
    expect(await proposaSignificat({ ...valides, token: "dolent" }, new Headers(), deps)).toEqual({
      estat: "error",
      missatge: MISSATGES_ENVIAMENT.robot,
    });
    expect(crides).toHaveLength(0);
  });

  it("a producció sense la capçalera d'IP no escriu res", async () => {
    silenci();
    const { deps, crides } = preparat({ oberta: true, entorn: "produccio" });
    expect((await proposaSignificat(valides, new Headers(), deps)).estat).toBe("error");
    expect(crides).toHaveLength(0);
  });

  it.each([
    ["limit", MISSATGES_ENVIAMENT.limit],
    ["no-trobada", MISSATGES_ENVIAMENT.noTrobada],
    ["ja-te-significat", MISSATGES_ENVIAMENT.jaTeSignificat],
  ] as const)("tradueix el resultat %s de la base de dades", async (resultat, missatge) => {
    silenci();
    const { deps } = preparat(OBERTA, resultat);
    expect(await proposaSignificat(valides, new Headers(), deps)).toEqual({ estat: "error", missatge });
  });

  it("si la base de dades falla, missatge genèric i registre sense detalls", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { deps } = preparat();
    deps.bd.proposaSignificat = () => Promise.reject(new Error("connexió perduda a postgres://secret"));
    expect(await proposaSignificat(valides, new Headers(), deps)).toEqual({
      estat: "error",
      missatge: MISSATGES_ENVIAMENT.error,
    });
    expect(JSON.stringify(errors.mock.calls)).not.toContain("postgres://");
  });
});

describe("connexió a Postgres de la participació (TLS fora de local)", () => {
  const CA = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";
  const REMOT = "postgres://atles_participacio.ref@aws-0-eu-central-1.pooler.supabase.com:6543/postgres";

  it("en local, només el Postgres de la mateixa màquina i sense TLS", () => {
    expect(configuracioConnexio("postgres://u@127.0.0.1:54322/postgres", "local", undefined).ssl).toBe(false);
    expect(() => configuracioConnexio(REMOT, "local", CA)).toThrow(/Postgres local/);
  });

  it.each(["proves", "produccio"] as const)("a %s exigeix la CA i verifica el certificat", (entorn) => {
    expect(() => configuracioConnexio(REMOT, entorn, undefined)).toThrow(/DATABASE_CA_PARTICIPACIO/);
    expect(() => configuracioConnexio(REMOT, entorn, "no és un certificat")).toThrow(
      /DATABASE_CA_PARTICIPACIO/,
    );
    expect(configuracioConnexio(REMOT, entorn, CA).ssl).toEqual({ rejectUnauthorized: true, ca: CA });
  });

  it("no es pot rebaixar amb paràmetres de la URL", () => {
    expect(() => configuracioConnexio(`${REMOT}?sslmode=disable`, "proves", CA)).toThrow(/sslmode=disable/);
    const { connectionString } = configuracioConnexio(
      `${REMOT}?sslmode=no-verify&sslrootcert=/tmp/x&ssl=0&application_name=atles`,
      "proves",
      CA,
    );
    expect(connectionString).not.toMatch(/ssl/);
    expect(connectionString).toContain("application_name=atles");
  });

  it("rebutja el que no és una URL de Postgres", () => {
    expect(() => configuracioConnexio("no és una url", "proves", CA)).toThrow(/URL/);
    expect(() => configuracioConnexio("https://exemple.cat", "proves", CA)).toThrow(/postgres:/);
  });
});

describe("tornada de l'enllaç del panell (emailRedirectTo)", () => {
  it("als entorns remots és una constant per entorn, no la capçalera Host", () => {
    expect(tornadaDelPanell("produccio", "atacant.example", undefined)).toBe(
      "https://atlesderefranys.cat/panell/entra/confirma",
    );
    expect(tornadaDelPanell("proves", "atles-proves.netlify.app", undefined)).toBeNull();
    expect(tornadaDelPanell("proves", "atacant.example", "https://atles-proves.example.org")).toBe(
      "https://atles-proves.example.org/panell/entra/confirma",
    );
  });
  it("en local, només un host de bucle local amb port, i la variable no hi compta", () => {
    expect(tornadaDelPanell("local", "127.0.0.1:3107", undefined)).toBe(
      "http://127.0.0.1:3107/panell/entra/confirma",
    );
    expect(tornadaDelPanell("local", "127.0.0.1:3107", "https://atacant.example")).toBe(
      "http://127.0.0.1:3107/panell/entra/confirma",
    );
    expect(tornadaDelPanell("local", "atacant.example:3107", undefined)).toBeNull();
    expect(tornadaDelPanell("local", null, undefined)).toBeNull();
  });

  describe("PANELL_URL_PUBLICA validada (N4)", () => {
    it("proves: s'hi pot configurar un domini https que no sigui de producció", () => {
      expect(urlPublicaDelPanell("proves", "https://atles-proves.netlify.app")).toBe(
        "https://atles-proves.netlify.app",
      );
      expect(urlPublicaDelPanell("proves", "https://proves.exemple.cat/")).toBe("https://proves.exemple.cat");
      expect(urlPublicaDelPanell("proves", undefined)).toBeNull();
      expect(urlPublicaDelPanell("proves", "")).toBeNull();
    });
    it("proves: mai un domini de producció", () => {
      for (const host of ["atlesderefranys.cat", "www.atlesderefranys.cat", "atles-refranys.netlify.app"])
        expect(urlPublicaDelPanell("proves", `https://${host}`), host).toBeNull();
    });
    it("producció: per defecte el domini propi, i només es pot canviar a un altre domini propi", () => {
      expect(urlPublicaDelPanell("produccio", undefined)).toBe("https://atlesderefranys.cat");
      expect(urlPublicaDelPanell("produccio", "https://www.atlesderefranys.cat")).toBe(
        "https://www.atlesderefranys.cat",
      );
      expect(urlPublicaDelPanell("produccio", "https://atles-proves.netlify.app")).toBeNull();
      expect(urlPublicaDelPanell("produccio", "https://atacant.example")).toBeNull();
    });
    it.each([
      "http://proves.exemple.cat",
      "https://proves.exemple.cat/panell",
      "https://proves.exemple.cat/?a=1",
      "https://proves.exemple.cat/#x",
      "https://proves.exemple.cat:8443",
      "https://usuari:clau@proves.exemple.cat",
      "https://127.0.0.1",
      "https://localhost",
      "https://10.0.0.1",
      "javascript:alert(1)",
      "no és una url",
    ])("falla en tancat amb %s", (valor) => {
      expect(urlPublicaDelPanell("proves", valor)).toBeNull();
      expect(urlPublicaDelPanell("produccio", valor)).toBeNull();
    });
  });
});

describe("noms dels llocs a les etiquetes", () => {
  it("posa majúscula inicial només en presentar-los, sense tocar la resta", () => {
    expect(nomPresentat("català central")).toBe("Català central");
    expect(nomPresentat("Girona")).toBe("Girona");
    expect(nomPresentat("ègara")).toBe("Ègara");
    expect(nomPresentat("")).toBe("");
  });
});

describe("dades legals pendents", () => {
  it("troba cada marca [PENDENT: …] una sola vegada", () => {
    expect(marquesPendents("NIF: [PENDENT: NIF] i [PENDENT: NIF] i [PENDENT: correu]")).toEqual([
      "[PENDENT: NIF]",
      "[PENDENT: correu]",
    ]);
    expect(marquesPendents("Associació KOSMIK")).toEqual([]);
  });
});

describe("demanar l'enllaç del panell (Turnstile i quota)", () => {
  const OBERTA: EstatParticipacio = { oberta: true, entorn: "local" };
  const HOST = new Headers({ host: "127.0.0.1:3107", "x-nf-client-connection-ip": "81.0.12.200" });
  const DADES = { correu: "moderacio@atles.test", token: "bo" };

  function preparat(quota = true, estat: EstatParticipacio = OBERTA) {
    const enviats: { correu: string; tornada: string }[] = [];
    const xarxes: string[] = [];
    const verificador = new VerificadorAntibotsDeProva(new Set(["bo"]));
    const deps: DependenciesEntrada = {
      estat: () => estat,
      verificador: () => verificador,
      bd: {
        salDeXarxa: () => Promise.resolve(Buffer.alloc(32, 7)),
        consumeixEnllacPanell: (xarxa) => {
          xarxes.push(xarxa);
          return Promise.resolve(quota);
        },
      },
      tornada: (entorn, host) => tornadaDelPanell(entorn, host, undefined),
      enviaEnllac: (correu, tornada) => {
        enviats.push({ correu, tornada });
        return Promise.resolve("verificador-pkce");
      },
    };
    return { deps, enviats, xarxes, verificador };
  }

  it("amb Turnstile i quota, envia l'enllaç a la tornada constant", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps, enviats, xarxes, verificador } = preparat();
    expect(await demanaEnllacDelPanell(DADES, HOST, deps)).toEqual({
      resultat: "enviat",
      verificador: "verificador-pkce",
    });
    expect(enviats).toEqual([
      { correu: DADES.correu, tornada: "http://127.0.0.1:3107/panell/entra/confirma" },
    ]);
    expect(xarxes[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(verificador.accionsRebudes).toEqual(["panell"]);
  });

  it("Turnstile fallit: no compta ni envia", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps, enviats, xarxes } = preparat();
    expect((await demanaEnllacDelPanell({ ...DADES, token: "dolent" }, HOST, deps)).resultat).toBe("robot");
    expect(enviats).toHaveLength(0);
    expect(xarxes).toHaveLength(0);
  });

  it("quota exhaurida: no envia", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps, enviats } = preparat(false);
    expect((await demanaEnllacDelPanell(DADES, HOST, deps)).resultat).toBe("limit");
    expect(enviats).toHaveLength(0);
  });

  it("un correu no vàlid respon igual que un d'enviat i no gasta res", async () => {
    const { deps, enviats, verificador } = preparat();
    expect(await demanaEnllacDelPanell({ ...DADES, correu: "no" }, HOST, deps)).toEqual({
      resultat: "enviat",
      verificador: null,
    });
    expect(enviats).toHaveLength(0);
    expect(verificador.tokensRebuts).toHaveLength(0);
  });

  it("sense URL pública (proves) o amb un Host estrany en local, no envia res", async () => {
    const proves = preparat(true, { oberta: true, entorn: "proves" });
    expect((await demanaEnllacDelPanell(DADES, HOST, proves.deps)).resultat).toBe("tancat");
    const estrany = preparat();
    expect(
      (await demanaEnllacDelPanell(DADES, new Headers({ host: "atacant.example" }), estrany.deps)).resultat,
    ).toBe("tancat");
    expect([...proves.enviats, ...estrany.enviats]).toHaveLength(0);
  });
});
