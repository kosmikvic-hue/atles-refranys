/** Identificadors dels diàlegs de la fitxa: cada botó que n'obre un i el seu <dialog> comparteixen l'id. */
export const DIALEGS = {
  joTambe: "dialeg-jo-tambe",
  variant: "dialeg-variant",
  significat: "dialeg-significat",
} as const;

/**
 * Obre el <dialog> modal i en porta el focus al formulari (o al missatge de gràcies). En tancar-lo,
 * el navegador torna el focus al botó que l'ha obert.
 */
export function obreDialeg(id: string): void {
  const dialeg = document.getElementById(id);
  if (!(dialeg instanceof HTMLDialogElement))
    throw new Error(`Falta el <dialog id="${id}">: cada ObreDialeg necessita el seu DialegParticipacio.`);
  dialeg.showModal();
  dialeg.querySelector<HTMLElement>("form[aria-label], [role='status']")?.focus();
}
