/*
  Genera lots SQL per carregar a una base de dades remota BUIDA (només esquema) les dades que
  `pnpm dades:importa` ha escrit a la base de dades local. Serveix quan l'única via d'accés al
  remot és executar SQL (connector), sense cadena de connexió. Els lots no contenen cap clau.

  Ús: pnpm dades:importa && tsx scripts/dades/lots-sql-remot.ts [.local/remot/lots]
  Després s'executen els fitxers 000…NNN en ordre. Per a reimportacions sobre un remot amb dades,
  cal `pnpm dades:importa` amb DATABASE_URL del remot (fitxer ignorat per git), no aquests lots.
*/
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const MIDA_MAXIMA = 700_000;
const ETIQUETA = "$lot_atles$";

interface Taula {
  nom: string;
  ordre: string;
  posposades?: readonly string[];
}

const TAULES: readonly Taula[] = [
  { nom: "fonts", ordre: "id" },
  { nom: "territoris", ordre: "id" },
  { nom: "grups_tematics", ordre: "id" },
  { nom: "categories", ordre: "id" },
  { nom: "categories_correspondencia", ordre: "categoria_id, 1" },
  { nom: "categories_grups", ordre: "categoria_id, grup_id" },
  { nom: "poblacions", ordre: "pare_id is not null, id" },
  { nom: "poblacions_alies", ordre: "id" },
  { nom: "dites", ordre: "tipus = 'variant', id", posposades: ["variant_de_id"] },
  { nom: "dites_atribucions", ordre: "id" },
  { nom: "dites_categories", ordre: "dita_id, categoria_id" },
  { nom: "dites_llocs", ordre: "id" },
  { nom: "dites_relacions", ordre: "id" },
];

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("Falta DATABASE_URL de la base de dades LOCAL ja importada.");
const desti = process.argv[2] ?? join(process.cwd(), ".local", "remot", "lots");
rmSync(desti, { recursive: true, force: true });
mkdirSync(desti, { recursive: true });

const client = new pg.Client({ connectionString: url });
await client.connect();
const lots: string[] = [];

lots.push(`do $$ begin
  if exists (select 1 from public.dites) or exists (select 1 from public.poblacions) then
    raise exception 'El remot ja té dades: aquests lots només serveixen per a una càrrega inicial.';
  end if;
end $$;`);

async function columnes(taula: string): Promise<string[]> {
  const { rows } = await client.query<{ nom: string }>(
    `select attname as nom from pg_attribute
     where attrelid = $1::regclass and attnum > 0 and not attisdropped and attgenerated = ''
     order by attnum`,
    [`public.${taula}`],
  );
  return rows.map((r) => r.nom);
}

function trossos(files: unknown[]): unknown[][] {
  const resultat: unknown[][] = [];
  let actual: unknown[] = [];
  let mida = 0;
  for (const fila of files) {
    const m = JSON.stringify(fila).length + 1;
    if (actual.length > 0 && mida + m > MIDA_MAXIMA) {
      resultat.push(actual);
      actual = [];
      mida = 0;
    }
    actual.push(fila);
    mida += m;
  }
  if (actual.length > 0) resultat.push(actual);
  return resultat;
}

function literal(files: unknown[]): string {
  const text = JSON.stringify(files);
  if (text.includes(ETIQUETA)) throw new Error(`Les dades contenen l'etiqueta ${ETIQUETA}.`);
  return `${ETIQUETA}${text}${ETIQUETA}::jsonb`;
}

const posteriors: string[] = [];
for (const taula of TAULES) {
  const cols = await columnes(taula.nom);
  const llista = cols.map((c) => `"${c}"`).join(", ");
  const { rows } = await client.query<{ f: Record<string, unknown> }>(
    `select to_jsonb(t) as f from public.${taula.nom} t order by ${taula.ordre}`,
  );
  const files = rows.map((r) => r.f);
  const posposades = taula.posposades ?? [];
  for (const tros of trossos(files)) {
    const sense = tros.map((f) =>
      Object.fromEntries(Object.entries(f as Record<string, unknown>).map(([k, v]) => [k, posposades.includes(k) ? null : v])),
    );
    lots.push(
      `insert into public.${taula.nom} (${llista})\nselect ${llista} from jsonb_populate_recordset(null::public.${taula.nom}, ${literal(sense)});`,
    );
  }
  if (posposades.length > 0) {
    const ambValor = files
      .filter((f) => posposades.some((c) => (f)[c] !== null))
      .map((f) => Object.fromEntries(["id", ...posposades].map((c) => [c, (f)[c]])));
    const sets = posposades.map((c) => `"${c}" = x."${c}"`).join(", ");
    posteriors.push(
      `update public.${taula.nom} t set ${sets}\nfrom jsonb_populate_recordset(null::public.${taula.nom}, ${literal(ambValor)}) x where t.id = x.id;`,
    );
  }
}
lots.push(...posteriors);

const { rows: seqs } = await client.query<{ s: string }>(
  `select format('select setval(%L, %s, %s);', s.schemaname || '.' || s.sequencename,
     coalesce(s.last_value, 1), (s.last_value is not null)::text) as s
   from pg_sequences s where s.schemaname = 'public' order by s.sequencename`,
);
lots.push(seqs.map((r) => r.s).join("\n"));
await client.end();

lots.forEach((sql, i) => {
  writeFileSync(join(desti, `${String(i).padStart(3, "0")}.sql`), `${sql}\n`);
});
console.log(`${String(lots.length)} lots a ${desti}: ${readdirSync(desti).join(", ")}`);
