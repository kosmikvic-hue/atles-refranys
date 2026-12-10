import { createClient } from "@supabase/supabase-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TargetesXifres } from "@/components/xifres/TargetesXifres";
import { formatNombre } from "@/domini/text";
import { targetesXifres } from "@/domini/xifres";
import { comptaXifres, xifresPortada } from "@/servidor/xifres";

const XIFRES = { dites: 11424, localitzades: 598, ambSignificat: 7 };

function clientAmbResposta(resposta: (url: URL) => Response) {
  const peticions: URL[] = [];
  const metodes: string[] = [];
  const client = createClient("http://bd.prova", "clau-de-prova", {
    auth: { persistSession: false },
    global: {
      fetch: (entrada, init) => {
        const url = new URL(entrada instanceof Request ? entrada.url : entrada.toString());
        peticions.push(url);
        metodes.push(init?.method ?? "GET");
        return Promise.resolve(resposta(url));
      },
    },
  });
  return { client, peticions, metodes };
}

const recompte = (n: number) =>
  new Response(null, { status: 200, headers: { "content-range": `0-0/${String(n)}` } });

describe("format dels nombres de la portada", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1234, "1.234"],
    [11424, "11.424"],
    [1234567, "1.234.567"],
  ])("%i es mostra com %s, amb el punt dels milers també als nombres de 4 xifres", (n, text) => {
    expect(formatNombre(n)).toBe(text);
  });
});

describe("targetes de xifres", () => {
  it("porten les tres xifres formatades, amb enllaç a /cerca i /mapa i la tercera sense enllaç", () => {
    expect(targetesXifres(XIFRES)).toEqual([
      { id: "dites", etiqueta: "dites i refranys registrats", href: "/cerca", valor: "11.424" },
      { id: "localitzades", etiqueta: "dites localitzades al mapa", href: "/mapa", valor: "598" },
      { id: "ambSignificat", etiqueta: "dites amb significat", href: null, valor: "7" },
    ]);
  });

  it("si les xifres no s'han pogut llegir, cap targeta porta cap número", () => {
    const targetes = targetesXifres(null);
    expect(targetes).toHaveLength(3);
    expect(targetes.map((t) => t.valor)).toEqual([null, null, null]);
  });

  it("si les xifres no s'han pogut llegir, el HTML no conté cap xifra i diu «No disponible»", () => {
    const html = renderToStaticMarkup(createElement(TargetesXifres, { targetes: targetesXifres(null) }));
    const text = html.replaceAll(/<[^>]*>|&#?\w+;/g, " ");
    expect(text, "Sense xifra llegida, la portada no pot mostrar cap número: mostra el guió.").not.toMatch(
      /\d/,
    );
    expect(text.match(/No disponible/g)).toHaveLength(3);
    expect(text.match(/—/g)).toHaveLength(3);
  });

  it("amb xifres, el HTML porta els números i els enllaços", () => {
    const html = renderToStaticMarkup(createElement(TargetesXifres, { targetes: targetesXifres(XIFRES) }));
    expect(html).toContain("11.424");
    expect(html).toContain('href="/cerca"');
    expect(html).toContain('href="/mapa"');
    expect(html).not.toContain("No disponible");
  });
});

describe("lectura de les xifres de la base de dades", () => {
  it("les tres xifres surten de la consulta i no d'un valor escrit al codi", async () => {
    const { client, peticions } = clientAmbResposta((url) => {
      if (url.pathname.endsWith("/dites") && url.search.includes("explicacions")) return recompte(31);
      if (url.pathname.endsWith("/dites") && url.search.includes("dites_llocs")) return recompte(4242);
      return recompte(98765);
    });
    expect(await comptaXifres(client)).toEqual({ dites: 98765, localitzades: 4242, ambSignificat: 31 });
    expect(peticions).toHaveLength(3);
  });

  it("només llegeix, amb recomptes sense files", async () => {
    const { client, metodes } = clientAmbResposta(() => recompte(1));
    await comptaXifres(client);
    expect(metodes).toEqual(["HEAD", "HEAD", "HEAD"]);
  });

  it("«localitzada» és la capa «on es diu» en un lloc amb nom públic i coordenades, com /mapa", async () => {
    const { client, peticions } = clientAmbResposta(() => recompte(1));
    await comptaXifres(client);
    const localitzades = decodeURIComponent(
      peticions.find((u) => u.search.includes("dites_llocs"))?.search ?? "",
    );
    expect(localitzades).toContain("dites_llocs.capa=eq.on_es_diu");
    expect(localitzades).toContain("dites_llocs.poblacions.lat=not.is.null");
    expect(localitzades).toContain("dites_llocs.poblacions.nom_public=not.is.null");
  });

  it("«amb significat» només compta les explicacions aprovades", async () => {
    const { client, peticions } = clientAmbResposta(() => recompte(1));
    await comptaXifres(client);
    const significat = decodeURIComponent(
      peticions.find((u) => u.search.includes("explicacions"))?.search ?? "",
    );
    expect(significat).toContain("explicacions.estat=eq.aprovada");
  });

  it("si la base de dades falla, la lectura es rebutja en lloc de tornar un número", async () => {
    const { client } = clientAmbResposta(() => new Response(null, { status: 500 }));
    await expect(comptaXifres(client)).rejects.toThrow(/No s'ha pogut comptar/);
  });

  it("si la resposta no porta recompte, la lectura es rebutja en lloc de tornar un zero", async () => {
    const { client } = clientAmbResposta(() => new Response(null, { status: 200 }));
    await expect(comptaXifres(client)).rejects.toThrow(/No s'ha pogut comptar/);
  });
});

describe("xifres de la portada quan la consulta falla", () => {
  it("no torna cap número: torna null, que les targetes mostren com a guió", async () => {
    const xifres = await xifresPortada(() => Promise.reject(new Error("bd caiguda")));
    expect(xifres).toBeNull();
    expect(targetesXifres(xifres).map((t) => t.valor)).toEqual([null, null, null]);
  });

  it("si la consulta va bé, torna les xifres tal com surten", async () => {
    expect(await xifresPortada(() => Promise.resolve(XIFRES))).toEqual(XIFRES);
  });
});
