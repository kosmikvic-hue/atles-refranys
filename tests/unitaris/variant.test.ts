import { afterEach, describe, expect, it, vi } from "vitest";
import { MISSATGES_VARIANT, validaTextDeDita } from "@/domini/participacio";
import type { EstatParticipacio } from "@/domini/participacio";
import { valorDelCamp } from "@/domini/poblacions";
import { VERSIO_AVIS } from "@/domini/privacitat";
import type { PropostaVariant, ResultatBdVariant } from "@/servidor/participacio/bd";
import { proposaVariant } from "@/servidor/participacio/variant";
import { VerificadorAntibotsDeProva } from "../suport/antibots-de-prova";
import { bdDeProva } from "../suport/bd-de-prova";

const OBERTA: EstatParticipacio = { oberta: true, entorn: "local" };
const VALIDES = {
  dita: "vq-dfa9caad92",
  variant: "Qui dia passa,\n any empeny.",
  poble: "",
  edat: "si",
  llicencia: "si",
  token: "bo",
};
const IP = new Headers({ "x-nf-client-connection-ip": "81.0.12.200" });

function preparat(resultat: ResultatBdVariant = "rebut") {
  const crides: PropostaVariant[] = [];
  const verificador = new VerificadorAntibotsDeProva(new Set(["bo"]));
  const bd = bdDeProva({
    proposaVariant: (proposta) => {
      crides.push(proposta);
      return Promise.resolve(resultat);
    },
  });
  return { deps: { estat: () => OBERTA, verificador: () => verificador, bd }, crides, verificador };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("«Proposa una variant» (servidor)", () => {
  it("desa la variant en una sola línia, sense poble si no se n'ha triat cap, i amb l'acció de Turnstile pròpia", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps, crides, verificador } = preparat();
    expect(await proposaVariant(VALIDES, IP, deps)).toEqual({ estat: "rebut" });
    expect(crides).toHaveLength(1);
    expect(crides[0]).toMatchObject({
      dita: "vq-dfa9caad92",
      text: "Qui dia passa, any empeny.",
      poblacio: null,
      versioAvis: VERSIO_AVIS,
    });
    expect(verificador.accionsRebudes).toEqual(["variant"]);
  });

  it("amb un poble de la llista, n'envia l'id; amb text escrit sense triar, no desa res", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const bo = preparat();
    await proposaVariant({ ...VALIDES, poble: "889" }, IP, bo.deps);
    expect(bo.crides[0]?.poblacio).toBe(889);
    const dolent = preparat();
    expect(await proposaVariant({ ...VALIDES, poble: "sense-triar" }, IP, dolent.deps)).toEqual({
      estat: "error",
      camp: "poble",
      missatge: MISSATGES_VARIANT.poble,
    });
    expect(dolent.crides).toHaveLength(0);
    expect(dolent.verificador.tokensRebuts).toHaveLength(0);
  });

  it("text massa curt, massa llarg o amb dades personals: error al camp i res a la BD", async () => {
    for (const variant of ["Hola", "a".repeat(301), "Escriu a qui@exemple.cat, any empeny"]) {
      const { deps, crides } = preparat();
      expect(await proposaVariant({ ...VALIDES, variant }, IP, deps)).toMatchObject({ camp: "text" });
      expect(crides).toHaveLength(0);
    }
  });

  it("si ja és a l'Atles, ho diu al costat del text", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { deps } = preparat("ja-existeix");
    expect(await proposaVariant(VALIDES, IP, deps)).toEqual({
      estat: "error",
      camp: "text",
      missatge: MISSATGES_VARIANT.jaExisteix,
    });
  });
});

describe("text d'una dita i camp del poble", () => {
  it("una dita es desa en una sola línia", () => {
    expect(validaTextDeDita("  Qui no vulgui pols,\r\n que no vagi a l'era. ")).toEqual({
      valid: true,
      text: "Qui no vulgui pols, que no vagi a l'era.",
    });
  });

  it("el camp ocult del poble: id, buit o un valor que el servidor rebutja", () => {
    const vic = { id: 889, nom: "Vic", comarca: "Osona" };
    expect(valorDelCamp("Vic (Osona)", vic)).toBe("889");
    expect(valorDelCamp("  ", null)).toBe("");
    expect(valorDelCamp("Vic", null)).toBe("sense-triar");
  });
});
