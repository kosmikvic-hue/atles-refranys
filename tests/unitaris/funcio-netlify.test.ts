import { describe, expect, it } from "vitest";
import {
  PROXY_DESACTIVAT,
  errorsManifestFuncio,
  errorsRespostaFuncio,
  peticioDeLEdge,
} from "../../scripts/desplegament/funcio-netlify";

const manifest = (regexp: string) => ({
  version: 1,
  functions: { "/_middleware": { runtime: "nodejs", matchers: [{ regexp, originalSource: "/:path*" }] } },
});

const resposta = (html: string, extra: Record<string, string> = {}) => ({
  ruta: "/",
  estat: 200,
  capcaleres: new Headers(extra),
  html,
});

describe("funció de servidor de Netlify", () => {
  it("accepta el manifest amb el proxy desactivat per l'adaptador", () => {
    expect(errorsManifestFuncio(manifest(PROXY_DESACTIVAT))).toEqual([]);
  });

  it("rebutja el manifest de l'arrel (proxy actiu) i explica com corregir-ho", () => {
    const errors = errorsManifestFuncio(manifest("^(?:\\/(_next\\/data\\/[^/]{1,}))?$")).join("\n");
    expect(errors).toMatch(/activa el proxy/);
    expect(errors).toMatch(/Com corregir-ho/);
  });

  it("rebutja un manifest sense el proxy o amb un format desconegut", () => {
    expect(errorsManifestFuncio({ version: 1, functions: {} }).join("\n")).toMatch(/no declara el proxy/);
    expect(errorsManifestFuncio({}).join("\n")).toMatch(/format esperat/);
  });

  it("passa a la funció les mateixes capçaleres de petició que el proxy de l'edge", () => {
    const peticio = peticioDeLEdge(new URL("https://atles.local/privacitat"), "abc");
    expect(peticio.headers.get("x-nonce")).toBe("abc");
    expect(peticio.headers.get("content-security-policy")).toMatch(/'nonce-abc'/);
  });

  it("accepta l'HTML amb el nonce de l'edge a tots els <script>", () => {
    expect(
      errorsRespostaFuncio(resposta('<script nonce="abc"></script><script nonce="abc" src="/a.js">'), "abc"),
    ).toEqual([]);
  });

  it("detecta un nonce diferent a l'HTML", () => {
    expect(errorsRespostaFuncio(resposta('<script nonce="xyz"></script>'), "abc").join("\n")).toMatch(
      /no porten el nonce/,
    );
  });

  it("detecta que el proxy s'ha tornat a executar dins la funció", () => {
    const errors = errorsRespostaFuncio(
      resposta('<script nonce="abc"></script>', { "content-security-policy": "script-src 'nonce-xyz'" }),
      "abc",
    ).join("\n");
    expect(errors).toMatch(/el proxy s'ha tornat a executar dins la funció/);
  });

  it("detecta una resposta d'error", () => {
    expect(errorsRespostaFuncio({ ...resposta(""), estat: 500 }, "abc").join("\n")).toMatch(/respon 500/);
  });
});
