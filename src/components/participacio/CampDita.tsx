"use client";

import { useState } from "react";
import { MIDA_DITA } from "@/domini/participacio";
import estils from "./participacio.module.css";

/** El text d'una dita (variant o refrany nou): una sola línia, de 5 a 300 caràcters. */
export function CampDita({
  prefix,
  nom,
  etiqueta,
  valorInicial = "",
  error,
}: {
  prefix: string;
  nom: string;
  etiqueta: string;
  valorInicial?: string;
  error: string | null;
}) {
  const [text, setText] = useState(valorInicial);
  const id = `${prefix}-text`;
  return (
    <>
      <label className={estils.etiqueta} htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        name={nom}
        type="text"
        className={estils.text}
        required
        minLength={MIDA_DITA.minim}
        maxLength={MIDA_DITA.maxim}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
        aria-describedby={error ? `${prefix}-ajuda ${prefix}-error` : `${prefix}-ajuda`}
        aria-invalid={error ? true : undefined}
      />
      <p id={`${prefix}-ajuda`} className={estils.ajuda}>
        Escriu-lo tal com el dius, en una sola línia. No hi posis dades personals.
      </p>
      {error ? (
        <p id={`${prefix}-error`} className={estils.error} role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
