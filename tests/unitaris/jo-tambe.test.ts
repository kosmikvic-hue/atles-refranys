import { afterEach, describe, expect, it, vi } from "vitest";
import { MISSATGES_JO_TAMBE } from "@/domini/participacio";
import type { EstatParticipacio } from "@/domini/participacio";
import { calCercar, esLlistaDePobles, etiquetaPoble, pobleTriat } from "@/domini/poblacions";
import { VERSIO_AVIS } from "@/domini/privacitat";
import type { RespostaJoTambe, ResultatBdJoTambe } from "@/servidor/participacio/bd";
import { diuTambe } from "@/servidor/participacio/jo-tambe";
import { VerificadorAntibotsDeProva } from "../suport/antibots-de-prova";
import { bdDeProva } from "../suport/bd-de-prova";

const OBERTA: EstatParticipacio = { oberta: true, entorn: "local" };
const VALIDES = { dita: "vq-dfa9caad92", poble: "889", llicencia: "si", token: "bo" };
const IP = new Headers({ "x-nf-client-connection-ip": "81.0.12.200" });

function preparat(resultat: ResultatBdJoTambe = "rebut", estat: EstatParticipacio = OBERTA) {
  const crides: RespostaJoTambe[] = [];
  const verificador = new VerificadorAntibotsDeProva(new Set(["bo"]));
  const bd = bdDeProva({
    diuTambe: (resposta) => {
      crides.push(resposta);
      return Promise.resolve(resultat);
    },
  });
  return { deps: { estat: () => estat, verificador: () => verificador, bd }, crides, verificador };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("«Jo també ho dic» (servidor)", () => {
  it("desa només el refrany, l'id de la població, la versió de l'avís i el hash de xarxa", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps, crides, verificador } = preparat();
    expect(await diuTambe(VALIDES, IP, deps)).toEqual({ estat: "rebut" });
    expect(crides).toHaveLength(1);
    expect(Object.keys(crides[0] ?? {}).sort()).toEqual(["dita", "poblacio", "versioAvis", "xarxa"]);
    expect(crides[0]).toMatchObject({ dita: "vq-dfa9caad92", poblacio: 889, versioAvis: VERSIO_AVIS });
    expect(crides[0]?.xarxa).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(crides)).not.toContain("81.0.12.200");
    expect(verificador.accionsRebudes).toEqual(["jo_tambe"]);
  });

  it("un poble que no és un id de la llista (text lliure, buit o negatiu) no passa ni per Turnstile", async () => {
    for (const poble of ["", "Vic", "-3", "0", "1e3", "889 ", "1234567890123"]) {
      const { deps, crides, verificador } = preparat();
      expect(await diuTambe({ ...VALIDES, poble }, IP, deps)).toEqual({
        estat: "error",
        camp: "poble",
        missatge: MISSATGES_JO_TAMBE.poble,
      });
      expect(crides).toHaveLength(0);
      expect(verificador.tokensRebuts).toHaveLength(0);
    }
  });

  it("no demana l'edat (decisió de Daniel, 7-12-2026): sense cessió o amb camps de més no desa res", async () => {
    const { deps, crides } = preparat();
    expect(Object.keys(MISSATGES_JO_TAMBE)).not.toContain("edat");
    expect(await diuTambe({ ...VALIDES, llicencia: null }, IP, deps)).toMatchObject({ camp: "llicencia" });
    for (const sobrant of [{ correu: "a@b.cat" }, { edat: "si" }, { edat: null }])
      expect(await diuTambe({ ...VALIDES, ...sobrant }, IP, deps)).toEqual({
        estat: "error",
        missatge: MISSATGES_JO_TAMBE.error,
      });
    expect(crides).toHaveLength(0);
  });

  it("tradueix cada resposta de la BD a un missatge", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const esperat: Record<ResultatBdJoTambe, object> = {
      rebut: { estat: "rebut" },
      limit: { estat: "error", missatge: MISSATGES_JO_TAMBE.limit },
      "no-trobada": { estat: "error", missatge: MISSATGES_JO_TAMBE.noTrobada },
      "poble-invalid": { estat: "error", camp: "poble", missatge: MISSATGES_JO_TAMBE.poble },
      invalid: { estat: "error", missatge: MISSATGES_JO_TAMBE.error },
    };
    for (const [resultat, missatge] of Object.entries(esperat)) {
      const { deps } = preparat(resultat as ResultatBdJoTambe);
      expect(await diuTambe(VALIDES, IP, deps)).toEqual(missatge);
    }
  });

  it("tancada: no verifica ni escriu res", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps, crides, verificador } = preparat("rebut", { oberta: false, motiu: "x" });
    expect(await diuTambe(VALIDES, IP, deps)).toEqual({
      estat: "error",
      missatge: MISSATGES_JO_TAMBE.tancat,
    });
    expect(crides).toHaveLength(0);
    expect(verificador.tokensRebuts).toHaveLength(0);
  });
});

describe("autocompletat de poblacions (navegador)", () => {
  const VIC = { id: 889, nom: "Vic", comarca: "Osona" };
  const AMETLLA = { id: 51, nom: "l'Ametlla de Mar", comarca: null };

  it("l'etiqueta porta la comarca si en té i el nom amb majúscula inicial", () => {
    expect(etiquetaPoble(VIC)).toBe("Vic (Osona)");
    expect(etiquetaPoble(AMETLLA)).toBe("L'Ametlla de Mar");
  });

  it("només es tria un poble si el text és idèntic a una opció; mai s'endevina", () => {
    expect(pobleTriat("Vic (Osona)", [VIC, AMETLLA])).toEqual(VIC);
    expect(pobleTriat("vic", [VIC])).toBeNull();
    expect(pobleTriat("Vic", [VIC])).toBeNull();
  });

  it("no cerca amb menys de 2 lletres, amb text desmesurat ni quan ja s'ha triat una opció", () => {
    expect(calCercar("v", [])).toBe(false);
    expect(calCercar("vi", [])).toBe(true);
    expect(calCercar("x".repeat(61), [])).toBe(false);
    expect(calCercar("Vic (Osona)", [VIC])).toBe(false);
  });

  it("accepta només la forma esperada de la resposta de /api/poblacions", () => {
    expect(esLlistaDePobles([VIC, AMETLLA])).toBe(true);
    expect(esLlistaDePobles([{ id: "889", nom: "Vic", comarca: null }])).toBe(false);
    expect(esLlistaDePobles({ id: 1 })).toBe(false);
  });
});
