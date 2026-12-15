import "server-only";

/** L'identificador d'una població de l'autocompletat: un enter positiu, mai text lliure. */
export const ID_POBLE = /^[1-9][0-9]{0,11}$/;

/** Poble opcional: buit és «cap»; qualsevol cosa que no sigui un id de la llista és invàlida. */
export function pobleOpcional(poble: string): number | null | "invalid" {
  if (poble === "") return null;
  return ID_POBLE.test(poble) ? Number(poble) : "invalid";
}
