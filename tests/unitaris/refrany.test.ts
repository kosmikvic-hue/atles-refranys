import { afterEach, describe, expect, it, vi } from "vitest";
import { MISSATGES_REFRANY, textCercatPerAportar } from "@/domini/participacio";
import type { EstatParticipacio } from "@/domini/participacio";
import { VERSIO_AVIS } from "@/domini/privacitat";
import type { PropostaRefrany, ResultatBdRefrany } from "@/servidor/participacio/bd";
import { proposaRefrany } from "@/servidor/participacio/refrany";
import { VerificadorAntibotsDeProva } from "../suport/antibots-de-prova";
import { bdDeProva } from "../suport/bd-de-prova";

const OBERTA: EstatParticipacio = { oberta: true, entorn: "local" };
const VALIDES = {
  refrany: "Al juny, la falç al puny.",
  poble: "889",
  edat: "si",
  llicencia: "si",
  token: "bo",
};
const IP = new Headers({ "x-nf-client-connection-ip": "81.0.12.200" });

function preparat(resultat: ResultatBdRefrany = "rebut", estat: EstatParticipacio = OBERTA) {
  const crides: PropostaRefrany[] = [];
  const verificador = new VerificadorAntibotsDeProva(new Set(["bo"]));
  const bd = bdDeProva({
    proposaRefrany: (proposta) => {
      crides.push(proposta);
      return Promise.resolve(resultat);
    },
  });
  return { deps: { estat: () => estat, verificador: () => verificador, bd }, crides, verificador };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("«Aporta un refrany nou» (servidor)", () => {
  it("desa el text, l'id del poble, la versió i el hash de xarxa, amb l'acció de Turnstile pròpia", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps, crides, verificador } = preparat();
    expect(await proposaRefrany(VALIDES, IP, deps)).toEqual({ estat: "rebut" });
    expect(Object.keys(crides[0] ?? {}).sort()).toEqual(["poblacio", "text", "versioAvis", "xarxa"]);
    expect(crides[0]).toMatchObject({
      text: "Al juny, la falç al puny.",
      poblacio: 889,
      versioAvis: VERSIO_AVIS,
    });
    expect(JSON.stringify(crides)).not.toContain("81.0.12.200");
    expect(verificador.accionsRebudes).toEqual(["refrany_nou"]);
  });

  it("no accepta camps de més (cap dita de base ni dades de contacte)", async () => {
    const { deps, crides } = preparat();
    for (const extra of [{ dita: "vq-dfa9caad92" }, { correu: "a@b.cat" }])
      expect(await proposaRefrany({ ...VALIDES, ...extra }, IP, deps)).toEqual({
        estat: "error",
        missatge: MISSATGES_REFRANY.error,
      });
    expect(crides).toHaveLength(0);
  });

  it("tradueix cada resposta de la BD a un missatge", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const esperat: Record<ResultatBdRefrany, object> = {
      rebut: { estat: "rebut" },
      limit: { estat: "error", missatge: MISSATGES_REFRANY.limit },
      "ja-existeix": { estat: "error", camp: "text", missatge: MISSATGES_REFRANY.jaExisteix },
      "poble-invalid": { estat: "error", camp: "poble", missatge: MISSATGES_REFRANY.poble },
      invalid: { estat: "error", missatge: MISSATGES_REFRANY.error },
    };
    for (const [resultat, missatge] of Object.entries(esperat)) {
      const { deps } = preparat(resultat as ResultatBdRefrany);
      expect(await proposaRefrany(VALIDES, IP, deps)).toEqual(missatge);
    }
  });

  it("tancada o sense l'edat: no verifica ni escriu res", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const tancada = preparat("rebut", { oberta: false, motiu: "x" });
    expect(await proposaRefrany(VALIDES, IP, tancada.deps)).toEqual({
      estat: "error",
      missatge: MISSATGES_REFRANY.tancat,
    });
    const senseEdat = preparat();
    expect(await proposaRefrany({ ...VALIDES, edat: null }, IP, senseEdat.deps)).toMatchObject({
      camp: "edat",
    });
    expect([...tancada.crides, ...senseEdat.crides]).toHaveLength(0);
    expect([...tancada.verificador.tokensRebuts, ...senseEdat.verificador.tokensRebuts]).toHaveLength(0);
  });
});

describe("text cercat que arriba a /aporta", () => {
  it("el text vàlid es neteja i es manté tal qual (el navegador l'escapa)", () => {
    expect(textCercatPerAportar("  Qui   dia passa <b>any</b> & més ")).toBe(
      "Qui dia passa <b>any</b> & més",
    );
    expect(textCercatPerAportar(["primer", "segon"])).toBe("primer");
  });

  it("un text absent, massa curt, massa llarg, amb dades personals o amb caràcters invisibles queda buit", () => {
    for (const text of [
      undefined,
      "",
      "ab",
      "a".repeat(301),
      "escriu a nom@exemple.cat ara mateix",
      "refrany\u200b amb invisible",
      "refrany\u0000 de control",
    ])
      expect(textCercatPerAportar(text), String(text)).toBe("");
  });
});
