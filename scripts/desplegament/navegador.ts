import { CAMI_HUD_NETLIFY, esHostNetlifyApp } from "./publicacio";

export interface RegistreNavegador {
  readonly errorsConsola: readonly string[];
  readonly violacionsCsp: readonly { readonly directiva: string; readonly bloquejat: string }[];
  readonly errorsPagina: readonly string[];
}

const MISSATGE_BLOQUEIG =
  /^Loading the script '([^']+)' violates the following Content Security Policy directive/;

const COM_CORREGIR =
  "Cap pàgina pot tenir errors de consola ni violacions de CSP. L'única excepció és PROVISIONAL: a *.netlify.app, una violació per pàgina de l'script de l'insígnia de Netlify (/.netlify/scripts/hud), que es treu quan Daniel apagui l'insígnia al tauler o hi hagi domini propi (docs/desplegament.md, «Insígnia de Netlify»).";

function esHud(url: string, base: URL): boolean {
  try {
    const recurs = new URL(url);
    return recurs.origin === base.origin && recurs.pathname === CAMI_HUD_NETLIFY;
  } catch {
    return false;
  }
}

export function errorsNavegador(registre: RegistreNavegador, context: string, base: URL): string[] {
  const permesa = esHostNetlifyApp(base.hostname);
  const errors: string[] = [];
  const violacionsHud = registre.violacionsCsp.filter(
    (v) => v.directiva.startsWith("script-src") && esHud(v.bloquejat, base),
  );
  const altresViolacions = registre.violacionsCsp.filter((v) => !violacionsHud.includes(v));
  if (violacionsHud.length > 0 && !permesa)
    errors.push(
      `${context}: violació de CSP de l'insígnia de Netlify fora d'un host *.netlify.app (${base.hostname}). ${COM_CORREGIR}`,
    );
  if (permesa && violacionsHud.length > 1)
    errors.push(
      `${context}: ${String(violacionsHud.length)} violacions de CSP de l'insígnia de Netlify; se n'accepta com a màxim una per pàgina. ${COM_CORREGIR}`,
    );
  for (const v of altresViolacions)
    errors.push(`${context}: violació de CSP «${v.directiva}» per ${v.bloquejat}. ${COM_CORREGIR}`);
  const bloqueigHudPermes = permesa && violacionsHud.length === 1;
  let missatgesHud = 0;
  for (const text of registre.errorsConsola) {
    const bloquejat = MISSATGE_BLOQUEIG.exec(text)?.[1];
    if (bloqueigHudPermes && bloquejat !== undefined && esHud(bloquejat, base) && missatgesHud === 0) {
      missatgesHud += 1;
      continue;
    }
    errors.push(`${context}: error de consola «${text}». ${COM_CORREGIR}`);
  }
  for (const e of registre.errorsPagina)
    errors.push(`${context}: error de JavaScript «${e}». ${COM_CORREGIR}`);
  return errors;
}
