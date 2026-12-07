import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import pg from "pg";

export async function senseErrorsDAccessibilitat(page: Page): Promise<void> {
  const resultat = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude(".maplibregl-canvas")
    .analyze();
  expect(
    resultat.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    "Corregeix l'accessibilitat seguint ux/accessibilitat.md (WCAG 2.2 AA).",
  ).toEqual([]);
}

export async function esperaElMapa(page: Page): Promise<void> {
  await expect(page.locator("[data-estat]").first()).toHaveAttribute("data-estat", "carregat", {
    timeout: 30_000,
  });
}

export async function ambBd<T>(consulta: (client: pg.Client) => Promise<T>): Promise<T> {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("Falta DATABASE_URL: carrega .env.local (pnpm local:entorn) abans dels e2e.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await consulta(client);
  } finally {
    await client.end();
  }
}
