import { describe, expect, it } from "vitest";
import { hostsAcceptatsTurnstile } from "../../src/domini/panell";
import { HOSTS_PROPIS, avaluaTurnstile } from "../../src/domini/participacio";

const DRAFT = "https://proves-peca1--atles-refranys.netlify.app";
const HOST_DRAFT = "proves-peca1--atles-refranys.netlify.app";

const resposta = (hostname: string) => ({ success: true, hostname, action: "significat", "error-codes": [] });

describe("hosts acceptats per Turnstile", () => {
  it("a proves accepta el host del draft configurat a PANELL_URL_PUBLICA", () => {
    const hosts = hostsAcceptatsTurnstile("proves", DRAFT);
    expect(hosts).toEqual([...HOSTS_PROPIS, HOST_DRAFT]);
    expect(avaluaTurnstile(resposta(HOST_DRAFT), { accio: "significat", entorn: "proves", hosts })).toEqual({
      correcte: true,
    });
  });

  it("a producció només accepta els hosts propis, encara que PANELL_URL_PUBLICA sigui el draft", () => {
    const hosts = hostsAcceptatsTurnstile("produccio", DRAFT);
    expect(hosts).toEqual(HOSTS_PROPIS);
    expect(
      avaluaTurnstile(resposta(HOST_DRAFT), { accio: "significat", entorn: "produccio", hosts }),
    ).toEqual({
      correcte: false,
      motiu: "host",
    });
  });

  it("a proves no accepta un host de producció ni una URL invàlida, i sense valor no n'afegeix cap", () => {
    for (const valor of ["https://atlesderefranys.cat", "http://proves.exemple.cat", "no-url", "", undefined])
      expect(hostsAcceptatsTurnstile("proves", valor)).toEqual(HOSTS_PROPIS);
  });

  it("en local no canvia res", () => {
    expect(hostsAcceptatsTurnstile("local", DRAFT)).toEqual(HOSTS_PROPIS);
  });
});
