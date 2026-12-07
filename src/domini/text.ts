const MARQUES = /\p{M}/gu;

export function normalitzaCerca(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(MARQUES, "").replaceAll("·", "");
}

export function normalitzaEstricte(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(MARQUES, "")
    .replaceAll("l·l", "ll")
    .replaceAll("l.l", "ll")
    .replace(/[^a-z0-9]+/g, "");
}

export function slugifica(text: string): string {
  return normalitzaCerca(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function llistaAmbI(elements: readonly string[]): string {
  if (elements.length <= 1) return elements.join("");
  return `${elements.slice(0, -1).join(", ")} i ${elements.at(-1) ?? ""}`;
}

const FORMAT_NOMBRE = new Intl.NumberFormat("ca-ES", { useGrouping: "always" });

export function formatNombre(n: number): string {
  return FORMAT_NOMBRE.format(n);
}

const ARTICLE_INVERTIT = /^(.+), (el|la|els|les|l'|es|sa|ses|s'|so|na|en)$/i;

export function desinverteixArticle(nom: string): string {
  const m = ARTICLE_INVERTIT.exec(nom.trim());
  if (!m?.[1] || !m[2]) return nom.trim();
  const article = m[2].toLowerCase();
  return article.endsWith("'") ? `${article}${m[1]}` : `${article} ${m[1]}`;
}
