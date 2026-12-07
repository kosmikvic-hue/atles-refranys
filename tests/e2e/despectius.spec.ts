import { expect, test } from "@playwright/test";
import { ambBd } from "./suport";

interface Despectiu {
  id: string;
  text: string;
}

test.describe("refranys despectius: no es publiquen (decisió de Daniel, 7-12-2026)", () => {
  test("cap fitxa, cerca, inici ni poble no en mostra cap", async ({ page, request }, testInfo) => {
    test.skip(
      testInfo.project.name !== "ordinador-1440",
      "Només cal comprovar-ho una vegada, a l'ordinador.",
    );
    test.setTimeout(180_000);
    const { despectius, llocs } = await ambBd(async (c) => ({
      despectius: (await c.query<Despectiu>("select id, text from public.dites where despectiu order by id"))
        .rows,
      llocs: (
        await c.query<{ slug: string }>(
          `select distinct p.slug from public.dites_llocs dl join public.poblacions p on p.id = dl.poblacio_id
           join public.dites d on d.id = dl.dita_id where d.despectiu`,
        )
      ).rows.map((r) => r.slug),
    }));
    expect(despectius.length).toBeGreaterThan(0);

    for (const d of despectius) {
      const fitxa = await request.get(`/dita/${d.id}`);
      expect(fitxa.status(), `La fitxa ${d.id} no s'ha de publicar.`).toBe(404);
      const cerca = await request.get(`/cerca?q=${encodeURIComponent(d.text)}`);
      expect(await cerca.text()).not.toContain(`/dita/${d.id}"`);
    }

    const pagines = [
      "/",
      ...llocs.map((s) => `/lloc/${s}`),
      ...llocs.map((s) => `/lloc/${s}?capa=sobre_lloc`),
    ];
    for (const ruta of pagines) {
      const html = await (await request.get(ruta)).text();
      for (const d of despectius) expect(html, `${ruta} mostra ${d.id}`).not.toContain(`/dita/${d.id}"`);
    }

    await page.goto("/");
    const textInici = await page.locator("body").innerText();
    for (const d of despectius) expect(textInici).not.toContain(d.text);
  });
});
