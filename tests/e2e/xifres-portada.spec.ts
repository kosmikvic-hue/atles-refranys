import { expect, test } from "@playwright/test";
import { ambBd, senseErrorsDAccessibilitat } from "./suport";

const FORMAT_CATALA = /^\d{1,3}(\.\d{3})*$/;
const TITOL_BENVINGUDA = "Benvinguts a l'Atles de refranys dels Països Catalans.";

const ambPunts = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ".");

async function xifresDeLaBd(): Promise<{ dites: number; localitzades: number; ambSignificat: number }> {
  return ambBd(async (client) => {
    const recompte = async (sql: string) => Number((await client.query<{ n: string }>(sql)).rows[0]?.n);
    return {
      dites: await recompte("select count(*) as n from public.dites where publica"),
      localitzades: await recompte(
        `select count(*) as n from public.dites d where d.publica and exists (
           select 1 from public.dites_llocs dl join public.poblacions p on p.id = dl.poblacio_id
           where dl.dita_id = d.id and dl.estat = 'aprovada' and dl.capa = 'on_es_diu'
             and p.lat is not null and p.lon is not null and p.nom_public is not null)`,
      ),
      ambSignificat: await recompte(
        `select count(*) as n from public.dites d where d.publica and exists (
           select 1 from public.explicacions e where e.dita_id = d.id and e.estat = 'aprovada')`,
      ),
    };
  });
}

test("la portada mostra tres targetes de xifres sota el text de benvinguda, amb els enllaços que toquen", async ({
  page,
}) => {
  await page.goto("/");
  const xifres = page.getByRole("region", { name: "L'Atles en xifres" });
  await expect(xifres.getByRole("listitem")).toHaveCount(3);
  await expect(xifres.getByRole("link", { name: /dites i refranys registrats$/ })).toHaveAttribute(
    "href",
    "/cerca",
  );
  await expect(xifres.getByRole("link", { name: /dites localitzades al mapa$/ })).toHaveAttribute(
    "href",
    "/mapa",
  );
  await expect(xifres.getByRole("link")).toHaveCount(2);
  await expect(xifres.getByText("dites amb significat")).toBeVisible();

  const benvinguda = await page.getByRole("region", { name: TITOL_BENVINGUDA }).boundingBox();
  const caixa = await xifres.boundingBox();
  expect(caixa?.y).toBeGreaterThanOrEqual((benvinguda?.y ?? Infinity) + (benvinguda?.height ?? 0));
  await senseErrorsDAccessibilitat(page);
});

test("les xifres són les de la base de dades, amb el punt dels milers, i els enllaços s'anomenen amb el número", async ({
  page,
}) => {
  const esperades = await xifresDeLaBd();
  await page.goto("/");
  const xifres = page.getByRole("region", { name: "L'Atles en xifres" });

  const targetes = [
    { valor: esperades.dites, etiqueta: "dites i refranys registrats" },
    { valor: esperades.localitzades, etiqueta: "dites localitzades al mapa" },
    { valor: esperades.ambSignificat, etiqueta: "dites amb significat" },
  ];
  for (const { valor, etiqueta } of targetes) {
    const xifra = xifres.getByRole("listitem").filter({ hasText: etiqueta }).locator("strong");
    await expect(xifra).toHaveText(ambPunts(valor));
    await expect(xifra).toHaveText(FORMAT_CATALA);
  }
  await expect(
    xifres.getByRole("link", { name: `${ambPunts(esperades.dites)} dites i refranys registrats` }),
  ).toBeVisible();
  await expect(
    xifres.getByRole("link", { name: `${ambPunts(esperades.localitzades)} dites localitzades al mapa` }),
  ).toBeVisible();
});
