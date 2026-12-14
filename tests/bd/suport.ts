import pg from "pg";

export const URL_BD = process.env["DATABASE_URL"] ?? "";
if (!URL_BD)
  throw new Error("Els tests de BD necessiten DATABASE_URL (pnpm bd:prepara && pnpm dades:importa).");

export const pool = new pg.Pool({ connectionString: URL_BD, max: 2 });

export type Rol = "anon" | "authenticated" | "service_role" | "atles_participacio";

export interface Sessio {
  consulta<T extends pg.QueryResultRow = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  comAdmin<T extends pg.QueryResultRow = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  comARol<T extends pg.QueryResultRow = Record<string, unknown>>(
    altre: Rol,
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  esperaError(sql: string, params?: unknown[]): Promise<string>;
}

export async function enTransaccio(
  rol: Rol,
  uid: string | null,
  prova: (sessio: Sessio) => Promise<void>,
): Promise<void> {
  const client = await pool.connect();
  const claims = JSON.stringify(uid ? { sub: uid, role: rol } : { role: rol });
  const posaRol = async () => {
    await client.query(`set local role ${rol}`);
    await client.query("select set_config('request.jwt.claims', $1, true)", [claims]);
  };
  try {
    await client.query("begin");
    await posaRol();
    await prova({
      consulta: async <T extends pg.QueryResultRow>(sql: string, params?: unknown[]) =>
        (await client.query<T>(sql, params)).rows,
      comAdmin: async <T extends pg.QueryResultRow>(sql: string, params?: unknown[]) => {
        await client.query("reset role");
        try {
          return (await client.query<T>(sql, params)).rows;
        } finally {
          await posaRol();
        }
      },
      comARol: async <T extends pg.QueryResultRow>(altre: Rol, sql: string, params?: unknown[]) => {
        await client.query(`set local role ${altre}`);
        await client.query("select set_config('request.jwt.claims', $1, true)", [
          JSON.stringify({ role: altre }),
        ]);
        try {
          return (await client.query<T>(sql, params)).rows;
        } finally {
          await posaRol();
        }
      },
      esperaError: async (sql, params) => {
        await client.query("savepoint abans_error");
        try {
          await client.query(sql, params);
        } catch (error) {
          await client.query("rollback to savepoint abans_error");
          return error instanceof Error ? error.message : String(error);
        }
        await client.query("release savepoint abans_error");
        throw new Error(`S'esperava un error i la consulta ha funcionat: ${sql}`);
      },
    });
  } finally {
    await client.query("rollback");
    client.release();
  }
}
