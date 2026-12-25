import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { ambBd, senseErrorsDAccessibilitat } from "./suport";

const GRUP = "Participa en aquest refrany";
const ALCADA_MINIMA_TACTIL = 44;

async function ditaSenseSignificat(): Promise<string> {
  const id = await ambBd(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `select d.id from public.dites d
        where d.publica and not exists (select 1 from public.explicacions e where e.dita_id = d.id)
        order by d.id limit 1`,
    );
    return rows[0]?.id;
  });
  if (!id) throw new Error("Cal alguna dita sense significat (pnpm dades:importa).");
  return id;
}

const FORMULARIS: readonly { titol: string; boto: (p: Page) => Locator }[] = [
  {
    titol: "Jo també ho dic",
    boto: (p) => p.getByRole("group", { name: GRUP }).getByRole("button", { name: "Jo també ho dic" }),
  },
  {
    titol: "Proposa una variant",
    boto: (p) => p.getByRole("group", { name: GRUP }).getByRole("button", { name: "Proposa una variant" }),
  },
  {
    titol: "Aporta el significat",
    boto: (p) => p.getByRole("button", { name: "Aporta el significat", exact: true }),
  },
];

/** Dins el diàleg obert o fora de la pàgina (la interfície del navegador, on el focus passa després de l'últim element). */
const focusSenseSortirDelDialeg = (p: Page) =>
  p.evaluate(() => {
    const actiu = document.activeElement;
    return actiu === document.body || actiu?.closest("dialog")?.open === true;
  });

for (const { titol, boto } of FORMULARIS) {
  test(`«${titol}»: el focus va al formulari en obrir-lo i torna al botó en tancar-lo, amb el teclat i sense errors d'accessibilitat`, async ({
    page,
  }) => {
    await page.goto(`/dita/${await ditaSenseSignificat()}`);
    const dialeg = page.getByRole("dialog", { name: titol });
    await expect(dialeg).toBeHidden();

    await boto(page).focus();
    await page.keyboard.press("Enter");
    await expect(dialeg).toBeVisible();
    await expect(page.getByRole("form", { name: titol })).toBeFocused();
    await senseErrorsDAccessibilitat(page);

    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(
        await focusSenseSortirDelDialeg(page),
        "El focus no pot anar a la pàgina de darrere mentre el diàleg és obert.",
      ).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialeg).toBeHidden();
    await expect(boto(page)).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(dialeg).toBeVisible();
    await dialeg.getByRole("button", { name: `Tanca el formulari «${titol}»` }).click();
    await expect(dialeg).toBeHidden();
    await expect(boto(page)).toBeFocused();
  });
}

test("fitxa: els botons de participació van abans del mapa, «Jo també ho dic» és el primari i hi ha l'enllaç de la secció de variants", async ({
  page,
}) => {
  await page.goto(`/dita/${await ditaSenseSignificat()}`);
  const grup = page.getByRole("group", { name: GRUP });
  const botons = grup.getByRole("button");
  await expect(botons).toHaveText(["Jo també ho dic", "Proposa una variant"]);
  const fons = (b: Locator) => b.evaluate((e) => getComputedStyle(e).backgroundColor);
  const primari = await fons(botons.nth(0));
  expect(primari).not.toBe(await fons(botons.nth(1)));
  const primariToken = await page.evaluate(() => {
    const prova = document.createElement("span");
    prova.style.backgroundColor = "var(--primary)";
    document.body.append(prova);
    const color = getComputedStyle(prova).backgroundColor;
    prova.remove();
    return color;
  });
  expect(primari, "«Jo també ho dic» ha de ser el botó primari (fons --primary).").toBe(primariToken);
  const caixaGrup = await grup.boundingBox();
  const caixaMapa = await page.locator('[data-bloc="mapa"]').boundingBox();
  expect(caixaGrup?.y ?? Infinity).toBeLessThan(caixaMapa?.y ?? 0);
  await expect(
    page.getByText("Digues a quin poble el dius, o proposa la manera com el dius tu."),
  ).toBeAttached();
  const enllac = page.locator('[data-bloc="variants"]').getByRole("button", { name: "Proposa una variant" });
  expect((await enllac.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(ALCADA_MINIMA_TACTIL - 1);
  await enllac.click();
  await expect(page.getByRole("form", { name: "Proposa una variant" })).toBeFocused();
  await expect(
    page
      .getByRole("dialog", { name: "Proposa una variant" })
      .getByText("La teva variant es desarà com un refrany nou, enllaçat a aquest."),
  ).toBeVisible();
});

test("«Jo també ho dic» no demana l'edat; «Proposa una variant» sí", async ({ page }) => {
  await page.goto(`/dita/${await ditaSenseSignificat()}`);
  await page.getByRole("group", { name: GRUP }).getByRole("button", { name: "Jo també ho dic" }).click();
  const jo = page.getByRole("form", { name: "Jo també ho dic" });
  await expect(jo.getByLabel("Tinc 14 anys o més")).toHaveCount(0);
  await expect(jo.getByLabel(/Accepto que aquesta dada/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: GRUP }).getByRole("button", { name: "Proposa una variant" }).click();
  await expect(
    page.getByRole("form", { name: "Proposa una variant" }).getByLabel("Tinc 14 anys o més"),
  ).toBeVisible();
});

test("«Aporta un refrany» és a la capçalera (amb aria-current a /aporta), al peu, a la portada i a la cerca, i /aporta no té botó que repeteixi el títol", async ({
  page,
}) => {
  const alcada = async (l: Locator) => (await l.boundingBox())?.height ?? 0;
  await page.goto("/");
  const capcalera = page.getByRole("navigation", { name: "Principal" });
  await expect(capcalera.getByRole("link")).toHaveText(["Inici", "Mapa", "Cerca", "Aporta un refrany", "Donacions"]);
  expect(
    await alcada(page.getByRole("main").getByRole("link", { name: "Aporta un refrany" })),
  ).toBeGreaterThanOrEqual(ALCADA_MINIMA_TACTIL);
  expect(
    await alcada(
      page
        .getByRole("navigation", { name: "Enllaços del peu" })
        .getByRole("link", { name: "Aporta un refrany" }),
    ),
  ).toBeGreaterThanOrEqual(ALCADA_MINIMA_TACTIL);
  await senseErrorsDAccessibilitat(page);

  await page.goto("/cerca?q=zzqxwv");
  const cerca = page.getByRole("link", { name: "Aporta aquest refrany" });
  await expect(cerca).toHaveAttribute("href", "/aporta?text=zzqxwv");
  expect(await alcada(cerca)).toBeGreaterThanOrEqual(ALCADA_MINIMA_TACTIL);

  await capcalera.getByRole("link", { name: "Aporta un refrany" }).click();
  await expect(page).toHaveURL(/\/aporta$/);
  await expect(capcalera.getByRole("link", { name: "Aporta un refrany" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("button", { name: "Aporta un refrany nou" })).toHaveCount(0);
  await expect(page.getByRole("form", { name: "Aporta un refrany nou" })).toBeVisible();
  await senseErrorsDAccessibilitat(page);
});

test.describe("/aporta?text=: el text cercat només omple el camp", () => {
  const camp = (p: Page) =>
    p.getByRole("form", { name: "Aporta un refrany nou" }).getByLabel("Quin refrany vols afegir?");

  test("s'escapa, no s'injecta HTML i no es desa res", async ({ page }) => {
    const text = 'Qui dia passa <b>any</b> "empeny" & més';
    await page.goto(`/aporta?text=${encodeURIComponent(text)}`);
    await expect(camp(page)).toHaveValue(text);
    await expect(page.locator("main b")).toHaveCount(0);
    const desades = await ambBd(
      async (client) =>
        (await client.query("select 1 from public.aportacions where text_proposat = $1", [text])).rowCount,
    );
    expect(desades).toBe(0);
  });

  test("un text massa curt, amb dades personals o amb caràcters invisibles deixa el camp buit", async ({
    page,
  }) => {
    for (const text of ["ab", "escriu a nom@exemple.cat ara mateix", "refrany\u200b amb invisible"]) {
      await page.goto(`/aporta?text=${encodeURIComponent(text)}`);
      await expect(camp(page)).toHaveValue("");
    }
    await page.goto("/aporta?text=primer&text=segon-valor");
    await expect(camp(page)).toHaveValue("primer");
  });
});
