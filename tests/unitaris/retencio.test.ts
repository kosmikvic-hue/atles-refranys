import { describe, expect, it } from "vitest";
import {
  CONFIGURACIO_DE_LOGS,
  TASQUES_ESPERADES,
  comprovaRetencioBd,
  errorsPortaRetencio,
  errorsRetencio,
} from "../../scripts/desplegament/retencio";
import type { Consulta } from "../../scripts/desplegament/retencio";

interface Bd {
  cron?: boolean;
  tasques?: Record<string, unknown>[];
  logs?: string[];
  estat?: Record<string, unknown>;
  trenca?: string;
}

const TASQUES_BONES = TASQUES_ESPERADES.map((t) => ({ ...t, active: true }));

function tasca(nom: string): Record<string, unknown> {
  const trobada = TASQUES_BONES.find((t) => t.jobname === nom);
  if (!trobada) throw new Error(`Falta la tasca esperada ${nom} a TASQUES_ESPERADES`);
  return trobada;
}

function bd(c: Bd = {}): Consulta {
  return (sql) => {
    if (c.trenca && sql.includes(c.trenca)) return Promise.reject(new Error("boom"));
    if (sql.includes("pg_extension")) return Promise.resolve(c.cron === false ? [] : [{ n: 1 }]);
    if (sql.includes("cron.job")) return Promise.resolve(c.tasques ?? TASQUES_BONES);
    if (sql.includes("pg_db_role_setting"))
      return Promise.resolve((c.logs ?? [CONFIGURACIO_DE_LOGS]).map((valor) => ({ valor })));
    return Promise.resolve([
      c.estat ?? { comptadors_antics: 0, sals_antigues: 0, propostes_caducades: 0, moderadors_caducats: 0 },
    ]);
  };
}

const COMPLET = { senseCron: false };

describe("comprova:retencio (lògica)", () => {
  it("tot correcte: cap error", async () => {
    expect(await errorsRetencio(bd(), COMPLET)).toEqual([]);
  });

  it("sense pg_cron falla, i diu com corregir-ho", async () => {
    const errors = await errorsRetencio(bd({ cron: false }), COMPLET);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/pg_cron no està instal·lat.*Activa pg_cron/);
  });

  it("falla si falta alguna de les tres tasques, si l'horari o l'ordre no coincideixen o si no és activa", async () => {
    const xarxa = tasca("atles-purga-xarxa");
    const sense = (nom: string) => TASQUES_BONES.filter((t) => t.jobname !== nom);
    for (const nom of ["atles-purga-xarxa", "atles-purga-propostes", "atles-purga-moderadors"]) {
      expect(await errorsRetencio(bd({ tasques: sense(nom) }), COMPLET)).toEqual([
        expect.stringContaining(`Falta la tasca ${nom}`),
      ]);
    }
    const altres = sense("atles-purga-xarxa");
    expect(
      await errorsRetencio(bd({ tasques: [{ ...xarxa, schedule: "0 0 1 1 *" }, ...altres] }), COMPLET),
    ).toEqual([expect.stringMatching(/horari «0 0 1 1 \*»/)]);
    expect(
      await errorsRetencio(bd({ tasques: [{ ...xarxa, command: "select 1" }, ...altres] }), COMPLET),
    ).toEqual([expect.stringMatching(/executa «select 1»/)]);
    expect(await errorsRetencio(bd({ tasques: [{ ...xarxa, active: false }, ...altres] }), COMPLET)).toEqual([
      expect.stringMatching(/no és activa/),
    ]);
  });

  it("falla si el rol no té la configuració de logs (res de notices silenciosos)", async () => {
    expect(await errorsRetencio(bd({ logs: [] }), COMPLET)).toEqual([
      expect.stringContaining(CONFIGURACIO_DE_LOGS),
    ]);
    expect(
      await errorsRetencio(bd({ logs: ["log_parameter_max_length_on_error=-1"] }), COMPLET),
    ).toHaveLength(1);
  });

  it("falla si estat_retencio() no és a zeros, columna per columna", async () => {
    const errors = await errorsRetencio(
      bd({
        estat: { comptadors_antics: 2, sals_antigues: 0, propostes_caducades: 1, moderadors_caducats: 3 },
      }),
      COMPLET,
    );
    expect(errors).toEqual([
      expect.stringMatching(/comptadors_antics és 2/),
      expect.stringMatching(/propostes_caducades és 1/),
      expect.stringMatching(/moderadors_caducats és 3/),
    ]);
  });

  it("una consulta que falla és un error, no un silenci", async () => {
    expect(await errorsRetencio(bd({ trenca: "estat_retencio" }), COMPLET)).toEqual([
      expect.stringMatching(/estat_retencio\(\): la consulta ha fallat \(boom\)/),
    ]);
    expect(await errorsRetencio(bd({ trenca: "cron.job" }), COMPLET)).toEqual([
      expect.stringMatching(/cron\.job: la consulta ha fallat/),
    ]);
  });

  it("--sense-cron només salta pg_cron; els logs i l'estat es comproven igual", async () => {
    expect(await errorsRetencio(bd({ cron: false }), { senseCron: true })).toEqual([]);
    expect(await errorsRetencio(bd({ cron: false, logs: [] }), { senseCron: true })).toHaveLength(1);
  });
});

describe("comprova:retencio (configuració)", () => {
  const REMOTA = "postgres://u@db.exemple.cat/postgres";

  it("--sense-cron no es pot fer servir fora de local", async () => {
    for (const entorn of ["proves", "produccio"])
      expect(
        (
          await comprovaRetencioBd(
            { ATLES_ENTORN: entorn, DATABASE_URL_RETENCIO: REMOTA },
            { senseCron: true },
          )
        ).join(),
      ).toMatch(/només es pot fer servir amb ATLES_ENTORN=local/);
  });

  it("sense entorn, sense URL o sense CA fora de local, falla", async () => {
    expect(await comprovaRetencioBd({}, COMPLET)).toEqual([expect.stringMatching(/ATLES_ENTORN/)]);
    expect(await comprovaRetencioBd({ ATLES_ENTORN: "proves" }, COMPLET)).toEqual([
      expect.stringMatching(/DATABASE_URL_RETENCIO/),
    ]);
    expect(
      await comprovaRetencioBd({ ATLES_ENTORN: "proves", DATABASE_URL_RETENCIO: REMOTA }, COMPLET),
    ).toEqual([expect.stringMatching(/DATABASE_CA_PARTICIPACIO/)]);
  });

  it("a remot no s'aprofita DATABASE_URL (la de local): cal DATABASE_URL_RETENCIO", async () => {
    expect(
      await comprovaRetencioBd(
        { ATLES_ENTORN: "produccio", DATABASE_URL: "postgres://u@127.0.0.1/postgres" },
        COMPLET,
      ),
    ).toEqual([expect.stringMatching(/DATABASE_URL_RETENCIO/)]);
  });
});

describe("porta de comprova:publicacio (/privacitat afirma una purga cada hora)", () => {
  it("sense --sense-retencio, els errors de retenció impedeixen publicar", async () => {
    expect(
      await errorsPortaRetencio({ senseRetencio: false }, () => Promise.resolve(["Falta la tasca x."])),
    ).toEqual(["comprova:retencio: Falta la tasca x."]);
    expect(await errorsPortaRetencio({ senseRetencio: false }, () => Promise.resolve([]))).toEqual([]);
  });
  it("amb --sense-retencio (CI i local) no consulta res", async () => {
    let consultes = 0;
    expect(
      await errorsPortaRetencio({ senseRetencio: true }, () => {
        consultes += 1;
        return Promise.resolve(["x"]);
      }),
    ).toEqual([]);
    expect(consultes).toBe(0);
  });
});
