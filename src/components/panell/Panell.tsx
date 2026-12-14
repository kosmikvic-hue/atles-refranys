import estils from "./panell.module.css";

type AccioFormulari = (dades: FormData) => Promise<void>;

export function FormulariEntrada({
  accio,
  enviat,
  enllacCaducat,
}: {
  accio: AccioFormulari;
  enviat: boolean;
  enllacCaducat: boolean;
}) {
  return (
    <div className={estils.entrada}>
      <h1>Entra al panell</h1>
      <p>Només per a l’equip de l’Atles. T’enviarem un enllaç al correu; en fer-hi clic, ja hauràs entrat.</p>
      {enviat ? (
        <p className={estils.avis} role="status" data-estat="enviat">
          Si l’adreça és de l’equip, t’hem enviat un enllaç. Mira el correu (i la carpeta de correu brossa).
        </p>
      ) : null}
      {enllacCaducat ? (
        <p className={estils.alerta} role="alert">
          Aquest enllaç ja no funciona: ha caducat o ja s’ha fet servir. Demana’n un de nou.
        </p>
      ) : null}
      <form action={accio} className={estils.formulari}>
        <label htmlFor="correu">El teu correu electrònic</label>
        <input id="correu" name="correu" type="email" autoComplete="email" inputMode="email" required />
        <button type="submit" className={estils.boto}>
          Envia’m l’enllaç
        </button>
      </form>
    </div>
  );
}

export interface ElementPendent {
  id: number;
  ditaId: string;
  dita: string;
  significat: string;
  rebut: string;
}

export function LlistaPendents({
  pendents,
  decideix,
}: {
  pendents: readonly ElementPendent[];
  decideix: AccioFormulari;
}) {
  if (pendents.length === 0) return <p className={estils.buida}>No hi ha res pendent. Bona feina!</p>;
  return (
    <ul className={estils.cua}>
      {pendents.map((p) => (
        <li key={p.id} className={estils.element} data-pendent={p.id}>
          <p className={estils.etiqueta}>Significat proposat</p>
          <p className={estils.dita}>
            <a href={`/dita/${p.ditaId}`}>{p.dita}</a>
          </p>
          <p className={estils.significat}>{p.significat}</p>
          <p className={estils.data}>Rebut: {p.rebut}</p>
          <form action={decideix} className={estils.accions}>
            <input type="hidden" name="id" value={p.id} />
            <button type="submit" name="decisio" value="accepta" className={estils.boto}>
              Accepta
            </button>
            <button type="submit" name="decisio" value="rebutja" className={estils.botoSecundari}>
              Rebutja
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export function BarraPanell({ correu, surt }: { correu: string | null; surt: AccioFormulari }) {
  return (
    <div className={estils.barra}>
      <p>
        Has entrat com a <strong>{correu ?? "moderador"}</strong>
      </p>
      <form action={surt}>
        <button type="submit" className={estils.botoSecundari}>
          Surt
        </button>
      </form>
    </div>
  );
}

export function AvisDecisio({ text, error }: { text: string; error: boolean }) {
  return (
    <p className={error ? estils.alerta : estils.avis} role={error ? "alert" : "status"}>
      {text}
    </p>
  );
}
