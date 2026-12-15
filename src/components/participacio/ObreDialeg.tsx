"use client";

import type { ReactNode } from "react";
import { obreDialeg } from "./dialegs";
import estils from "./participacio.module.css";

const CLASSES = {
  primari: estils.botoPrimari,
  secundari: estils.botoSecundari,
  enllac: estils.botoEnllac,
} as const;

export function ObreDialeg({
  idDialeg,
  aspecte,
  children,
}: {
  idDialeg: string;
  aspecte: keyof typeof CLASSES;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={CLASSES[aspecte]}
      aria-haspopup="dialog"
      onClick={() => {
        obreDialeg(idDialeg);
      }}
    >
      {children}
    </button>
  );
}
