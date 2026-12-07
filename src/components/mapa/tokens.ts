export function llegeixToken(estil: CSSStyleDeclaration, nom: `--${string}`): string {
  const valor = estil.getPropertyValue(nom).trim();
  if (valor === "") throw new Error(`Falta el token ${nom} (tokens.css o marca.css).`);
  return valor;
}

export function enPixels(estil: CSSStyleDeclaration, nom: `--${string}`, midaArrel: number): number {
  const valor = llegeixToken(estil, nom);
  const nombre = Number.parseFloat(valor);
  if (valor.endsWith("rem")) return nombre * midaArrel;
  return nombre;
}
