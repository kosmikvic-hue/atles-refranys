import { FormulariCerca } from "@/components/cerca/FormulariCerca";
import { Pagina } from "@/components/marc/Marc";
import estils from "./pagines.module.css";

export default function NoTrobat() {
  return (
    <Pagina>
      <div className={estils.estret}>
        <h1 className={estils.titol}>No hem trobat aquesta pàgina</h1>
        <p className={estils.subtitol}>
          Aquest refrany o aquest lloc no existeix o s’ha fusionat amb un altre.
        </p>
        <FormulariCerca />
      </div>
    </Pagina>
  );
}
