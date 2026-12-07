export interface Dispositiu {
  nom: string;
  amplada: number;
  alcada: number;
  /** isMobile: emula el navegador d'un dispositiu mòbil. Tots els projectes tenen hasTouch (tàctil) i ratolí. */
  mobil: boolean;
  /** Classe de la norma de mides del mapa (Daniel, 7-12-2026): 65 % al mòbil, 70 % a l'ordinador. */
  midaDelMapa: "mobil" | "ordinador";
}

export const DISPOSITIUS: readonly Dispositiu[] = [
  { nom: "mobil-390", amplada: 390, alcada: 844, mobil: true, midaDelMapa: "mobil" },
  { nom: "mobil-horitzontal-844", amplada: 844, alcada: 390, mobil: true, midaDelMapa: "mobil" },
  { nom: "tauleta-768", amplada: 768, alcada: 1024, mobil: true, midaDelMapa: "mobil" },
  { nom: "tauleta-768-horitzontal", amplada: 1024, alcada: 768, mobil: true, midaDelMapa: "ordinador" },
  { nom: "tauleta-1024", amplada: 1024, alcada: 1366, mobil: true, midaDelMapa: "ordinador" },
  { nom: "tauleta-1024-horitzontal", amplada: 1366, alcada: 1024, mobil: true, midaDelMapa: "ordinador" },
  { nom: "ordinador-1440", amplada: 1440, alcada: 900, mobil: false, midaDelMapa: "ordinador" },
];

export const PROPORCIO_MINIMA = { mobil: 0.65, ordinador: 0.7 } as const;
