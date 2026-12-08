import { describe, expect, it } from "vitest";
import { CAPCALERES_SEGURETAT } from "@/seguretat/capcaleres";
import {
  errorsCapcaleres,
  errorsPublicacio,
  fitxersFontPublicats,
} from "../../scripts/desplegament/publicacio";
import type { Obtenidor } from "../../scripts/desplegament/publicacio";

const csp = (nonce: string) =>
  `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'; frame-ancestors 'none'; upgrade-insecure-requests`;

function capcaleres(extra: Record<string, string> = {}): Headers {
  return new Headers({ ...CAPCALERES_SEGURETAT, ...extra });
}

function lloc(opcions: { fontVisible?: string; nonceFix?: boolean; hstsDoble?: boolean } = {}): Obtenidor {
  let peticio = 0;
  return (ruta) => {
    if (ruta === opcions.fontVisible) return Promise.resolve(new Response("{}", { status: 200 }));
    if (ruta === "/") {
      peticio += 1;
      const nonce = opcions.nonceFix === true ? "fix" : `n${String(peticio)}`;
      const h = capcaleres({ "content-security-policy": csp(nonce) });
      if (opcions.hstsDoble === true)
        h.append("strict-transport-security", "max-age=31536000; includeSubDomains; preload");
      return Promise.resolve(
        new Response(`<html><script src="/_next/static/chunks/a.js" nonce="${nonce}"></script></html>`, {
          headers: h,
        }),
      );
    }
    if (ruta.startsWith("/_next/static/") || ruta.startsWith("/marca/"))
      return Promise.resolve(new Response("x", { headers: capcaleres() }));
    return Promise.resolve(new Response("no", { status: 404 }));
  };
}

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
});
