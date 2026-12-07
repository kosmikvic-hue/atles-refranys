import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { llegeixCsv } from "@/importacio/csv";
import { ambBd } from "./suport";

interface Despectiu {
  id: string;
  text: string;
}

const PASSOS_DE_LA_MOSTRA_DE_CERCA = 7;

test.describe("refranys despectius: no es publiquen (decisió de Daniel, 7-12-2026)", () => {
  test("cap fitxa, cerca, inici ni poble no en mostra cap", async ({ page, request }, testInfo) => {
    test.skip(
      testInfo.project.name !== "ordinador-1440",
      "Només cal comprovar-ho una vegada, a l'ordinador.",
    );
    test.setTimeout(420_000);
    const { despectius, llocs, relacionades } = await ambBd(async (c) => ({
      despectius: (await c.query<Despectiu>("select id, text from public.dites where despectiu order by id"))
        .rows,
      llocs: (
        await c.query<{ slug: string }>(
          `select distinct p.slug from public.dites_llocs dl join public.poblacions p on p.id = dl.poblacio_id
           join public.dites d on d.id = dl.dita_id where d.despectiu`,
        )
      ).rows.map((r) => r.slug),
      relacionades: (
        await c.query<{ id: string }>(
          `select distinct o.id from public.dites o join public.dites d on d.despectiu and not o.despectiu
             and (o.principal_id = d.id or d.principal_id = o.id or o.variant_de_id = d.id or d.variant_de_id = o.id
                  or (o.principal_id is not null and o.principal_id = d.principal_id))`,
        )
      ).rows.map((r) => r.id),
    }));
    const marcadesAlCsv = llegeixCsv(resolve("dades/font"), "dites_v3.csv").filter(
      (f) => f["despectiu"] === "sí",
    );
    expect(despectius.length, "La BD ha de tenir totes les dites marcades al CSV.").toBe(
      marcadesAlCsv.length,
    );
    expect(despectius.length).toBeGreaterThan(0);

    const veuAnon = new Set(
      (await (await request.get("/cerca?q=a")).text()).match(/\/dita\/vq-[0-9a-f]+/g) ?? [],
    );
    for (const d of despectius) expect(veuAnon.has(`/dita/${d.id}`)).toBe(false);

    for (const d of despectius) {
      const fitxa = await request.get(`/dita/${d.id}`);
      expect(fitxa.status(), `La fitxa ${d.id} no s'ha de publicar.`).toBe(404);
    }
    for (const d of despectius.filter((_, i) => i % PASSOS_DE_LA_MOSTRA_DE_CERCA === 0)) {
      const cerca = await request.get(`/cerca?q=${encodeURIComponent(d.text)}`);
      expect(await cerca.text(), `La cerca mostra ${d.id}`).not.toContain(`/dita/${d.id}"`);
    }

    const pagines = [
      "/",
      ...llocs.map((s) => `/lloc/${s}`),
      ...llocs.map((s) => `/lloc/${s}?capa=sobre_lloc`),
      ...relacionades.map((id) => `/dita/${id}`),
    ];
    const ids = despectius.map((d) => `/dita/${d.id}"`);
    for (const ruta of pagines) {
      const resposta = await request.get(ruta);
      if (!resposta.ok()) continue;
      const html = await resposta.text();
      expect(
        ids.filter((id) => html.includes(id)),
        `${ruta} enllaça refranys despectius`,
      ).toEqual([]);
    }

    await page.goto("/");
    const textInici = await page.locator("body").innerText();
    for (const d of despectius) expect(textInici).not.toContain(d.text);
  });
});
