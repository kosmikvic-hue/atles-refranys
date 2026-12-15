import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const ARREL = join(import.meta.dirname, "..", "..");

function fitxers(carpeta: string, extensions: readonly string[]): string[] {
  const absoluta = join(ARREL, carpeta);
  return readdirSync(absoluta).flatMap((nom) => {
    const cami = join(absoluta, nom);
    if (statSync(cami).isDirectory()) return fitxers(relative(ARREL, cami), extensions);
    return extensions.some((e) => nom.endsWith(e)) ? [relative(ARREL, cami)] : [];
  });
}

const llegeix = (cami: string): string => readFileSync(join(ARREL, cami), "utf8");

describe("dades: font prohibida", () => {
  const PROHIBIDA = /pccd/i;
  it.each(["dades", "src/importacio", "scripts/dades", "supabase"])(
    "cap fitxer de %s esmenta la font prohibida",
    (carpeta) => {
      const amb = fitxers(carpeta, [""]).filter((f) => PROHIBIDA.test(f) || PROHIBIDA.test(llegeix(f)));
      expect(
        amb,
        "Les dades de la font prohibida no es poden fer servir mai. Treu-les i fes servir només Viquidites (CC BY-SA 4.0) i les fonts obertes de poblacions.",
      ).toEqual([]);
    },
  );
});

describe("entorn: res de sobrant ni de fix", () => {
  it("cada variable de .env.example la llegeix algun fitxer de src, scripts, tests o playwright.config.ts", () => {
    const noms = llegeix(".env.example")
      .split("\n")
      .flatMap((l) => /^([A-Z][A-Z0-9_]+)=/.exec(l)?.[1] ?? []);
    const fonts = [
      ...fitxers("src", [".ts", ".tsx"]),
      ...fitxers("scripts", [".ts", ".sh"]),
      ...fitxers("tests", [".ts"]),
      "playwright.config.ts",
    ]
      .filter((f) => f !== "tests/arquitectura/normes.test.ts")
      .map(llegeix)
      .join("\n");
    const sobrants = noms.filter((nom) => !fonts.includes(nom));
    expect(
      sobrants,
      "Aquestes variables són a .env.example però no les llegeix cap fitxer. Treu-les de .env.example, de la documentació i de Netlify, o fes-les servir.",
    ).toEqual([]);
  });

  it("els e2e no escriuen el port local d'Auth: el prenen de ATLES_API_PORT", () => {
    const amb = fitxers("tests/e2e", [".ts"]).filter((f) => /:54321\b/.test(llegeix(f)));
    expect(
      amb,
      'Un port escrit a mà fa topar els e2e amb un altre entorn local. Fes servir process.env["ATLES_API_PORT"] ?? "54321".',
    ).toEqual([]);
  });
});

describe("esquema: columnes heretades", () => {
  it("cap migració posterior a 20261215180000 torna a crear aportacions.turnstile_ok", () => {
    const posteriors = fitxers("supabase/migrations", [".sql"]).filter((f) => {
      const versio = f.split("/").pop()?.slice(0, 14) ?? "";
      return versio > "20261215180000";
    });
    const amb = posteriors.filter((f) => /turnstile_ok/i.test(llegeix(f)));
    expect(
      amb,
      "Aquestes migracions tornen a esmentar turnstile_ok, una columna heretada que es va treure. No l'afegeixis: la verificació de Turnstile es fa al servidor.",
    ).toEqual([]);
  });

  it("cap fitxer de codi ni de proves esmenta turnstile_ok", () => {
    const amb = [
      ...fitxers("src", [".ts", ".tsx"]),
      ...fitxers("tests", [".ts"]),
      ...fitxers("scripts", [".ts"]),
    ]
      .filter((f) => f !== "tests/arquitectura/normes.test.ts" && f !== "tests/bd/columnes-heretades.test.ts")
      .filter((f) => /turnstile_ok/i.test(llegeix(f)));
    expect(amb, "turnstile_ok és una columna heretada que ja no existeix. Treu-ne qualsevol ús.").toEqual([]);
  });
});

describe("interruptor d'emergència de la participació (A7)", () => {
  it("scripts/bd/tanca-participacio.sql fa nologin, talla les sessions i comprova el resultat, en aquest ordre", () => {
    const sql = llegeix("scripts/bd/tanca-participacio.sql").replace(/--[^\n]*/g, "");
    const passos = [
      /alter\s+role\s+atles_participacio\s+nologin\s*;/i,
      /commit\s*;/i,
      /pg_terminate_backend\s*\(\s*pid\s*\)[\s\S]*?usename\s*=\s*'atles_participacio'/i,
      /commit\s*;/i,
      /pg_stat_activity[\s\S]*raise\s+exception/i,
    ];
    let posicio = 0;
    for (const pas of passos) {
      const tros = sql.slice(posicio);
      const trobat = pas.exec(tros);
      expect(
        trobat,
        "L'interruptor ha de fer, en aquest ordre: nologin, commit, pg_terminate_backend de les sessions del rol, commit i la comprovació que falla si queda cap sessió o el rol pot entrar. Revisa scripts/bd/tanca-participacio.sql.",
      ).not.toBeNull();
      posicio += (trobat?.index ?? 0) + (trobat?.[0].length ?? 0);
    }
    expect(sql, "La comprovació ha de mirar rolcanlogin.").toMatch(/rolcanlogin/i);
  });

  it("l'script de l'interruptor avisa que a l'editor SQL els passos 1, 2 i 3 s'executen per separat", () => {
    expect(
      llegeix("scripts/bd/tanca-participacio.sql"),
      "Falta l'avís «A l'editor SQL de Supabase, executeu els passos 1, 2 i 3 per separat» a scripts/bd/tanca-participacio.sql: si l'editor rebutja els commit, s'aturaria amb el nologin fet i les sessions encara obertes.",
    ).toContain("A l'editor SQL de Supabase, executeu els passos 1, 2 i 3 per separat");
  });
});

describe("API: la memòria cau de la CDN no mira la consulta", () => {
  it("cap ruta d'API amb s-maxage llegeix searchParams", () => {
    const amb = fitxers("src/app/api", [".ts"]).filter((f) => {
      const codi = llegeix(f);
      return codi.includes("s-maxage") && codi.includes("searchParams");
    });
    expect(
      amb,
      "La CDN de Netlify desa una sola resposta per camí i no té en compte ?q=…: totes les cerques reben la primera resposta. Posa el valor al camí (per exemple /api/poblacions/[text]) o treu el s-maxage.",
    ).toEqual([]);
  });
});

describe("marca: tot surt dels tokens", () => {
  const VALORS = [
    { nom: "color hexadecimal", re: /#[0-9a-f]{3,8}\b/i },
    { nom: "funció de color", re: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color-mix)\(/i },
    { nom: "mida fixa", re: /(?<![\w-])\d*\.?\d+(?:px|rem|em|vh|vw|pt)\b/ },
    { nom: "font literal", re: /font-family\s*:(?!\s*var\()/i },
  ];
  const EXCEPCIONS: Record<string, string> = {
    "src/estil/base.css": "1px",
  };

  it("cap CSS, TS ni TSX fora de src/estil/marca porta valors de marca fixos", () => {
    const errors: string[] = [];
    for (const f of fitxers("src", [".css", ".ts", ".tsx"]).filter((f) => !f.startsWith("src/estil/marca"))) {
      llegeix(f)
        .split("\n")
        .forEach((linia, i) => {
          if (linia.trimStart().startsWith("@media")) return;
          if (/viewBox=|\bd="|cx=|cy=|r="/.test(linia)) return;
          for (const v of VALORS) {
            const trobat = v.re.exec(linia);
            if (trobat && EXCEPCIONS[f] !== trobat[0])
              errors.push(`${f}:${String(i + 1)} ${v.nom} «${trobat[0]}»`);
          }
        });
    }
    expect(
      errors,
      "Fes servir les variables de src/estil/marca/tokens.css o marca.css (var(--…)). Si falta un valor, demana'l al Dissenyador gràfic i afegeix-lo als tokens; no el posis al component.",
    ).toEqual([]);
  });
});

describe("capes del codi", () => {
  it("tots els mòduls de src/servidor importen server-only", () => {
    const sense = fitxers("src/servidor", [".ts"]).filter(
      (f) => !llegeix(f).includes('import "server-only"'),
    );
    expect(
      sense,
      'Afegeix `import "server-only";` a la primera línia perquè el codi del servidor no arribi mai al navegador.',
    ).toEqual([]);
  });

  it("només src/servidor/participacio/bd.ts llegeix la connexió del rol limitat", () => {
    const amb = fitxers("src", [".ts", ".tsx"]).filter((f) =>
      /env(?:\.|\[\s*["'`])DATABASE_URL_PARTICIPACIO/.test(llegeix(f)),
    );
    expect(
      amb,
      "La connexió atles_participacio només es llegeix a src/servidor/participacio/bd.ts (criteri de seguretat 1). Exporta-hi una funció i crida-la.",
    ).toEqual(["src/servidor/participacio/bd.ts"]);
  });

  it("l'aplicació no fa servir mai la clau service_role", () => {
    const amb = fitxers("src", [".ts", ".tsx"]).filter((f) => llegeix(f).includes("SERVICE_ROLE"));
    expect(
      amb,
      "La web no pot tenir la clau service_role (salta l'RLS). Fes servir l'RPC del rol limitat o la sessió del moderador.",
    ).toEqual([]);
  });

  it('"use server" només viu als fitxers accions.ts de src/app', () => {
    const amb = fitxers("src", [".ts", ".tsx"]).filter(
      (f) => /^["']use server["']/m.test(llegeix(f)) && !/^src\/app\/.*\/accions\.ts$/.test(f),
    );
    expect(
      amb,
      "Cada funció \"use server\" és un punt d'entrada públic. Posa-les a src/app/<ruta>/accions.ts i valida-hi l'entrada amb zod.",
    ).toEqual([]);
  });

  it('el document declara lang="ca" (la l·l de Cinzel en depèn)', () => {
    expect(llegeix("src/app/layout.tsx")).toContain('<html lang="ca"');
  });
});

describe("secrets fora del codi", () => {
  it(".env.example només té noms de variables, sense valors", () => {
    const linies = llegeix(".env.example")
      .split("\n")
      .filter((l) => l.trim() !== "" && !l.startsWith("#"));
    expect(linies.length).toBeGreaterThan(0);
    for (const l of linies)
      expect(l, "Deixa el valor buit: les claus van a .env.local, que no es puja mai.").toMatch(
        /^[A-Z0-9_]+=$/,
      );
  });

  it(".gitignore exclou .env* excepte .env.example", () => {
    const linies = llegeix(".gitignore")
      .split("\n")
      .map((l) => l.trim());
    expect(linies).toContain(".env*");
    expect(linies).toContain("!.env.example");
  });
});

describe("ESLint explica com corregir els patrons prohibits", () => {
  const eslint = new ESLint({ cwd: ARREL });
  const missatges = async (codi: string, cami: string): Promise<string[]> => {
    const [resultat] = await eslint.lintText(codi, { filePath: join(ARREL, cami) });
    return (resultat?.messages ?? []).map((m) => m.message);
  };

  it("useEffect", async () => {
    const m = await missatges(
      'import { useEffect } from "react";\nexport const x = useEffect;\n',
      "src/components/dites/LlistaDites.tsx",
    );
    expect(m.join("\n")).toMatch(/useEffect/);
    expect(m.join("\n")).toMatch(/ref de callback|servidor|esdeveniment/i);
  });

  it("HTML en brut (innerHTML, outerHTML, insertAdjacentHTML, setHTML)", async () => {
    for (const codi of [
      'export const f = (e: HTMLElement) => { e.innerHTML = "x"; };\n',
      'export const f = (e: HTMLElement) => { e.outerHTML = "x"; };\n',
      'export const f = (e: HTMLElement) => e.insertAdjacentHTML("beforeend", "x");\n',
      'export const f = (p: { setHTML(h: string): void }) => p.setHTML("x");\n',
    ]) {
      const m = (await missatges(codi, "src/components/mapa/MapaGeneral.tsx")).join("\n");
      expect(m, codi).toMatch(/textContent/);
    }
  });

  it("temporitzadors", async () => {
    const m = await missatges(
      "export const t = setTimeout(() => 1, 10);\n",
      "src/components/dites/LlistaDites.tsx",
    );
    expect(m.join("\n")).toMatch(/setTimeout/);
  });

  it("client que importa el servidor", async () => {
    const m = await missatges(
      '"use client";\nimport { lloc } from "@/servidor/consultes";\nexport const x = lloc;\n',
      "src/components/dites/LlistaDites.tsx",
    );
    expect(m.join("\n")).toMatch(/servidor/);
  });

  it("console al servidor", async () => {
    const m = await missatges('import "server-only";\nconsole.error("x");\n', "src/servidor/consultes.ts");
    expect(m.join("\n")).toMatch(/registra\(\)/);
  });

  it("Math.random al servidor", async () => {
    const m = await missatges(
      'import "server-only";\nexport const n = Math.random();\n',
      "src/servidor/consultes.ts",
    );
    expect(m.join("\n")).toMatch(/node:crypto/);
  });

  it("Postgres fora del mòdul del rol limitat", async () => {
    const m = await missatges(
      'import "server-only";\nimport { Pool } from "pg";\nexport const p = Pool;\n',
      "src/servidor/consultes.ts",
    );
    expect(m.join("\n")).toMatch(/participacio\/bd\.ts/);
  });

  it("color fix en un component", async () => {
    const m = await missatges('export const c = "#ff0000";\n', "src/components/dites/LlistaDites.tsx");
    expect(m.join("\n")).toMatch(/tokens/);
  });
});

describe("documents mínims de seguretat (revisió P1, B4)", () => {
  it.each(["SECURITY.md", "docs/seguretat/pla-incidents.md", "src/app/privacitat/page.tsx"])(
    "existeix %s",
    (fitxer) => {
      const existeix = existsSync(join(ARREL, fitxer));
      expect(
        existeix,
        `Falta ${fitxer}. El Director de Seguretat el demana al nivell 2 (revisió P1, B4); no l'esborris.`,
      ).toBe(true);
    },
  );

  it("SECURITY.md indica l'avís privat de vulnerabilitats de GitHub", () => {
    expect(llegeix("SECURITY.md")).toContain(
      "https://github.com/kosmikvic-hue/atles-refranys/security/advisories/new",
    );
  });

  it("la pàgina de privacitat ja no porta l'avís d'esborrany i diu que el registre és tancat (Daniel, 8-12-2026; Advocat, 14-12-2026)", () => {
    const pagina = llegeix("src/app/privacitat/page.tsx").replace(/\s+/g, " ");
    expect(pagina).not.toContain("Esborrany pendent");
    expect(pagina).toContain("el registre és tancat");
    expect(pagina).toContain("El lloc s’allotja a Netlify");
  });

  it("la frase de la purga horària de /privacitat és una constant lligada a comprova:retencio i a la llista de llançament", () => {
    expect(llegeix("src/app/privacitat/page.tsx")).toContain("{FRASE_PURGA_HORARIA}");
    expect(llegeix("scripts/desplegament/comprova-publicacio.ts")).toContain("errorsPortaRetencio");
    expect(llegeix("docs/desplegament.md")).toContain("pnpm comprova:retencio");
  });

  it("les dades legals que falten són constants de src/domini/privacitat.ts, no text inventat a la pàgina", () => {
    const pagina = llegeix("src/app/privacitat/page.tsx");
    expect(pagina, "Fes servir RESPONSABLE, CONSERVACIO o PER_CONFIRMAR de @/domini/privacitat.").not.toMatch(
      /\[(?:NIF|adreça|correu|CONFIRMAR|PENDENT|x mesos|12 mesos)/,
    );
  });
});
