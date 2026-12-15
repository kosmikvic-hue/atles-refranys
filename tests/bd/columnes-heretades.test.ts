import { afterAll, describe, expect, it } from "vitest";
import { pool } from "./suport";

afterAll(async () => {
  await pool.end();
});

describe("columnes heretades", () => {
  it("aportacions no té la columna turnstile_ok: la verificació es fa al servidor, no a la base de dades", async () => {
    const { rows } = await pool.query<{ column_name: string }>(
      `select column_name from information_schema.columns
        where table_schema = 'public' and table_name = 'aportacions' and column_name = 'turnstile_ok'`,
    );
    expect(
      rows,
      "La columna turnstile_ok ha tornat a public.aportacions. Treu-la amb una migració nova: no la fa servir res.",
    ).toEqual([]);
  });
});
