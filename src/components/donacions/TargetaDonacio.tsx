import { EnllacBoto } from "../comuns/Comuns";
import estils from "./donacions.module.css";

export function TargetaDonacio() {
  return (
    <section className={estils.contenidor} aria-labelledby="titol-targeta-donacio">
      <div className={estils.targeta}>
        <h2 id="titol-targeta-donacio" className={estils.titol}>
          Ajuda l'Atles a créixer
        </h2>
        <p>L'Atles és un projecte de l'Associació KOSMIK. Cada donació ens ajuda a avançar més de pressa.</p>
        <EnllacBoto href="/donacions">Fes una donació a l'Atles</EnllacBoto>
      </div>
    </section>
  );
}
