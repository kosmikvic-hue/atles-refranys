"use client";

import { useRef, useState } from "react";
import {
  calCercar,
  esLlistaDePobles,
  etiquetaPoble,
  MIDA_CERCA_POBLE,
  pobleTriat,
  valorDelCamp,
} from "@/domini/poblacions";
import type { Poble } from "@/domini/poblacions";
import estils from "./participacio.module.css";

/**
 * Autocompletat de poblacions: el formulari només envia l'identificador d'una població de la llista
 * (camp «poble»), mai el text escrit. Les cerques van a /api/poblacions des del gestor d'esdeveniments.
 */
export function TriaPoble({
  prefix,
  etiqueta,
  obligatori,
  error,
}: {
  prefix: string;
  etiqueta: string;
  obligatori: boolean;
  error: string | null;
}) {
  const [text, setText] = useState("");
  const [opcions, setOpcions] = useState<readonly Poble[]>([]);
  const enCurs = useRef<AbortController | null>(null);
  const triat = pobleTriat(text, opcions);
  const id = `${prefix}-poble`;

  async function canvia(valor: string) {
    setText(valor);
    if (!calCercar(valor, opcions)) return;
    enCurs.current?.abort();
    const control = new AbortController();
    enCurs.current = control;
    try {
      const resposta = await fetch(`/api/poblacions/${encodeURIComponent(valor.trim())}`, {
        signal: control.signal,
      });
      const dades: unknown = resposta.ok ? await resposta.json() : [];
      if (!control.signal.aborted) setOpcions(esLlistaDePobles(dades) ? dades : []);
    } catch {
      if (!control.signal.aborted) setOpcions([]);
    }
  }

  return (
    <>
      <label className={estils.etiqueta} htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        type="text"
        className={estils.text}
        list={`${id}-opcions`}
        autoComplete="off"
        maxLength={MIDA_CERCA_POBLE.maxim}
        required={obligatori}
        value={text}
        onChange={(e) => {
          void canvia(e.target.value);
        }}
        aria-describedby={error ? `${id}-ajuda ${id}-error` : `${id}-ajuda`}
        aria-invalid={error ? true : undefined}
      />
      <datalist id={`${id}-opcions`}>
        {opcions.map((o) => (
          <option key={o.id} value={etiquetaPoble(o)} />
        ))}
      </datalist>
      <input type="hidden" name="poble" value={valorDelCamp(text, triat)} />
      <p id={`${id}-ajuda`} className={estils.ajuda} data-poble-triat={triat ? "si" : "no"}>
        {triat
          ? `Poble triat: ${etiquetaPoble(triat)}.`
          : "Escriu-ne el nom (n’hi ha prou amb unes quantes lletres, sense accents) i tria’l de la llista."}
      </p>
      {error ? (
        <p id={`${id}-error`} className={estils.error} role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
