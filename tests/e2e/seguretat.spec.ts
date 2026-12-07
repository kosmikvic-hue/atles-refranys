import { expect, test } from "@playwright/test";
import { esperaElMapa } from "./suport";

const CAPCALERES_EXIGIDES: Readonly<Record<string, string>> = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin",
};

const DIRECTIVES_CSP: Readonly<Record<string, readonly string[]>> = {
  "default-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:", "https://tiles.openfreemap.org"],
  "connect-src": ["'self'", "https://tiles.openfreemap.org"],
  "worker-src": ["blob:"],
  "font-src": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
};

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp
      .split(";")
      .map((d) => d.trim().split(/\s+/))
      .filter((p): p is [string, ...string[]] => p[0] !== undefined && p[0] !== "")
      .map(([nom, ...valors]) => [nom, valors]),
  );
}

interface FinestraAmbRegistre extends Window {
  registraViolacioCsp: (text: string) => Promise<void>;
}

const RUTES = [
  { nom: "portada", ruta: "/", mapa: false },
  { nom: "fitxa", ruta: "/dita/vq-1e5e2aec15", mapa: true },
  { nom: "poble", ruta: "/lloc/manresa", mapa: true },
  { nom: "404", ruta: "/dita/vq-0000000000", mapa: false },
] as const;

for (const pagina of RUTES) {
  test(`B2: capçaleres de seguretat i CSP a la ${pagina.nom}`, async ({ page }) => {
    const errorsCsp: string[] = [];
    page.on("console", (missatge) => {
      if (/content security policy|refused to/i.test(missatge.text())) errorsCsp.push(missatge.text());
    });
    const violacions: string[] = [];
    await page.exposeFunction("registraViolacioCsp", (text: string) => {
      violacions.push(text);
    });
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        void (window as unknown as FinestraAmbRegistre).registraViolacioCsp(
          `${e.violatedDirective} ${e.blockedURI}`,
        );
      });
    });
    const respostesOpenFreeMap: number[] = [];
    page.on("response", (r) => {
      if (r.url().startsWith("https://tiles.openfreemap.org/")) respostesOpenFreeMap.push(r.status());
    });

    const resposta = await page.goto(pagina.ruta);
    if (!resposta) throw new Error("Sense resposta.");
    const capcaleres = resposta.headers();

    for (const [nom, valor] of Object.entries(CAPCALERES_EXIGIDES)) {
      expect(capcaleres[nom], `Falta o és diferent la capçalera ${nom} (revisió P1, B2).`).toBe(valor);
    }
    const csp = capcaleres["content-security-policy"] ?? "";
    expect(csp, "Falta la capçalera Content-Security-Policy (revisió P1, B2).").not.toBe("");
    const d = directives(csp);
    for (const [nom, valors] of Object.entries(DIRECTIVES_CSP)) {
      expect([...(d.get(nom) ?? [])].sort(), `La directiva ${nom} de la CSP no és l'esperada.`).toEqual(
        [...valors].sort(),
      );
    }
    const scripts = d.get("script-src") ?? [];
    expect(
      scripts.some((v) => /^'nonce-[A-Za-z0-9+/=]+'$/.test(v)),
      "script-src ha de portar un nonce.",
    ).toBe(true);
    expect(scripts).toContain("'strict-dynamic'");
    expect(csp, "La CSP de producció no pot tenir «unsafe-eval».").not.toContain("unsafe-eval");
    expect(scripts, "script-src no pot tenir «unsafe-inline».").not.toContain("'unsafe-inline'");

    if (pagina.mapa) {
      await esperaElMapa(page);
      await expect
        .poll(() => respostesOpenFreeMap.filter((s) => s >= 200 && s < 400).length, {
          message: "El mapa no ha carregat res d'OpenFreeMap: revisa connect-src i img-src de la CSP.",
        })
        .toBeGreaterThan(0);
    }
    expect([...errorsCsp, ...violacions], "Hi ha violacions de la CSP al navegador.").toEqual([]);
  });
}

test("B2: cada petició rep un nonce diferent", async ({ request }) => {
  const nonce = (csp: string) => /'nonce-([^']+)'/.exec(csp)?.[1];
  const a = nonce((await request.get("/")).headers()["content-security-policy"] ?? "");
  const b = nonce((await request.get("/")).headers()["content-security-policy"] ?? "");
  expect(a).toBeDefined();
  expect(a).not.toBe(b);
});
