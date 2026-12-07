import estils from "./cerca.module.css";

export function FormulariCerca({ valor = "" }: { valor?: string }) {
  return (
    <form className={estils.formulari} action="/cerca" method="get" role="search">
      <label className={estils.etiqueta} htmlFor="q">
        Escriu una paraula o un tros del refrany
      </label>
      <div className={estils.fila}>
        <input
          className={estils.camp}
          id="q"
          name="q"
          type="search"
          defaultValue={valor}
          placeholder="Per exemple: sant marti neu"
          aria-describedby="ajuda-cerca"
          autoComplete="off"
          enterKeyHint="search"
        />
        <button className={estils.boto} type="submit">
          Cerca
        </button>
      </div>
      <p id="ajuda-cerca" className={estils.ajuda}>
        No cal escriure els accents ni el refrany sencer.
      </p>
    </form>
  );
}
