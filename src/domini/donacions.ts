const HOSTS_PAYPAL: readonly string[] = ["paypal.com", "www.paypal.com", "paypal.me", "www.paypal.me"];

export const VARIABLE_ENLLAC_PAYPAL = "NEXT_PUBLIC_ENLLAC_PAYPAL";

export const COM_CONFIGURAR_PAYPAL = `Com corregir-ho: defineix ${VARIABLE_ENLLAC_PAYPAL} amb l'enllaç https de PayPal (paypal.com o paypal.me) a les variables d'entorn del lloc i torna a construir (vegeu .env.example).`;

/** Retorna l'enllaç de PayPal si és una URL https d'un host de PayPal; si no, `null` (marcador). */
export function enllacPaypalValid(valor: string | undefined): string | null {
  if (valor === undefined || valor.trim() === "") return null;
  try {
    const url = new URL(valor.trim());
    return url.protocol === "https:" && HOSTS_PAYPAL.includes(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}
